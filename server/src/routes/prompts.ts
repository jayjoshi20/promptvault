import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { extractVariables, getOwnedProject, getOwnedPrompt, parseJson } from '../access';

const router = Router();
router.use(authenticate);

router.get('/projects/:projectId/prompts', async (req: AuthRequest, res: Response) => {
  const projectId = String(req.params.projectId);

  try {
    const project = await getOwnedProject(projectId, req.user.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const prompts = await query(`
      SELECT
        p.*,
        COUNT(pv.id) as version_count
      FROM prompts p
      LEFT JOIN prompt_versions pv ON p.id = pv.prompt_id
      WHERE p.project_id = ?
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `, [projectId]) as any[];

    res.status(200).json(prompts.map(serializePrompt));
  } catch (error) {
    console.error('Error fetching prompts:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/projects/:projectId/prompts', async (req: AuthRequest, res: Response) => {
  const projectId = String(req.params.projectId);
  const { name } = req.body;

  if (!name || name.trim() === '') {
    res.status(400).json({ error: 'Name is required' });
    return;
  }

  try {
    const project = await getOwnedProject(projectId, req.user.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const id = uuidv4();
    await query(
      'INSERT INTO prompts (id, project_id, name, min_score) VALUES (?, ?, ?, 70)',
      [id, projectId, name]
    );

    const newPrompt = await query('SELECT * FROM prompts WHERE id = ?', [id]) as any[];
    res.status(201).json(serializePrompt(newPrompt[0]));
  } catch (error) {
    console.error('Error creating prompt:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/prompts/:promptId', async (req: AuthRequest, res: Response) => {
  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }
    res.status(200).json(serializePrompt(prompt));
  } catch (error) {
    console.error('Error fetching prompt:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/prompts/:promptId/versions', async (req: AuthRequest, res: Response) => {
  const promptId = String(req.params.promptId);
  const { content, description, temperature, max_tokens, top_p } = req.body;

  if (!content) {
    res.status(400).json({ error: 'Content is required' });
    return;
  }

  try {
    const prompt = await getOwnedPrompt(promptId, req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const versions = await query(
      'SELECT MAX(version_number) as max_version FROM prompt_versions WHERE prompt_id = ?',
      [promptId]
    ) as any[];

    const currentMax = versions[0]?.max_version || 0;
    const newVersionNumber = currentMax + 1;
    const id = uuidv4();

    await query(
      'INSERT INTO prompt_versions (id, prompt_id, version_number, content, description, is_active, temperature, max_tokens, top_p) VALUES (?, ?, ?, ?, ?, FALSE, ?, ?, ?)',
      [id, promptId, newVersionNumber, content, description || null, temperature ?? null, max_tokens ?? null, top_p ?? null]
    );

    const newVersion = await query('SELECT * FROM prompt_versions WHERE id = ?', [id]) as any[];
    res.status(201).json(newVersion[0]);
  } catch (error) {
    console.error('Error creating prompt version:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/prompts/:promptId/versions', async (req: AuthRequest, res: Response) => {
  const promptId = String(req.params.promptId);

  try {
    const prompt = await getOwnedPrompt(promptId, req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const versions = await query(
      `SELECT pv.*,
              EXISTS(
                SELECT 1 FROM suite_runs sr
                WHERE sr.version_id = pv.id AND sr.passed = 1
              ) OR EXISTS(
                SELECT 1 FROM promotions pr
                WHERE pr.version_id = pv.id
              ) AS can_rollback
       FROM prompt_versions pv
       WHERE pv.prompt_id = ?
       ORDER BY pv.version_number DESC`,
      [promptId]
    ) as any[];
    res.status(200).json(versions.map((version) => ({
      ...version,
      can_rollback: !!version.can_rollback,
    })));
  } catch (error) {
    console.error('Error fetching prompt versions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/prompts/:promptId/release', async (req: AuthRequest, res: Response) => {
  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const versionId = typeof req.query.versionId === 'string' ? req.query.versionId : null;
    const production = await query(
      'SELECT * FROM prompt_versions WHERE prompt_id = ? AND is_active = 1',
      [prompt.id]
    ) as any[];

    const cases = await query(
      'SELECT id FROM prompt_cases WHERE prompt_id = ?',
      [prompt.id]
    ) as any[];

    let latestRun = null;
    if (versionId) {
      const runs = await query(
        'SELECT * FROM suite_runs WHERE prompt_id = ? AND version_id = ? ORDER BY created_at DESC LIMIT 1',
        [prompt.id, versionId]
      ) as any[];
      latestRun = runs[0] || null;
    }

    const minScore = prompt.min_score ?? 70;
    const blockers: string[] = [];
    if (cases.length === 0) blockers.push('Add at least one golden case.');
    if (!versionId) blockers.push('Save a draft version before promoting.');
    if (versionId && !latestRun) blockers.push('Run the case suite for this draft.');
    if (latestRun && !latestRun.passed) blockers.push(latestRun.summary || 'The latest suite run did not pass.');
    if (latestRun && latestRun.min_score !== minScore) {
      blockers.push('The minimum score changed after the last suite run. Run the suite again.');
    }
    if (latestRun && production[0] && latestRun.baseline_version_id !== production[0].id && latestRun.version_id !== production[0].id) {
      blockers.push('Production changed after the last suite run. Run the suite again.');
    }

    res.status(200).json({
      can_promote: blockers.length === 0,
      blockers,
      case_count: cases.length,
      min_score: minScore,
      production_version_id: production[0]?.id || null,
      production_model: prompt.production_model || null,
      required_variables: parseJson<string[]>(prompt.required_variables, []),
      latest_run: latestRun,
    });
  } catch (error) {
    console.error('Error fetching release status:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/prompts/:promptId/versions/:versionId/promote', async (req: AuthRequest, res: Response) => {
  const promptId = String(req.params.promptId);
  const versionId = String(req.params.versionId);

  try {
    const prompt = await getOwnedPrompt(promptId, req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const versions = await query(
      'SELECT * FROM prompt_versions WHERE id = ? AND prompt_id = ?',
      [versionId, promptId]
    ) as any[];
    if (versions.length === 0) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    const cases = await query('SELECT id FROM prompt_cases WHERE prompt_id = ?', [promptId]) as any[];
    if (cases.length === 0) {
      res.status(409).json({ error: 'Add at least one golden case before promoting.' });
      return;
    }

    const runs = await query(
      'SELECT * FROM suite_runs WHERE prompt_id = ? AND version_id = ? ORDER BY created_at DESC LIMIT 1',
      [promptId, versionId]
    ) as any[];
    const latestRun = runs[0];
    const minScore = prompt.min_score ?? 70;

    if (!latestRun || !latestRun.passed) {
      res.status(409).json({ error: 'This draft has not passed the case suite.' });
      return;
    }
    if (latestRun.min_score !== minScore) {
      res.status(409).json({ error: 'The minimum score changed after the last suite run. Run the suite again.' });
      return;
    }

    const production = await query(
      'SELECT * FROM prompt_versions WHERE prompt_id = ? AND is_active = 1',
      [promptId]
    ) as any[];

    if (production[0] && production[0].id !== versionId && latestRun.baseline_version_id !== production[0].id) {
      res.status(409).json({ error: 'Production changed after the last suite run. Run the suite again.' });
      return;
    }

    const requiredVariables = extractVariables(versions[0].content);
    await query('UPDATE prompt_versions SET is_active = FALSE WHERE prompt_id = ?', [promptId]);
    await query(
      'UPDATE prompt_versions SET is_active = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND prompt_id = ?',
      [versionId, promptId]
    );
    await query(
      `UPDATE prompts
       SET production_model = ?, required_variables = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [latestRun.model, JSON.stringify(requiredVariables), promptId]
    );
    await query(
      `INSERT INTO promotions (id, prompt_id, version_id, previous_version_id, suite_run_id, model, kind)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), promptId, versionId, production[0]?.id || null, latestRun.id, latestRun.model, 'promote']
    );

    res.status(200).json({
      message: 'Version promoted to production',
      production_model: latestRun.model,
      required_variables: requiredVariables,
    });
  } catch (error) {
    console.error('Error promoting version:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/prompts/:promptId/versions/:versionId/activate', async (req: AuthRequest, res: Response) => {
  const promptId = String(req.params.promptId);
  const versionId = String(req.params.versionId);

  try {
    const prompt = await getOwnedPrompt(promptId, req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const versions = await query(
      'SELECT * FROM prompt_versions WHERE id = ? AND prompt_id = ?',
      [versionId, promptId]
    ) as any[];
    if (versions.length === 0) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    const passing = await query(
      'SELECT * FROM suite_runs WHERE version_id = ? AND passed = 1 ORDER BY created_at DESC LIMIT 1',
      [versionId]
    ) as any[];

    const previouslyPromoted = await query(
      'SELECT id FROM promotions WHERE prompt_id = ? AND version_id = ? LIMIT 1',
      [promptId, versionId]
    ) as any[];

    if (passing.length === 0 && previouslyPromoted.length === 0) {
      res.status(409).json({ error: 'Rollback is only allowed for a version that previously passed the case suite.' });
      return;
    }

    const production = await query(
      'SELECT id FROM prompt_versions WHERE prompt_id = ? AND is_active = 1',
      [promptId]
    ) as any[];

    const model = passing[0]?.model || prompt.production_model || null;
    const requiredVariables = extractVariables(versions[0].content);

    await query('UPDATE prompt_versions SET is_active = FALSE WHERE prompt_id = ?', [promptId]);
    const result = await query(
      'UPDATE prompt_versions SET is_active = TRUE WHERE id = ? AND prompt_id = ?',
      [versionId, promptId]
    ) as any;

    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    await query(
      `UPDATE prompts
       SET production_model = ?, required_variables = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [model, JSON.stringify(requiredVariables), promptId]
    );
    await query(
      `INSERT INTO promotions (id, prompt_id, version_id, previous_version_id, suite_run_id, model, kind)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), promptId, versionId, production[0]?.id || null, passing[0]?.id || null, model, 'rollback']
    );

    res.status(200).json({ message: 'Production rolled back to this version', production_model: model });
  } catch (error) {
    console.error('Error activating version:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/prompts/:promptId/versions/:versionId', async (req: AuthRequest, res: Response) => {
  const promptId = String(req.params.promptId);
  const versionId = String(req.params.versionId);

  try {
    const prompt = await getOwnedPrompt(promptId, req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const versions = await query(
      'SELECT * FROM prompt_versions WHERE id = ? AND prompt_id = ?',
      [versionId, promptId]
    ) as any[];

    if (versions.length === 0) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    res.status(200).json(versions[0]);
  } catch (error) {
    console.error('Error fetching version:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/prompts/:promptId', async (req: AuthRequest, res: Response) => {
  const promptId = String(req.params.promptId);

  try {
    const prompt = await getOwnedPrompt(promptId, req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const versions = await query('SELECT id FROM prompt_versions WHERE prompt_id = ?', [promptId]) as any[];
    for (const version of versions) {
      await query('DELETE FROM test_results WHERE prompt_version_id = ?', [version.id]);
    }
    await query('DELETE FROM production_calls WHERE prompt_id = ?', [promptId]);
    await query('DELETE FROM promotions WHERE prompt_id = ?', [promptId]);
    await query('DELETE FROM suite_runs WHERE prompt_id = ?', [promptId]);
    await query('DELETE FROM prompt_cases WHERE prompt_id = ?', [promptId]);
    await query('DELETE FROM prompt_versions WHERE prompt_id = ?', [promptId]);
    await query('DELETE FROM prompts WHERE id = ?', [promptId]);

    res.status(200).json({ message: 'Prompt and all its versions deleted' });
  } catch (error) {
    console.error('Error deleting prompt:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/prompts/:promptId', async (req: AuthRequest, res: Response) => {
  const promptId = String(req.params.promptId);
  const { evaluation_rubric, min_score } = req.body;

  try {
    const prompt = await getOwnedPrompt(promptId, req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const nextMinScore = min_score === undefined || min_score === null
      ? (prompt.min_score ?? 70)
      : Number(min_score);

    if (!Number.isFinite(nextMinScore) || nextMinScore < 0 || nextMinScore > 100) {
      res.status(400).json({ error: 'Minimum score must be between 0 and 100.' });
      return;
    }

    await query(
      'UPDATE prompts SET evaluation_rubric = ?, min_score = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [
        evaluation_rubric === undefined ? prompt.evaluation_rubric : (evaluation_rubric || null),
        Math.round(nextMinScore),
        promptId,
      ]
    );

    const updated = await getOwnedPrompt(promptId, req.user.id);
    res.status(200).json(serializePrompt(updated));
  } catch (error) {
    console.error('Error updating prompt:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function serializePrompt(prompt: any) {
  return {
    ...prompt,
    min_score: prompt.min_score ?? 70,
    required_variables: parseJson<string[]>(prompt.required_variables, []),
  };
}

export default router;
