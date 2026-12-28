// Run inside the web container with node --input-type=module < ios/export-web.mjs.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

const db = new DatabaseSync(join(process.env.DATA_DIR || './data', 'interview.sqlite'), { readOnly: true });
const seconds = date => Date.parse(date) / 1000;
try {
  db.exec('BEGIN');
  const categories = db.prepare('SELECT id, name, created_at FROM categories').all().map(row => ({
    id: row.id, name: row.name, createdAt: seconds(row.created_at), updatedAt: seconds(row.created_at),
  }));
  const questions = db.prepare('SELECT * FROM questions').all().map(row => ({
    id: row.id, title: row.title, categoryId: row.category_id, answer: row.answer, difficulty: row.difficulty,
    createdAt: seconds(row.created_at), updatedAt: seconds(row.updated_at),
  }));
  const practices = db.prepare('SELECT * FROM practices').all().map(row => ({
    id: row.id, questionId: row.question_id, questionTitle: row.question_title,
    categoryName: row.category_name || null, answer: row.answer,
    createdAt: seconds(row.created_at), updatedAt: seconds(row.created_at),
    feedback: {
      score: row.score, summary: row.summary, strengths: JSON.parse(row.strengths),
      improvements: JSON.parse(row.improvements), dimensions: JSON.parse(row.dimensions),
    },
  }));
  db.exec('COMMIT');
  process.stdout.write(JSON.stringify({ version: 1, categories, questions, practices }));
} finally {
  db.close();
}
