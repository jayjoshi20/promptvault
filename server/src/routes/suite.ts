import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getOwnedPrompt, getOwnedVersion, parseJson } from '../access';
import { decryptSecret } from '../crypto';
import { applyVariables, gradeOutput, missingVariables, ModelId, runModel } from '../llm';

const router = Router();
router.use(authenticate);

router.post('/prompts/:promptId/suite', async (req: AuthRequest, res: Response) => {
  const { versionId, model } = req.body as { versionId?: string; model?: ModelId };

  if (!versionId) {
    res.status(400).json({ error: 'Save a version of your prompt before running the suite.' });
    return;
  }
  if (model !== 'gemini' && model !== 'llama') {
    res.status(400).json({ error: 'Choose Gemini or Llama for the suite run.' });
    return;
  }

  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const version = await getOwnedVersion(versionId, req.user.id);
    if (!version || version.prompt_id !== prompt.id) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    const cases = await query(
      'SELECT * FROM prompt_cases WHERE prompt_id = ? ORDER BY created_at ASC',
      [prompt.id]
    ) as any[];
    if (cases.length === 0) {
      res.status(400).json({ error: 'Add at least one golden case before running the suite.' });
      return;
    }

    const users = await query(
      'SELECT gemini_api_key, groq_api_key FROM users WHERE id = ?',
      [req.user.id]
    ) as any[];
    const keys = {
      gemini: decryptSecret(users[0]?.gemini_api_key) || process.env.GEMINI_API_KEY || null,
      groq: decryptSecret(users[0]?.groq_api_key) || process.env.GROQ_API_KEY || null,
    };

    const productionRows = await query(
      'SELECT * FROM prompt_versions WHERE prompt_id = ? AND is_active = 1',
      [prompt.id]
    ) as any[];
    const baseline = productionRows[0] && productionRows[0].id !== version.id ? productionRows[0] : null;
    const minScore = prompt.min_score ?? 70;
    const suiteRunId = uuidv4();

    const caseResults = [];
    let candidateTotal = 0;
    let candidateScored = 0;
    let baselineTotal = 0;
    let baselineScored = 0;
    let failed = false;
    const reasons: string[] = [];

    for (const promptCase of cases) {
      const variables = parseJson<Record<string, string>>(promptCase.variables, {});
      const missing = missingVariables(version.content, variables);
      if (missing.length > 0) {
        failed = true;
        reasons.push(`${promptCase.name} is missing ${missing.join(', ')}.`);
        caseResults.push({
          case_id: promptCase.id,
          name: promptCase.name,
          passed: false,
          error: `Missing variables: ${missing.join(', ')}`,
          candidate: null,
          baseline: null,
        });
        continue;
      }

      try {
        const candidate = await evaluateSide({
          version,
          model,
          variables,
          keys,
          rubric: prompt.evaluation_rubric,
          caseId: promptCase.id,
          suiteRunId,
          side: 'candidate',
        });

        let baselineResult = null;
        if (baseline) {
          baselineResult = await evaluateSide({
            version: baseline,
            model,
            variables,
            keys,
            rubric: prompt.evaluation_rubric,
            caseId: promptCase.id,
            suiteRunId,
            side: 'baseline',
          });
        }

        const candidatePassed = prompt.evaluation_rubric
          ? candidate.score !== null && candidate.score >= minScore
          : candidate.output.trim().length > 0;

        if (!candidatePassed) {
          failed = true;
          reasons.push(
            prompt.evaluation_rubric
              ? `${promptCase.name} scored ${candidate.score ?? 'none'}, below ${minScore}.`
              : `${promptCase.name} returned an empty output.`
          );
        }

        if (candidate.score !== null) {
          candidateTotal += candidate.score;
          candidateScored += 1;
        }
        if (baselineResult?.score !== null && baselineResult?.score !== undefined) {
          baselineTotal += baselineResult.score;
          baselineScored += 1;
        }

        caseResults.push({
          case_id: promptCase.id,
          name: promptCase.name,
          passed: candidatePassed,
          error: null,
          candidate,
          baseline: baselineResult,
        });
      } catch (error: any) {
        failed = true;
        reasons.push(`${promptCase.name}: ${error.message}`);
        caseResults.push({
          case_id: promptCase.id,
          name: promptCase.name,
          passed: false,
          error: error.message,
          candidate: null,
          baseline: null,
        });
      }
    }

    const candidateAverage = candidateScored > 0 ? candidateTotal / candidateScored : null;
    const baselineAverage = baselineScored > 0 ? baselineTotal / baselineScored : null;

    if (
      prompt.evaluation_rubric &&
      baseline &&
      candidateAverage !== null &&
      baselineAverage !== null &&
      candidateAverage < baselineAverage
    ) {
      failed = true;
      reasons.push(
        `Candidate average ${candidateAverage.toFixed(1)} is below production average ${baselineAverage.toFixed(1)}.`
      );
    }

    const passed = !failed;
    const summary = passed
      ? `Passed ${cases.length} case${cases.length === 1 ? '' : 's'} on ${model}.`
      : reasons.join(' ');

    await query(
      `INSERT INTO suite_runs
        (id, prompt_id, version_id, baseline_version_id, model, min_score, passed, candidate_average, baseline_average, summary, case_results)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        suiteRunId,
        prompt.id,
        version.id,
        baseline?.id || null,
        model,
        minScore,
        passed ? 1 : 0,
        candidateAverage,
        baselineAverage,
        summary,
        JSON.stringify(caseResults),
      ]
    );

    res.status(200).json({
      id: suiteRunId,
      passed,
      model,
      min_score: minScore,
      candidate_average: candidateAverage,
      baseline_average: baselineAverage,
      baseline_version_id: baseline?.id || null,
      summary,
      cases: caseResults,
    });
  } catch (error: any) {
    console.error('Suite run error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

router.get('/prompts/:promptId/suite/latest', async (req: AuthRequest, res: Response) => {
  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const versionId = typeof req.query.versionId === 'string' ? req.query.versionId : null;
    const runs = versionId
      ? await query(
          'SELECT * FROM suite_runs WHERE prompt_id = ? AND version_id = ? ORDER BY created_at DESC LIMIT 1',
          [prompt.id, versionId]
        ) as any[]
      : await query(
          'SELECT * FROM suite_runs WHERE prompt_id = ? ORDER BY created_at DESC LIMIT 1',
          [prompt.id]
        ) as any[];

    if (runs.length === 0) {
      res.status(200).json(null);
      return;
    }

    const run = runs[0];
    const results = await query(
      `SELECT tr.*, pc.name as case_name
       FROM test_results tr
       LEFT JOIN prompt_cases pc ON pc.id = tr.case_id
       WHERE tr.suite_run_id = ?
       ORDER BY tr.created_at ASC`,
      [run.id]
    ) as any[];

    res.status(200).json({
      ...run,
      passed: !!run.passed,
      cases: parseJson(run.case_results, []),
      results: results.map(serializeResult),
    });
  } catch (error) {
    console.error('Error fetching latest suite:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/prompts/:promptId/results', async (req: AuthRequest, res: Response) => {
  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const results = await query(
      `SELECT tr.*, pv.version_number
       FROM test_results tr
       JOIN prompt_versions pv ON pv.id = tr.prompt_version_id
       WHERE pv.prompt_id = ?
       ORDER BY tr.created_at DESC
       LIMIT 40`,
      [prompt.id]
    ) as any[];

    res.status(200).json(results.map(serializeResult));
  } catch (error) {
    console.error('Error fetching results:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/prompts/:promptId/calls', async (req: AuthRequest, res: Response) => {
  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const calls = await query(
      `SELECT pc.*, pv.version_number
       FROM production_calls pc
       LEFT JOIN prompt_versions pv ON pv.id = pc.version_id
       WHERE pc.prompt_id = ?
       ORDER BY pc.created_at DESC
       LIMIT 40`,
      [prompt.id]
    ) as any[];

    res.status(200).json(calls.map((call) => ({
      ...call,
      variables: parseJson(call.variables, {}),
    })));
  } catch (error) {
    console.error('Error fetching production calls:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function evaluateSide(input: {
  version: any;
  model: ModelId;
  variables: Record<string, string>;
  keys: { gemini: string | null; groq: string | null };
  rubric: string | null;
  caseId: string;
  suiteRunId: string;
  side: 'candidate' | 'baseline';
}) {
  const content = applyVariables(input.version.content, input.variables);
  const generated = await runModel(input.model, content, input.keys, {
    temperature: input.version.temperature,
    max_tokens: input.version.max_tokens,
    top_p: input.version.top_p,
  });
  const grade = await gradeOutput(generated.output, input.rubric, input.keys.gemini);

  await query(
    `INSERT INTO test_results
      (id, prompt_version_id, model, input_variables, output, latency_ms, tokens_used, score, score_rationale, criterion_scores, case_id, suite_run_id, side)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(),
      input.version.id,
      input.model,
      JSON.stringify(input.variables),
      generated.output,
      generated.latency_ms,
      generated.tokens_used,
      grade.score,
      grade.rationale,
      JSON.stringify(grade.criteria),
      input.caseId,
      input.suiteRunId,
      input.side,
    ]
  );

  return {
    output: generated.output,
    latency_ms: generated.latency_ms,
    tokens_used: generated.tokens_used,
    score: grade.score,
    rationale: grade.rationale,
    criteria: grade.criteria,
  };
}

function serializeResult(row: any) {
  return {
    ...row,
    input_variables: parseJson(row.input_variables, {}),
    criterion_scores: parseJson(row.criterion_scores, []),
  };
}

export default router;
