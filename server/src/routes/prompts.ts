import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/projects/:projectId/prompts', async (req: AuthRequest, res: Response) => {
  const { projectId } = req.params;

  try {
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

    res.status(200).json(prompts);
  } catch (error) {
    console.error('Error fetching prompts:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/projects/:projectId/prompts', async (req: AuthRequest, res: Response) => {
  const { projectId } = req.params;
  const { name } = req.body;

  if (!name || name.trim() === '') {
    res.status(400).json({ error: 'Name is required' });
    return;
  }

  try {
    const id = uuidv4();
    await query(
      'INSERT INTO prompts (id, project_id, name) VALUES (?, ?, ?)',
      [id, projectId, name]
    );

    const newPrompt = await query('SELECT * FROM prompts WHERE id = ?', [id]);
    res.status(201).json(newPrompt[0]);
  } catch (error) {
    console.error('Error creating prompt:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/prompts/:promptId/versions', async (req: AuthRequest, res: Response) => {
  const { promptId } = req.params;
  const { content, description, temperature, max_tokens, top_p } = req.body;

  if (!content) {
    res.status(400).json({ error: 'Content is required' });
    return;
  }

  try {
    const versions = await query(
      'SELECT MAX(version_number) as max_version FROM prompt_versions WHERE prompt_id = ?',
      [promptId]
    ) as any[];

    const currentMax = versions[0]?.max_version || 0;
    const newVersionNumber = currentMax + 1;

    await query('UPDATE prompt_versions SET is_active = FALSE WHERE prompt_id = ?', [promptId]);

    const id = uuidv4();
    await query(
      'INSERT INTO prompt_versions (id, prompt_id, version_number, content, description, is_active, temperature, max_tokens, top_p) VALUES (?, ?, ?, ?, ?, TRUE, ?, ?, ?)',
      [id, promptId, newVersionNumber, content, description || null, temperature ?? null, max_tokens ?? null, top_p ?? null]
    );

    const newVersion = await query('SELECT * FROM prompt_versions WHERE id = ?', [id]);
    res.status(201).json(newVersion[0]);
  } catch (error) {
    console.error('Error creating prompt version:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/prompts/:promptId/versions', async (req: AuthRequest, res: Response) => {
  const { promptId } = req.params;

  try {
    const versions = await query(
      'SELECT * FROM prompt_versions WHERE prompt_id = ? ORDER BY version_number DESC',
      [promptId]
    );
    res.status(200).json(versions);
  } catch (error) {
    console.error('Error fetching prompt versions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/prompts/:promptId/versions/:versionId/activate', async (req: AuthRequest, res: Response) => {
  const { promptId, versionId } = req.params;

  try {
    await query('UPDATE prompt_versions SET is_active = FALSE WHERE prompt_id = ?', [promptId]);
    
    const result = await query(
      'UPDATE prompt_versions SET is_active = TRUE WHERE id = ? AND prompt_id = ?',
      [versionId, promptId]
    ) as any;

    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    res.status(200).json({ message: 'Version activated' });
  } catch (error) {
    console.error('Error activating version:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/prompts/:promptId/versions/:versionId', async (req: AuthRequest, res: Response) => {
  const { promptId, versionId } = req.params;

  try {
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
  const { promptId } = req.params;

  try {
    await query('DELETE FROM prompt_versions WHERE prompt_id = ?', [promptId]);
    const result = await query('DELETE FROM prompts WHERE id = ?', [promptId]) as any;

    if (result.rowsAffected === 0) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    res.status(200).json({ message: 'Prompt and all its versions deleted' });
  } catch (error) {
    console.error('Error deleting prompt:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/prompts/:promptId', async (req: AuthRequest, res: Response) => {
  const { promptId } = req.params;
  const { evaluation_rubric } = req.body;

  try {
    const result = await query(
      'UPDATE prompts SET evaluation_rubric = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [evaluation_rubric || null, promptId]
    ) as any;

    if (result.affectedRows === 0) {
      res.status(404).json({ error: 'Prompt not found' });
      return;
    }

    res.status(200).json({ message: 'Prompt updated successfully' });
  } catch (error) {
    console.error('Error updating prompt:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
