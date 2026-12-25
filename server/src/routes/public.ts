import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db';
import { decryptSecret } from '../crypto';
import { parseJson } from '../access';
import { applyVariables, missingVariables, ModelId, runModel } from '../llm';

const router = Router();

router.post('/execute/:promptId', async (req: Request, res: Response) => {
  const promptId = String(req.params.promptId);
  const { variables } = req.body;
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid workspace API key' });
    return;
  }

  const apiKey = authHeader.split(' ')[1];

  try {
    const users = await query(
      'SELECT id, gemini_api_key, groq_api_key FROM users WHERE workspace_api_key = ?',
      [apiKey]
    ) as any[];
    if (users.length === 0) {
      res.status(401).json({ error: 'Unauthorized: Invalid workspace API key' });
      return;
    }
    const user = users[0];

    const prompts = await query(`
      SELECT p.id, p.production_model, p.required_variables,
             pv.id as version_id, pv.version_number, pv.content, pv.temperature, pv.max_tokens, pv.top_p
      FROM prompts p
      JOIN prompt_versions pv ON p.id = pv.prompt_id
      WHERE p.id = ? AND p.project_id IN (SELECT id FROM projects WHERE user_id = ?) AND pv.is_active = 1
    `, [promptId, user.id]) as any[];

    if (prompts.length === 0) {
      await logCall({
        promptId,
        versionId: null,
        userId: user.id,
        model: null,
        variables,
        status: 'error',
        error: 'Prompt not found or has no production version',
      });
      res.status(404).json({ error: 'Prompt not found or has no production version' });
      return;
    }

    const promptDetails = prompts[0];
    const required = parseJson<string[]>(promptDetails.required_variables, []);
    const missingRequired = required.filter((name) => {
      const value = variables?.[name];
      return value === undefined || value === null || String(value).trim() === '';
    });
    const missingInTemplate = missingVariables(promptDetails.content, variables);
    const missing = Array.from(new Set([...missingRequired, ...missingInTemplate]));

    if (missing.length > 0) {
      await logCall({
        promptId,
        versionId: promptDetails.version_id,
        userId: user.id,
        model: promptDetails.production_model,
        variables,
        status: 'error',
        error: `Missing variables: ${missing.join(', ')}`,
      });
      res.status(400).json({ error: `Missing variables: ${missing.join(', ')}` });
      return;
    }

    const model = (promptDetails.production_model || 'gemini') as ModelId;
    const keys = {
      gemini: decryptSecret(user.gemini_api_key),
      groq: decryptSecret(user.groq_api_key),
    };

    if (model === 'gemini' && !keys.gemini) {
      res.status(400).json({ error: 'Production model is Gemini, but no Gemini key is configured.' });
      return;
    }
    if (model === 'llama' && !keys.groq) {
      res.status(400).json({ error: 'Production model is Llama, but no Groq key is configured.' });
      return;
    }

    const finalContent = applyVariables(promptDetails.content, variables);
    const generated = await runModel(model, finalContent, keys, {
      temperature: promptDetails.temperature,
      max_tokens: promptDetails.max_tokens,
      top_p: promptDetails.top_p,
    });

    await logCall({
      promptId,
      versionId: promptDetails.version_id,
      userId: user.id,
      model,
      variables,
      output: generated.output,
      latency_ms: generated.latency_ms,
      tokens_used: generated.tokens_used,
      status: 'ok',
    });

    res.status(200).json({
      success: true,
      output: generated.output,
      latency_ms: generated.latency_ms,
      tokens_used: generated.tokens_used,
      model,
      version_number: promptDetails.version_number,
    });
  } catch (error: any) {
    console.error('Public execution error:', error);
    res.status(500).json({ error: error.message });
  }
});

async function logCall(input: {
  promptId: string;
  versionId: string | null;
  userId: string;
  model: string | null;
  variables?: unknown;
  output?: string;
  latency_ms?: number;
  tokens_used?: number | null;
  status: string;
  error?: string;
}) {
  try {
    await query(
      `INSERT INTO production_calls
        (id, prompt_id, version_id, user_id, model, variables, output, latency_ms, tokens_used, status, error)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        input.promptId,
        input.versionId,
        input.userId,
        input.model,
        input.variables ? JSON.stringify(input.variables) : null,
        input.output || null,
        input.latency_ms ?? null,
        input.tokens_used ?? null,
        input.status,
        input.error || null,
      ]
    );
  } catch (error) {
    console.error('Failed to log production call', error);
  }
}

export default router;
