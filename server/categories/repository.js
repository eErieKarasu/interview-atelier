import { randomUUID } from 'node:crypto';
import { AppError, notFound } from '../shared/errors.js';

export function createCategoryRepository(db) {
  const listQuery = `SELECT c.id, c.name, COUNT(q.id) AS count FROM categories c
    LEFT JOIN questions q ON q.category_id = c.id GROUP BY c.id ORDER BY c.created_at, c.id`;
  const get = id => {
    const row = db.prepare(`SELECT c.id, c.name, COUNT(q.id) AS count FROM categories c
      LEFT JOIN questions q ON q.category_id=c.id WHERE c.id=? GROUP BY c.id`).get(id);
    if (!row) throw notFound('分类');
    return row;
  };
  const checkUnique = (name, id = '') => {
    if (db.prepare('SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND id != ?').get(name, id)) {
      throw new AppError('CATEGORY_EXISTS', '已存在同名分类', 409);
    }
  };
  return {
    list: () => db.prepare(listQuery).all(),
    get,
    create(name) {
      checkUnique(name);
      const id = randomUUID();
      db.prepare('INSERT INTO categories(id,name,created_at) VALUES(?,?,?)').run(id, name, new Date().toISOString());
      return get(id);
    },
    update(id, name) {
      get(id);
      checkUnique(name, id);
      db.prepare('UPDATE categories SET name=? WHERE id=?').run(name, id);
      return get(id);
    },
    remove(id) {
      get(id);
      db.prepare('DELETE FROM categories WHERE id=?').run(id);
    },
  };
}
