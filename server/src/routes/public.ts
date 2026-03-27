import { Router, Request, Response } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Groq from 'groq-sdk';
import { query } from '../db';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Endpoint for executing a deployed prompt
// POST /api/public/execute/:promptId
router.post('/execute/:promptId', async (req: Request, res: Response) => {
  const { promptId } = req.params;
  const { variables } = req.body;
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid workspace API key' });
    return;
  }

  const apiKey = authHeader.split(' ')[1];

  try {
    // Validate API key and get user
    const users = await query('SELECT id, gemini_api_key, groq_api_key FROM users WHERE workspace_api_key = ?', [apiKey]) as any[];
    if (users.length === 0) {
      res.status(401).json({ error: 'Unauthorized: Invalid workspace API key' });
      return;
    }
    const user = users[0];

    // Verify prompt belongs to user and get active version
    const prompts = await query(`
      SELECT p.id, pv.id as version_id, pv.content, pv.temperature, pv.max_tokens, pv.top_p 
      FROM prompts p
      JOIN prompt_versions pv ON p.id = pv.prompt_id
      WHERE p.id = ? AND p.project_id IN (SELECT id FROM projects WHERE user_id = ?) AND pv.is_active = TRUE
    `, [promptId, user.id]) as any[];

    if (prompts.length === 0) {
      res.status(404).json({ error: 'Prompt not found or has no active versions' });
      return;
    }
    const promptDetails = prompts[0];

    // Parse variables
    let finalContent = promptDetails.content;
    if (variables && typeof variables === 'object') {
      for (const [key, value] of Object.entries(variables)) {
        const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
        finalContent = finalContent.replace(regex, String(value));
      }
    }

    // Try Gemini first, then LLaMA if keys exist
    let output = '';
    const temp = promptDetails.temperature;
    const maxTokens = promptDetails.max_tokens;
    const topP = promptDetails.top_p;
    let latency_ms = 0;
    const startTime = Date.now();

    if (user.gemini_api_key) {
      const genAI = new GoogleGenerativeAI(user.gemini_api_key);
      const geminiModel = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        generationConfig: {
          temperature: typeof temp === 'number' ? temp : undefined,
          maxOutputTokens: typeof maxTokens === 'number' ? maxTokens : undefined,
          topP: typeof topP === 'number' ? topP : undefined
        }
      });
      const result = await geminiModel.generateContent(finalContent);
      output = (await result.response).text();
      latency_ms = Date.now() - startTime;
    } else if (user.groq_api_key) {
      const groq = new Groq({ apiKey: user.groq_api_key });
      const completion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: finalContent }],
        model: 'llama-3.3-70b-versatile',
        temperature: typeof temp === 'number' ? temp : undefined,
        max_tokens: typeof maxTokens === 'number' ? maxTokens : undefined,
        top_p: typeof topP === 'number' ? topP : undefined
      });
      output = completion.choices[0]?.message?.content || '';
      latency_ms = Date.now() - startTime;
    } else {
      res.status(400).json({ error: 'No LLM API keys configured in Workspace' });
      return;
    }

    res.status(200).json({ 
      success: true,
      output,
      latency_ms
    });
  } catch (error: any) {
    console.error('Public execution error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
