import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

let dbPromise: Promise<Database<sqlite3.Database, sqlite3.Statement>>;

const initDb = async () => {
  // Create database in the server folder
  const db = await open({
    filename: path.join(__dirname, '../database.sqlite'),
    driver: sqlite3.Database
  });

  // Automatically provision the tables if they don't exist
  const schemaPath = path.join(__dirname, './models/schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf8');
    // SQLite executes multiple statements best if separated
    const statements = schema.split(';').map(s => s.trim()).filter(Boolean);
    for (const stmt of statements) {
      await db.exec(stmt).catch((err: any) => {
        if (!err.message.includes('already exists')) {
          console.error('Error running schema statement:', err);
        }
      });
    }
  } else {
    console.error('Schema file not found at', schemaPath);
  }

  return db;
};

dbPromise = initDb();

export const query = async (sql: string, params: any[] = []) => {
  try {
    const db = await dbPromise;
    
    // SQLite requires replacing ? with standard parameter binding if it was ?
    // But mysql2 also uses ?, so it should be compatible.
    
    if (sql.trim().toUpperCase().startsWith('SELECT')) {
      return await db.all(sql, params);
    } else {
      const result = await db.run(sql, params);
      // For mutations, return something compatible with MySQL result objects
      return {
        affectedRows: result.changes,
        insertId: result.lastID
      };
    }
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
};
