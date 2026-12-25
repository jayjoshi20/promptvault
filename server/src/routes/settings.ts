import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { decryptSecret, encryptSecret } from '../crypto';

const router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const users = await query(
      'SELECT gemini_api_key, groq_api_key, workspace_api_key FROM users WHERE id = ?',
      [req.user.id]
    ) as any[];
    if (users.length === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    let { workspace_api_key } = users[0];
    const gemini_api_key = decryptSecret(users[0].gemini_api_key);
    const groq_api_key = decryptSecret(users[0].groq_api_key);

    if (!workspace_api_key) {
      workspace_api_key = `pv_${uuidv4().replace(/-/g, '')}`;
      await query('UPDATE users SET workspace_api_key = ? WHERE id = ?', [workspace_api_key, req.user.id]);
    }

    res.status(200).json({
      gemini_configured: !!gemini_api_key,
      groq_configured: !!groq_api_key,
      gemini_preview: gemini_api_key ? `...${gemini_api_key.slice(-4)}` : null,
      groq_preview: groq_api_key ? `...${groq_api_key.slice(-4)}` : null,
      workspace_api_key,
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/', async (req: AuthRequest, res: Response) => {
  const { gemini_api_key, groq_api_key } = req.body;

  try {
    if (gemini_api_key !== undefined) {
      await query('UPDATE users SET gemini_api_key = ? WHERE id = ?', [
        gemini_api_key === '' ? null : encryptSecret(gemini_api_key),
        req.user.id,
      ]);
    }

    if (groq_api_key !== undefined) {
      await query('UPDATE users SET groq_api_key = ? WHERE id = ?', [
        groq_api_key === '' ? null : encryptSecret(groq_api_key),
        req.user.id,
      ]);
    }

    res.status(200).json({ message: 'Settings updated successfully' });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/rotate-workspace-key', async (req: AuthRequest, res: Response) => {
  try {
    const workspace_api_key = `pv_${uuidv4().replace(/-/g, '')}`;
    await query(
      'UPDATE users SET workspace_api_key = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [workspace_api_key, req.user.id]
    );
    res.status(200).json({ workspace_api_key });
  } catch (error) {
    console.error('Error rotating workspace key:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
