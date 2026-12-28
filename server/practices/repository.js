import { randomUUID } from 'node:crypto';
import { notFound } from '../shared/errors.js';

function map(row) {
  return {
    id: row.id, questionId: row.question_id, questionTitle: row.question_title,
    categoryName: row.category_name, answer: row.answer, score: row.score,
    summary: row.summary, strengths: JSON.parse(row.strengths), improvements: JSON.parse(row.improvements),
    dimensions: JSON.parse(row.dimensions), createdAt: row.created_at,
  };
}

export function createPracticeRepository(db) {
  const get = id => {
    const row = db.prepare('SELECT * FROM practices WHERE id=?').get(id);
    if (!row) throw notFound('练习记录');
    return map(row);
  };
  return {
    get,
    list: () => db.prepare('SELECT * FROM practices ORDER BY created_at DESC,rowid DESC').all().map(map),
    create(question, answer, result) {
      const id = randomUUID();
      db.prepare(`INSERT INTO practices(id,question_id,question_title,category_name,answer,score,
        summary,strengths,improvements,dimensions,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)`)
        .run(id, question.id, question.title, question.categoryName, answer, result.score, result.summary,
          JSON.stringify(result.strengths), JSON.stringify(result.improvements), JSON.stringify(result.dimensions), new Date().toISOString());
      return get(id);
    },
    stats() {
      return {
        questions: db.prepare('SELECT COUNT(*) AS count FROM questions').get().count,
        categories: db.prepare('SELECT COUNT(*) AS count FROM categories').get().count,
        practices: db.prepare('SELECT COUNT(*) AS count FROM practices').get().count,
        averageScore: db.prepare('SELECT ROUND(AVG(score),1) AS average FROM practices').get().average,
      };
    },
  };
}
