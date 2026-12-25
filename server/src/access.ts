import { query } from './db';

export async function getOwnedProject(projectId: string, userId: string) {
  const rows = await query(
    'SELECT * FROM projects WHERE id = ? AND user_id = ?',
    [projectId, userId]
  ) as any[];
  return rows[0] || null;
}

export async function getOwnedPrompt(promptId: string, userId: string) {
  const rows = await query(
    `SELECT p.*
     FROM prompts p
     JOIN projects pr ON p.project_id = pr.id
     WHERE p.id = ? AND pr.user_id = ?`,
    [promptId, userId]
  ) as any[];
  return rows[0] || null;
}

export async function getOwnedVersion(versionId: string, userId: string) {
  const rows = await query(
    `SELECT pv.*, p.project_id, pr.user_id
     FROM prompt_versions pv
     JOIN prompts p ON pv.prompt_id = p.id
     JOIN projects pr ON p.project_id = pr.id
     WHERE pv.id = ? AND pr.user_id = ?`,
    [versionId, userId]
  ) as any[];
  return rows[0] || null;
}

export function extractVariables(content: string): string[] {
  const matches = Array.from(content.matchAll(/\{\{([^}]+)\}\}/g)).map((match) => match[1].trim());
  return Array.from(new Set(matches.filter(Boolean)));
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
