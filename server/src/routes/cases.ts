import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getOwnedPrompt, parseJson } from '../access';

const router = Router();
router.use(authenticate);

router.get('/prompts/:promptId/cases', async (req: AuthRequest, res: Response) => {
  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const cases = await query(
      'SELECT * FROM prompt_cases WHERE prompt_id = ? ORDER BY created_at ASC',
      [prompt.id]
    ) as any[];

    res.status(200).json(cases.map(serializeCase));
  } catch (error) {
    console.error('Error fetching cases:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/prompts/:promptId/cases', async (req: AuthRequest, res: Response) => {
  const { name, variables } = req.body;

  if (!name || String(name).trim() === '') {
    res.status(400).json({ error: 'Case name is required' });
    return;
  }

  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const id = uuidv4();
    await query(
      'INSERT INTO prompt_cases (id, prompt_id, name, variables) VALUES (?, ?, ?, ?)',
      [id, prompt.id, String(name).trim(), JSON.stringify(variables && typeof variables === 'object' ? variables : {})]
    );

    const created = await query('SELECT * FROM prompt_cases WHERE id = ?', [id]) as any[];
    res.status(201).json(serializeCase(created[0]));
  } catch (error) {
    console.error('Error creating case:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/prompts/:promptId/cases/:caseId', async (req: AuthRequest, res: Response) => {
  const { name, variables } = req.body;

  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const existing = await query(
      'SELECT * FROM prompt_cases WHERE id = ? AND prompt_id = ?',
      [String(req.params.caseId), prompt.id]
    ) as any[];
    if (existing.length === 0) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    await query(
      'UPDATE prompt_cases SET name = ?, variables = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [
        name ? String(name).trim() : existing[0].name,
        JSON.stringify(variables && typeof variables === 'object' ? variables : parseJson(existing[0].variables, {})),
        String(req.params.caseId),
      ]
    );

    const updated = await query('SELECT * FROM prompt_cases WHERE id = ?', [String(req.params.caseId)]) as any[];
    res.status(200).json(serializeCase(updated[0]));
  } catch (error) {
    console.error('Error updating case:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/prompts/:promptId/cases/:caseId', async (req: AuthRequest, res: Response) => {
  try {
    const prompt = await getOwnedPrompt(String(req.params.promptId), req.user.id);
    if (!prompt) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    const result = await query(
      'DELETE FROM prompt_cases WHERE id = ? AND prompt_id = ?',
      [String(req.params.caseId), prompt.id]
    ) as any;

    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    res.status(200).json({ message: 'Case deleted' });
  } catch (error) {
    console.error('Error deleting case:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function serializeCase(row: any) {
  return {
    ...row,
    variables: parseJson<Record<string, string>>(row.variables, {}),
  };
}

export default router;
