import express from 'express';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { loadConfig } from './shared/config.js';
import { AppError, notFound, validate } from './shared/errors.js';
import { openDatabase } from './shared/database.js';
import { createCategoryRepository } from './categories/repository.js';
import { createQuestionRepository } from './questions/repository.js';
import { seedDemo } from './questions/demo.js';
import { createPracticeRepository } from './practices/repository.js';
import { createSettingsService } from './settings/service.js';
import { createAIService } from './ai/service.js';

const categorySchema = z.object({ name: z.string().trim().min(1, '请输入分类名称').max(40, '分类名称最多40个字') });
const questionSchema = z.object({
  title: z.string().trim().min(1, '请输入题目').max(3000, '题目最多3000个字'),
  categoryId: z.string().uuid('请选择有效的分类').nullable().default(null),
  answer: z.string().max(30000, '参考答案最多30000个字').default(''),
  difficulty: z.enum(['基础', '进阶', '挑战'], { message: '请选择有效的难度' }).default('基础'),
});
const querySchema = z.object({
  categoryId: z.union([z.string().uuid(), z.literal('uncategorized')]).optional(),
  search: z.string().max(1000).optional(),
  excludeId: z.string().uuid().optional(),
});
const answerSchema = z.object({ answer: z.string().trim().min(1, '请先输入你的回答').max(30000, '回答最多30000个字') });

function disconnectSignal(req, res) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const close = () => { if (!res.writableEnded) controller.abort(); };
  req.once('aborted', abort);
  res.once('close', close);
  return { signal: controller.signal, dispose() { req.off('aborted', abort); res.off('close', close); } };
}

export function createApp(options = {}) {
  const config = { ...loadConfig(), ...options };
  const db = openDatabase(config.dataDir);
  let settings;
  try { settings = createSettingsService(db, config.dataDir); }
  catch (error) { db.close(); throw error; }
  const categories = createCategoryRepository(db);
  const questions = createQuestionRepository(db, categories);
  const practices = createPracticeRepository(db);
  const ai = createAIService(settings, { timeoutMs: config.aiTimeoutMs, fetchImpl: options.fetchImpl });
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    const requestId = randomUUID();
    const started = Date.now();
    res.set({
      'X-Request-Id': requestId,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    });
    if (req.path.startsWith('/api')) res.set('Cache-Control', 'no-store');
    if (options.logging !== false) res.once('finish', () => {
      console.log(JSON.stringify({ level: 'info', requestId, method: req.method, path: req.path, status: res.statusCode, durationMs: Date.now() - started }));
    });
    next();
  });

  app.use('/api', (req, _res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin');
      let sameOrigin = !origin;
      if (origin) {
        try {
          const url = new URL(origin);
          sameOrigin = ['http:', 'https:'].includes(url.protocol) && url.host === req.get('host');
          if (!config.production && ['http://127.0.0.1:5173', 'http://localhost:5173'].includes(url.origin)) sameOrigin = true;
        } catch { sameOrigin = false; }
      }
      if (!sameOrigin || req.get('sec-fetch-site') === 'cross-site') {
        return next(new AppError('ORIGIN_NOT_ALLOWED', '请求来源不被允许，请从应用页面重试', 403));
      }
    }
    next();
  });
  app.use(express.json({ limit: '256kb' }));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/ready', (_req, res) => { db.prepare('SELECT 1').get(); res.json({ status: 'ok' }); });
  app.get('/api/categories', (_req, res) => res.json(categories.list()));
  app.post('/api/categories', (req, res) => res.status(201).json(categories.create(validate(categorySchema, req.body).name)));
  app.put('/api/categories/:id', (req, res) => res.json(categories.update(req.params.id, validate(categorySchema, req.body).name)));
  app.delete('/api/categories/:id', (req, res) => { categories.remove(req.params.id); res.sendStatus(204); });

  app.get('/api/questions', (req, res) => res.json(questions.list(validate(querySchema, req.query))));
  app.get('/api/questions/random', (req, res) => {
    const query = validate(querySchema, req.query);
    res.json(questions.random(query.categoryId, query.excludeId));
  });
  app.get('/api/questions/:id', (req, res) => res.json(questions.get(req.params.id)));
  app.post('/api/questions', (req, res) => res.status(201).json(questions.create(validate(questionSchema, req.body))));
  app.put('/api/questions/:id', (req, res) => res.json(questions.update(req.params.id, validate(questionSchema, req.body))));
  app.delete('/api/questions/:id', (req, res) => { questions.remove(req.params.id); res.sendStatus(204); });
  app.get('/api/stats', (_req, res) => res.json(practices.stats()));
  app.post('/api/demo', (_req, res) => res.json(seedDemo(db, categories, questions)));
  app.get('/api/settings', (_req, res) => res.json(settings.get()));
  app.put('/api/settings', (req, res) => res.json(settings.save(req.body)));
  app.post('/api/settings/test', async (req, res) => {
    const request = disconnectSignal(req, res);
    try { res.json(await ai.test(req.body, request.signal)); }
    finally { request.dispose(); }
  });
  app.post('/api/questions/:id/recommend', async (req, res) => {
    const question = questions.get(req.params.id);
    const request = disconnectSignal(req, res);
    try { res.json(await ai.recommend(question, request.signal)); }
    finally { request.dispose(); }
  });
  app.post('/api/questions/:id/grade', async (req, res) => {
    const { answer } = validate(answerSchema, req.body);
    const question = questions.get(req.params.id);
    const request = disconnectSignal(req, res);
    try {
      const result = await ai.grade(question, answer, request.signal);
      // An edited question is evaluated against the exact original snapshot sent to the model.
      // Deleting a question while a response is pending cancels persistence of a stale attempt.
      questions.get(question.id);
      if (request.signal.aborted) throw new AppError('REQUEST_CANCELLED', '请求已取消', 499);
      res.status(201).json(practices.create(question, answer, result));
    } finally { request.dispose(); }
  });
  app.get('/api/practices', (_req, res) => res.json(practices.list()));
  app.get('/api/practices/:id', (req, res) => res.json(practices.get(req.params.id)));

  app.use('/api', (_req, _res, next) => next(notFound('接口')));
  app.use(express.static(config.staticDir, { index: false, dotfiles: 'deny' }));
  app.get(/.*/, (_req, res) => {
    const index = path.join(config.staticDir, 'index.html');
    if (existsSync(index)) return res.sendFile(index);
    return res.status(503).json({ error: { code: 'FRONTEND_NOT_BUILT', message: '前端尚未构建，请执行 npm run build 或启动 Vite 开发服务器' } });
  });
  app.use((error, req, res, _next) => {
    if (res.headersSent || res.destroyed) return;
    if (error instanceof AppError) return res.status(error.status).json({ error: { code: error.code, message: error.message } });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: '提交内容过大，请缩短后重试' } });
    if (error instanceof SyntaxError && error.status === 400) return res.status(400).json({ error: { code: 'INVALID_JSON', message: '请求内容不是有效的 JSON' } });
    if (options.logging !== false) console.error(JSON.stringify({ level: 'error', requestId: res.getHeader('X-Request-Id'), code: 'INTERNAL_ERROR', method: req.method, path: req.path }));
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: '服务暂时出现问题，请稍后重试' } });
  });
  let closed = false;
  return { app, config, db, close() { if (!closed) { closed = true; db.close(); } } };
}
