import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const projects = await query(
      'SELECT * FROM projects WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.status(200).json(projects);
  } catch (error) {
    console.error('Error fetching projects:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  const { name, description } = req.body;

  if (!name || name.trim() === '') {
    res.status(400).json({ error: 'Name is required' });
    return;
  }

  try {
    const id = uuidv4();
    await query(
      'INSERT INTO projects (id, user_id, name, description) VALUES (?, ?, ?, ?)',
      [id, req.user.id, name, description || null]
    );

    const newProject = await query('SELECT * FROM projects WHERE id = ?', [id]);
    res.status(201).json(newProject[0]);
  } catch (error) {
    console.error('Error creating project:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  try {
    const projects = await query('SELECT * FROM projects WHERE id = ? AND user_id = ?', [
      id,
      req.user.id
    ]) as any[];

    if (projects.length === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    res.status(200).json(projects[0]);
  } catch (error) {
    console.error('Error fetching project:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  try {
    const results = await query('DELETE FROM projects WHERE id = ? AND user_id = ?', [
      id,
      req.user.id
    ]) as any;

    if (results.affectedRows === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    res.status(200).json({ message: 'Project deleted' });
  } catch (error) {
    console.error('Error deleting project:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
