import { GoogleGenerativeAI } from '@google/generative-ai';
import Groq from 'groq-sdk';

export type ModelId = 'gemini' | 'llama';

export interface ModelKeys {
  gemini: string | null;
  groq: string | null;
}

export interface GenerationParams {
  temperature?: number | null;
  max_tokens?: number | null;
  top_p?: number | null;
}

export interface ModelResult {
  output: string;
  latency_ms: number;
  tokens_used: number | null;
}

export interface CriterionScore {
  name: string;
  score: number;
  note: string;
}

export interface GradeResult {
  score: number | null;
  rationale: string | null;
  criteria: CriterionScore[];
}

export function applyVariables(content: string, variables?: Record<string, unknown> | null): string {
  let finalContent = content;
  if (variables && typeof variables === 'object') {
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`\\{\\{${escapeRegExp(key)}\\}\\}`, 'g');
      finalContent = finalContent.replace(regex, String(value ?? ''));
    }
  }
  return finalContent;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function missingVariables(content: string, variables?: Record<string, unknown> | null): string[] {
  const required = Array.from(content.matchAll(/\{\{([^}]+)\}\}/g)).map((match) => match[1].trim());
  const provided = variables || {};
  return Array.from(new Set(required)).filter((name) => {
    const value = provided[name];
    return value === undefined || value === null || String(value).trim() === '';
  });
}

export async function runModel(
  model: ModelId,
  content: string,
  keys: ModelKeys,
  params: GenerationParams
): Promise<ModelResult> {
  const startTime = Date.now();

  if (model === 'gemini') {
    if (!keys.gemini) {
      throw new Error('Gemini API Key is missing. Please configure it in Settings.');
    }
    const genAI = new GoogleGenerativeAI(keys.gemini);
    const geminiModel = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        temperature: typeof params.temperature === 'number' ? params.temperature : undefined,
        maxOutputTokens: typeof params.max_tokens === 'number' ? params.max_tokens : undefined,
        topP: typeof params.top_p === 'number' ? params.top_p : undefined,
      },
    });
    const result = await geminiModel.generateContent(content);
    const response = await result.response;
    const usage = (response as any).usageMetadata;
    return {
      output: response.text(),
      latency_ms: Date.now() - startTime,
      tokens_used: usage?.totalTokenCount ?? null,
    };
  }

  if (model === 'llama') {
    if (!keys.groq) {
      throw new Error('Groq API Key is missing. Please configure it in Settings.');
    }
    const groq = new Groq({ apiKey: keys.groq });
    const completion = await groq.chat.completions.create({
      messages: [{ role: 'user', content }],
      model: 'llama-3.3-70b-versatile',
      temperature: typeof params.temperature === 'number' ? params.temperature : undefined,
      max_tokens: typeof params.max_tokens === 'number' ? params.max_tokens : undefined,
      top_p: typeof params.top_p === 'number' ? params.top_p : undefined,
    });
    return {
      output: completion.choices[0]?.message?.content || '',
      latency_ms: Date.now() - startTime,
      tokens_used: completion.usage?.total_tokens || null,
    };
  }

  throw new Error('Unsupported model specified');
}

export async function gradeOutput(
  output: string,
  rubric: string | null | undefined,
  geminiKey: string | null
): Promise<GradeResult> {
  if (!rubric || !output) {
    return { score: null, rationale: null, criteria: [] };
  }
  if (!geminiKey) {
    throw new Error('Gemini API Key is required to grade outputs against a rubric.');
  }

  const graderAI = new GoogleGenerativeAI(geminiKey);
  const graderModel = graderAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
  const gradePrompt = `You are an expert evaluator. Grade the output against this rubric:
${rubric}

Return ONLY valid JSON with this shape:
{"score": <integer 0-100>, "rationale": "<one or two sentences>", "criteria": [{"name": "<rubric line>", "score": <integer 0-100>, "note": "<short reason>"}]}

Output to grade:
${output}`;

  const gradeResult = await graderModel.generateContent(gradePrompt);
  const raw = (await gradeResult.response).text().trim();
  return parseGrade(raw);
}

export function parseGrade(raw: string): GradeResult {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      const score = clampScore(parsed.score);
      const criteria = Array.isArray(parsed.criteria)
        ? parsed.criteria
            .map((item: any) => ({
              name: String(item?.name || 'Criterion'),
              score: clampScore(item?.score) ?? 0,
              note: String(item?.note || ''),
            }))
            .filter((item: CriterionScore) => item.name)
        : [];
      return {
        score,
        rationale: parsed.rationale ? String(parsed.rationale) : null,
        criteria,
      };
    } catch {
      // Fall through to integer parsing.
    }
  }

  const parsed = parseInt(raw.replace(/[^0-9]/g, ''), 10);
  return {
    score: clampScore(parsed),
    rationale: null,
    criteria: [],
  };
}

function clampScore(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed)) return null;
  if (parsed < 0 || parsed > 100) return null;
  return Math.round(parsed);
}
