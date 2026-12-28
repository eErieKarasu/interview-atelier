import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, chmodSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { AppError, validate } from '../shared/errors.js';

export const settingsSchema = z.object({
  baseURL: z.string().trim().min(1, '请填写 Base URL').max(2048, 'Base URL 过长').refine(value => {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash;
    } catch { return false; }
  }, 'Base URL 必须是有效的 HTTP(S) 地址，不能包含账户、查询参数或片段'),
  model: z.string().trim().min(1, '请填写模型名称').max(200, '模型名称过长'),
  apiKey: z.string().trim().max(4096, 'API Key 过长').optional(),
  clearApiKey: z.boolean().optional(),
});

function readSecret(dataDir) {
  const file = path.join(dataDir, '.secret');
  let key;
  try { key = readFileSync(file); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    key = randomBytes(32);
    try { writeFileSync(file, key, { flag: 'wx', mode: 0o600 }); }
    catch (writeError) {
      if (writeError.code !== 'EEXIST') throw writeError;
      key = readFileSync(file);
    }
  }
  if (key.length !== 32) throw new Error('数据目录中的 .secret 损坏，请从备份恢复');
  chmodSync(file, 0o600);
  return key;
}

export function createSettingsService(db, dataDir) {
  const secret = readSecret(dataDir);
  const encrypt = value => {
    if (!value) return '';
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', secret, iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), encrypted].map(p => p.toString('base64')).join('.');
  };
  const decrypt = value => {
    if (!value) return '';
    try {
      const [iv, tag, encrypted] = value.split('.').map(p => Buffer.from(p, 'base64'));
      const decipher = createDecipheriv('aes-256-gcm', secret, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    } catch {
      throw new AppError('KEY_UNAVAILABLE', '已保存的 API Key 无法解密，请在模型设置中重新填写', 400);
    }
  };
  const internal = () => {
    const row = db.prepare('SELECT * FROM settings WHERE id=1').get();
    return { baseURL: row.base_url, model: row.model, apiKey: decrypt(row.api_key) };
  };
  const sanitized = () => {
    const row = db.prepare('SELECT * FROM settings WHERE id=1').get();
    return { baseURL: row.base_url, model: row.model, hasApiKey: !!row.api_key, apiKeyHint: row.api_key ? '••••••••（已保存）' : '' };
  };
  return {
    get: sanitized,
    internal,
    save(input) {
      const data = validate(settingsSchema, input);
      const previous = db.prepare('SELECT api_key FROM settings WHERE id=1').get();
      const key = data.clearApiKey ? '' : data.apiKey ? encrypt(data.apiKey) : previous.api_key;
      db.prepare('UPDATE settings SET base_url=?,model=?,api_key=? WHERE id=1')
        .run(data.baseURL.replace(/\/+$/, ''), data.model, key);
      return sanitized();
    },
    resolve(input) {
      if (!input) return internal();
      const data = validate(settingsSchema, input);
      return { baseURL: data.baseURL.replace(/\/+$/, ''), model: data.model,
        apiKey: data.clearApiKey ? '' : (data.apiKey || internal().apiKey) };
    },
  };
}
