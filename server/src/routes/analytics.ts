import { Router, Response } from 'express';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user.id;

    const projectsData = await query('SELECT COUNT(*) as count FROM projects WHERE user_id = ?', [userId]) as any[];
    const totalProjects = projectsData[0].count;

    const promptsData = await query(`
      SELECT COUNT(p.id) as count 
      FROM prompts p 
      JOIN projects pr ON p.project_id = pr.id 
      WHERE pr.user_id = ?
    `, [userId]) as any[];
    const totalPrompts = promptsData[0].count;

    const tokensData = await query(`
      SELECT 
        COUNT(tr.id) as testCount, 
        SUM(tr.tokens_used) as totalTokens 
      FROM test_results tr
      JOIN prompt_versions pv ON tr.prompt_version_id = pv.id
      JOIN prompts p ON pv.prompt_id = p.id
      JOIN projects pr ON p.project_id = pr.id
      WHERE pr.user_id = ?
    `, [userId]) as any[];
    
    const testsRun = tokensData[0].testCount || 0;
    const tokensUsed = tokensData[0].totalTokens || 0;

    res.status(200).json({
      totalProjects,
      totalPrompts,
      testsRun,
      tokensUsed
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
