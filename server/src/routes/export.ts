import { Router, Response } from 'express';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user.id;
    
    const projects = await query('SELECT * FROM projects WHERE user_id = ?', [userId]) as any[];
    
    const prompts = await query(`
      SELECT p.* 
      FROM prompts p
      JOIN projects pr ON p.project_id = pr.id
      WHERE pr.user_id = ?
    `, [userId]) as any[];

    // Fetch all versions
    const versions = await query(`
      SELECT pv.* 
      FROM prompt_versions pv
      JOIN prompts p ON pv.prompt_id = p.id
      JOIN projects pr ON p.project_id = pr.id
      WHERE pr.user_id = ?
    `, [userId]) as any[];

    // Construct JSON tree
    const exportData = projects.map(proj => {
      const projPrompts = prompts.filter(p => p.project_id === proj.id).map(p => {
        const pVersions = versions.filter(v => v.prompt_id === p.id).map(v => ({
          version_number: v.version_number,
          content: v.content,
          description: v.description,
          is_active: v.is_active,
          created_at: v.created_at
        }));

        return {
          id: p.id,
          name: p.name,
          created_at: p.created_at,
          versions: pVersions
        };
      });

      return {
        id: proj.id,
        name: proj.name,
        description: proj.description,
        created_at: proj.created_at,
        prompts: projPrompts
      };
    });

    res.status(200).json({
      export_date: new Date().toISOString(),
      user: req.user.email,
      data: exportData
    });
  } catch (error) {
    console.error('Error exporting data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
