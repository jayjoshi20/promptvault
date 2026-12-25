import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { encryptSecret, isEncrypted } from './crypto';

dotenv.config();

let dbPromise: Promise<Database<sqlite3.Database, sqlite3.Statement>>;

async function ensureColumn(
  db: Database<sqlite3.Database, sqlite3.Statement>,
  table: string,
  column: string,
  definition: string
) {
  const columns = await db.all(`PRAGMA table_info(${table})`);
  if (!columns.some((entry: any) => entry.name === column)) {
    await db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
  }
}

async function migrate(db: Database<sqlite3.Database, sqlite3.Statement>) {
  await ensureColumn(db, 'prompts', 'min_score', 'min_score INTEGER DEFAULT 70');
  await ensureColumn(db, 'prompts', 'production_model', 'production_model VARCHAR(32)');
  await ensureColumn(db, 'prompts', 'required_variables', 'required_variables TEXT');

  await ensureColumn(db, 'test_results', 'score_rationale', 'score_rationale TEXT');
  await ensureColumn(db, 'test_results', 'criterion_scores', 'criterion_scores TEXT');
  await ensureColumn(db, 'test_results', 'case_id', 'case_id VARCHAR(36)');
  await ensureColumn(db, 'test_results', 'suite_run_id', 'suite_run_id VARCHAR(36)');
  await ensureColumn(db, 'test_results', 'side', 'side VARCHAR(16)');
  await ensureColumn(db, 'suite_runs', 'case_results', 'case_results TEXT');

  const users = await db.all('SELECT id, gemini_api_key, groq_api_key FROM users');
  for (const user of users) {
    const gemini = user.gemini_api_key && !isEncrypted(user.gemini_api_key)
      ? encryptSecret(user.gemini_api_key)
      : user.gemini_api_key;
    const groq = user.groq_api_key && !isEncrypted(user.groq_api_key)
      ? encryptSecret(user.groq_api_key)
      : user.groq_api_key;
    if (gemini !== user.gemini_api_key || groq !== user.groq_api_key) {
      await db.run('UPDATE users SET gemini_api_key = ?, groq_api_key = ? WHERE id = ?', [gemini, groq, user.id]);
    }
  }
}

const initDb = async () => {
  const db = await open({
    filename: path.join(__dirname, '../database.sqlite'),
    driver: sqlite3.Database,
  });

  const schemaPath = path.join(__dirname, './models/schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf8');
    const statements = schema.split(';').map((statement) => statement.trim()).filter(Boolean);
    for (const statement of statements) {
      await db.exec(statement);
    }
  } else {
    console.error('Schema file not found at', schemaPath);
  }

  await migrate(db);
  return db;
};

dbPromise = initDb();

export const query = async (sql: string, params: any[] = []) => {
  try {
    const db = await dbPromise;

    if (sql.trim().toUpperCase().startsWith('SELECT')) {
      return await db.all(sql, params);
    }

    const result = await db.run(sql, params);
    return {
      affectedRows: result.changes,
      insertId: result.lastID,
    };
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
};

export const ready = () => dbPromise;
