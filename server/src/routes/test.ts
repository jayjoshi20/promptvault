import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getOwnedVersion } from '../access';
import { decryptSecret } from '../crypto';
import { applyVariables, gradeOutput, ModelId, runModel } from '../llm';

const router = Router();
router.use(authenticate);

router.post('/', async (req: AuthRequest, res: Response) => {
  const { promptVersionId, model, content, variables, evaluation_rubric, temperature, max_tokens, top_p } = req.body;

  if (!promptVersionId) {
    res.status(400).json({ error: 'Please save a version of your prompt before testing.' });
    return;
  }

  try {
    const version = await getOwnedVersion(promptVersionId, req.user.id);
    if (!version) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    const users = await query('SELECT gemini_api_key, groq_api_key FROM users WHERE id = ?', [req.user.id]) as any[];
    const keys = {
      gemini: decryptSecret(users[0]?.gemini_api_key) || process.env.GEMINI_API_KEY || null,
      groq: decryptSecret(users[0]?.groq_api_key) || process.env.GROQ_API_KEY || null,
    };

    const finalContent = applyVariables(content || version.content, variables);
    const generated = await runModel(model as ModelId, finalContent, keys, {
      temperature,
      max_tokens,
      top_p,
    });

    let grade = { score: null as number | null, rationale: null as string | null, criteria: [] as any[] };
    if (evaluation_rubric && generated.output) {
      try {
        grade = await gradeOutput(generated.output, evaluation_rubric, keys.gemini);
      } catch (error) {
        console.error('Grading failed', error);
      }
    }

    await query(
      `INSERT INTO test_results
        (id, prompt_version_id, model, input_variables, output, latency_ms, tokens_used, score, score_rationale, criterion_scores)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        promptVersionId,
        model,
        variables ? JSON.stringify(variables) : null,
        generated.output,
        generated.latency_ms,
        generated.tokens_used,
        grade.score,
        grade.rationale,
        JSON.stringify(grade.criteria),
      ]
    );

    res.status(200).json({
      output: generated.output,
      latency_ms: generated.latency_ms,
      tokens_used: generated.tokens_used,
      model,
      score: grade.score,
      rationale: grade.rationale,
      criteria: grade.criteria,
    });
  } catch (error: any) {
    console.error('Test execution error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
