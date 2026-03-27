import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Groq from 'groq-sdk';
import { query } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.post('/', async (req: AuthRequest, res: Response) => {
  const { promptVersionId, model, content, variables, evaluation_rubric, temperature, max_tokens, top_p } = req.body;

  if (!promptVersionId) {
    res.status(400).json({ error: 'Please save a version of your prompt before testing.' });
    return;
  }

  try {
    const users = await query('SELECT gemini_api_key, groq_api_key FROM users WHERE id = ?', [req.user.id]) as any[];
    const userKeys = users[0] || {};
    const currentGeminiKey = userKeys.gemini_api_key || process.env.GEMINI_API_KEY;
    const currentGroqKey = userKeys.groq_api_key || process.env.GROQ_API_KEY;

    let finalContent = content;

    if (variables && typeof variables === 'object') {
      for (const [key, value] of Object.entries(variables)) {
        const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
        finalContent = finalContent.replace(regex, String(value));
      }
    }

    let output = '';
    let tokens_used = null;
    let latency_ms = 0;
    const startTime = Date.now();

    if (model === 'gemini') {
      if (!currentGeminiKey) { res.status(400).json({ error: 'Gemini API Key is missing. Please configure it in Settings.' }); return; }
      const genAI = new GoogleGenerativeAI(currentGeminiKey);
      const geminiModel = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        generationConfig: {
          temperature: typeof temperature === 'number' ? temperature : undefined,
          maxOutputTokens: typeof max_tokens === 'number' ? max_tokens : undefined,
          topP: typeof top_p === 'number' ? top_p : undefined
        }
      });
      const result = await geminiModel.generateContent(finalContent);
      const response = await result.response;
      output = response.text();
      latency_ms = Date.now() - startTime;
      
    } else if (model === 'llama') {
      if (!currentGroqKey) { res.status(400).json({ error: 'Groq API Key is missing. Please configure it in Settings.' }); return; }
      const groq = new Groq({ apiKey: currentGroqKey });
      const completion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: finalContent }],
        model: 'llama-3.3-70b-versatile',
        temperature: typeof temperature === 'number' ? temperature : undefined,
        max_tokens: typeof max_tokens === 'number' ? max_tokens : undefined,
        top_p: typeof top_p === 'number' ? top_p : undefined
      });
      output = completion.choices[0]?.message?.content || '';
      latency_ms = Date.now() - startTime;
      tokens_used = completion.usage?.total_tokens || null;

    } else {
      res.status(400).json({ error: 'Unsupported model specified' });
      return;
    }

    let score = null;
    if (evaluation_rubric && currentGeminiKey && output) {
      try {
        const graderAI = new GoogleGenerativeAI(currentGeminiKey);
        const graderModel = graderAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const gradePrompt = `You are an expert AI evaluator. Grade the following output based on this rubric: "${evaluation_rubric}". Return ONLY a single integer from 0 to 100 representing the score. Do not include any other text.\n\nOutput to grade:\n${output}`;
        const gradeResult = await graderModel.generateContent(gradePrompt);
        const scoreStr = await gradeResult.response.text();
        const parsed = parseInt(scoreStr.trim().replace(/[^0-9]/g, ''), 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
          score = parsed;
        }
      } catch (e) {
        console.error('Grading failed', e);
      }
    }

    const testResultId = uuidv4();
    const variablesStr = variables ? JSON.stringify(variables) : null;

    await query(
      `INSERT INTO test_results 
        (id, prompt_version_id, model, input_variables, output, latency_ms, tokens_used, score) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [testResultId, promptVersionId, model, variablesStr, output, latency_ms, tokens_used, score]
    );

    res.status(200).json({
      output,
      latency_ms,
      tokens_used,
      model,
      score
    });
  } catch (error: any) {
    console.error('Test execution error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
