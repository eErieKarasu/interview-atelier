import { randomUUID } from 'node:crypto';
import { AppError, notFound } from '../shared/errors.js';

const query = `SELECT q.id, q.title, q.category_id AS categoryId,
  COALESCE(c.name, '未分类') AS categoryName, q.answer, q.difficulty,
  q.created_at AS createdAt, q.updated_at AS updatedAt,
  (SELECT COUNT(*) FROM practices p WHERE p.question_id=q.id) AS practiceCount,
  (SELECT p.score FROM practices p WHERE p.question_id=q.id ORDER BY p.created_at DESC,p.rowid DESC LIMIT 1) AS lastScore
  FROM questions q LEFT JOIN categories c ON c.id=q.category_id`;

export function createQuestionRepository(db, categories) {
  const get = id => {
    const row = db.prepare(`${query} WHERE q.id=?`).get(id);
    if (!row) throw notFound('题目');
    return row;
  };
  const categoryExists = id => { if (id) categories.get(id); };
  return {
    get,
    list({ categoryId, search } = {}) {
      const conditions = [];
      const params = [];
      if (categoryId) {
        conditions.push(categoryId === 'uncategorized' ? 'q.category_id IS NULL' : 'q.category_id=?');
        if (categoryId !== 'uncategorized') params.push(categoryId);
      }
      if (search) {
        conditions.push("(q.title LIKE ? ESCAPE '\\' OR q.answer LIKE ? ESCAPE '\\')");
        const term = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
        params.push(term, term);
      }
      return db.prepare(`${query}${conditions.length ? ` WHERE ${conditions.join(' AND ')}` : ''}
        ORDER BY q.updated_at DESC,q.rowid DESC`).all(...params);
    },
    create(data) {
      categoryExists(data.categoryId);
      const id = randomUUID();
      const date = new Date().toISOString();
      db.prepare('INSERT INTO questions(id,title,category_id,answer,difficulty,created_at,updated_at) VALUES(?,?,?,?,?,?,?)')
        .run(id, data.title, data.categoryId, data.answer, data.difficulty, date, date);
      return get(id);
    },
    update(id, data) {
      get(id);
      categoryExists(data.categoryId);
      db.prepare('UPDATE questions SET title=?,category_id=?,answer=?,difficulty=?,updated_at=? WHERE id=?')
        .run(data.title, data.categoryId, data.answer, data.difficulty, new Date().toISOString(), id);
      return get(id);
    },
    remove(id) {
      get(id);
      db.prepare('DELETE FROM questions WHERE id=?').run(id);
    },
    random(categoryId, excludeId) {
      const filter = categoryId ? (categoryId === 'uncategorized' ? ' WHERE q.category_id IS NULL' : ' WHERE q.category_id=?') : '';
      const params = categoryId && categoryId !== 'uncategorized' ? [categoryId] : [];
      const rows = db.prepare(`${query}${filter}`).all(...params);
      if (!rows.length) throw new AppError('EMPTY_QUESTION_BANK', '当前范围还没有题目，请先添加题目或切换分类', 404);
      const candidates = rows.length > 1 ? rows.filter(q => q.id !== excludeId) : rows;
      return candidates[Math.floor(Math.random() * candidates.length)];
    },
  };
}
