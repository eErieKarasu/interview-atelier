import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import path from 'node:path';

export function openDatabase(dataDir) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const file = path.join(dataDir, 'interview.sqlite');
  const db = new DatabaseSync(file);
  chmodSync(file, 0o600);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  const { user_version: version } = db.prepare('PRAGMA user_version').get();
  if (version === 0) {
    db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE categories (
        id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE,
        created_at TEXT NOT NULL
      );
      CREATE TABLE questions (
        id TEXT PRIMARY KEY, title TEXT NOT NULL,
        category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
        answer TEXT NOT NULL DEFAULT '', difficulty TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE practices (
        id TEXT PRIMARY KEY, question_id TEXT NOT NULL,
        question_title TEXT NOT NULL, category_name TEXT NOT NULL,
        answer TEXT NOT NULL, score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
        summary TEXT NOT NULL, strengths TEXT NOT NULL, improvements TEXT NOT NULL,
        dimensions TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE INDEX practices_question ON practices(question_id, created_at DESC);
      CREATE INDEX questions_category ON questions(category_id);
      CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK(id = 1), base_url TEXT NOT NULL,
        model TEXT NOT NULL, api_key TEXT NOT NULL DEFAULT '');
      INSERT INTO settings(id, base_url, model) VALUES(1, 'https://api.openai.com/v1', 'gpt-4.1-mini');
      CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      PRAGMA user_version = 1;
      COMMIT;`);
  } else if (version !== 1) {
    db.close();
    throw new Error('数据库版本高于当前应用，请使用匹配的应用版本');
  }
  return db;
}

export function transaction(db, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
