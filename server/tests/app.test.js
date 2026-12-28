import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../app.js';
import { loadConfig } from '../shared/config.js';

async function listen(app) {
  const server = http.createServer(app);
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

async function stop(server) {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}

async function fixture(t, options = {}) {
  const dataDir = options.dataDir || mkdtempSync(path.join(tmpdir(), 'interview-tests-'));
  const application = createApp({ dataDir, logging: false, ...options });
  let server;
  let closed = false;
  const close = async () => { if (closed) return; closed = true; await stop(server); application.close(); };
  t.after(async () => { await close(); if (!options.dataDir) rmSync(dataDir, { recursive: true, force: true }); });
  const listener = await listen(application.app);
  server = listener.server;
  const { url } = listener;
  return {
    ...application, dataDir, url, close,
    async request(route, method = 'GET', body, headers = {}) {
      const response = await fetch(`${url}${route}`, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
    },
  };
}

const sampleQuestion = categoryId => ({ title: '什么是闭包？', categoryId, answer: '', difficulty: '基础' });
const grade = {
  score: 82, summary: '回答基本准确，例子仍可补充。', strengths: ['理解核心概念'], improvements: ['补充业务例子'],
  dimensions: ['内容准确性', '逻辑结构', '表达清晰度', '完整程度'].map(name => ({ name, score: 82, feedback: '概念清楚，可增加例子。' })),
};

test('empty application exposes health, input validation, and explicit idempotent demo', async t => {
  const f = await fixture(t);
  assert.deepEqual((await f.request('/health')).body, { status: 'ok' });
  assert.deepEqual((await f.request('/ready')).body, { status: 'ok' });
  assert.deepEqual((await f.request('/api/questions')).body, []);
  assert.equal((await f.request('/api/questions/random')).status, 404);
  assert.equal((await f.request('/api/questions', 'POST', { title: '  ' })).status, 422);
  assert.equal((await f.request('/api/questions?categoryId=bad')).status, 422);
  assert.equal((await f.request('/api/demo', 'POST')).body.added, 8);
  assert.equal((await f.request('/api/demo', 'POST')).body.added, 0);
  const stats = (await f.request('/api/stats')).body;
  assert.deepEqual(stats, { questions: 8, categories: 4, practices: 0, averageScore: null });
});

test('question and category CRUD preserve uncategorized questions and reject invalid references', async t => {
  const f = await fixture(t);
  const c = await f.request('/api/categories', 'POST', { name: 'JavaScript' });
  assert.equal(c.status, 201);
  assert.equal((await f.request('/api/categories', 'POST', { name: 'javascript' })).status, 409);
  assert.equal((await f.request('/api/categories', 'POST', { name: 'x'.repeat(41) })).status, 422);
  const q = (await f.request('/api/questions', 'POST', sampleQuestion(c.body.id))).body;
  assert.equal(q.categoryName, 'JavaScript');
  assert.equal(q.practiceCount, 0);
  assert.equal(q.lastScore, null);
  assert.equal((await f.request(`/api/categories/${c.body.id}`, 'PUT', { name: 'Web' })).body.count, 1);
  assert.equal((await f.request(`/api/questions/${q.id}`)).body.categoryName, 'Web');
  assert.equal((await f.request(`/api/questions/${q.id}`, 'PUT', { ...sampleQuestion(c.body.id), answer: '函数与词法环境的组合', difficulty: '进阶' })).body.answer, '函数与词法环境的组合');
  assert.equal((await f.request(`/api/questions?categoryId=${c.body.id}&search=闭包`)).body.length, 1);
  assert.equal((await f.request('/api/questions?search=%25')).body.length, 0);
  assert.equal((await f.request(`/api/categories/${c.body.id}`, 'DELETE')).status, 204);
  assert.equal((await f.request(`/api/questions/${q.id}`)).body.categoryId, null);
  assert.equal((await f.request('/api/questions?categoryId=uncategorized')).body.length, 1);
  assert.equal((await f.request('/api/questions', 'POST', sampleQuestion(c.body.id))).status, 404);
  assert.equal((await f.request(`/api/questions/${q.id}`, 'DELETE')).status, 204);
  assert.equal((await f.request(`/api/questions/${q.id}`)).status, 404);
});

test('random draw honors category and excludes last question when another is available', async t => {
  const f = await fixture(t);
  const c1 = (await f.request('/api/categories', 'POST', { name: '分类一' })).body;
  const c2 = (await f.request('/api/categories', 'POST', { name: '分类二' })).body;
  const q1 = (await f.request('/api/questions', 'POST', sampleQuestion(c1.id))).body;
  const q2 = (await f.request('/api/questions', 'POST', sampleQuestion(c1.id))).body;
  const q3 = (await f.request('/api/questions', 'POST', sampleQuestion(c2.id))).body;
  for (let i = 0; i < 8; i++) {
    assert.equal((await f.request(`/api/questions/random?categoryId=${c1.id}&excludeId=${q1.id}`)).body.id, q2.id);
  }
  assert.equal((await f.request(`/api/questions/random?categoryId=${c2.id}&excludeId=${q3.id}`)).body.id, q3.id);
});

test('settings encrypt API keys, preserve an omitted key, clear explicitly, and survive restart', async t => {
  const dataDir = mkdtempSync(path.join(tmpdir(), 'interview-persistence-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const f = await fixture(t, { dataDir });
  const key = 'sk-private-test-value-never-returned';
  const input = { baseURL: 'https://example.com/prefix/v1/', model: 'custom-model', apiKey: key };
  const saved = await f.request('/api/settings', 'PUT', input);
  assert.equal(saved.body.hasApiKey, true);
  assert.equal(saved.body.baseURL, 'https://example.com/prefix/v1');
  assert.ok(!JSON.stringify(saved.body).includes(key));
  const encrypted = f.db.prepare('SELECT api_key FROM settings WHERE id=1').get().api_key;
  assert.ok(encrypted && !encrypted.includes(key));
  assert.equal(statSync(path.join(dataDir, '.secret')).mode & 0o777, 0o600);
  assert.equal(readFileSync(path.join(dataDir, '.secret')).length, 32);
  await f.request('/api/settings', 'PUT', { ...input, apiKey: '' });
  assert.equal(f.db.prepare('SELECT api_key FROM settings WHERE id=1').get().api_key, encrypted);
  const q = (await f.request('/api/questions', 'POST', sampleQuestion(null))).body;
  await f.close();
  const reopened = await fixture(t, { dataDir });
  assert.equal((await reopened.request('/api/settings')).body.hasApiKey, true);
  assert.equal((await reopened.request(`/api/questions/${q.id}`)).body.id, q.id);
  assert.equal((await reopened.request('/api/settings', 'PUT', { ...input, apiKey: '', clearApiKey: true })).body.hasApiKey, false);
});

test('settings reject malformed base URL credentials, queries, hashes, and unsupported protocols', async t => {
  const f = await fixture(t);
  for (const baseURL of ['file:///tmp/key', 'https://user:pass@host/v1', 'https://host/v1?key=secret', 'https://host/v1#part', 'bogus']) {
    assert.equal((await f.request('/api/settings', 'PUT', { baseURL, model: 'test' })).status, 422);
  }
  assert.equal((await f.request('/api/settings', 'PUT', { baseURL: 'http://localhost:11434/v1', model: 'local' })).status, 200);
});

test('missing model configuration is actionable and never saves an attempted grade', async t => {
  const f = await fixture(t);
  const q = (await f.request('/api/questions', 'POST', sampleQuestion(null))).body;
  const response = await f.request(`/api/questions/${q.id}/grade`, 'POST', { answer: '我的回答' });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'AI_NOT_CONFIGURED');
  assert.equal((await f.request('/api/practices')).body.length, 0);
  assert.equal((await f.request(`/api/questions/${q.id}/grade`, 'POST', { answer: ' ' })).status, 422);
});

async function modelServer(t) {
  const state = { requests: [], response: JSON.stringify(grade), status: 200, finishReason: 'stop', delay: 0 };
  const { server, url } = await listen(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    state.requests.push({ path: req.url, authorization: req.headers.authorization, body: JSON.parse(body) });
    const send = () => {
      if (res.destroyed) return;
      res.writeHead(state.status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(state.status === 200
        ? { choices: [{ message: { content: state.response }, finish_reason: state.finishReason }] }
        : { error: { message: 'Secret sk-provider-secret must never be exposed' } }));
    };
    if (state.delay) setTimeout(send, state.delay); else send();
  });
  t.after(() => stop(server));
  return { state, url };
}

test('real HTTP model adapter tests unsaved configuration, recommends without overwrite, and persists validated grades', async t => {
  const model = await modelServer(t);
  const f = await fixture(t);
  const config = { baseURL: `${model.url}/custom/v1`, model: 'test-model', apiKey: 'sk-test' };
  const testResult = await f.request('/api/settings/test', 'POST', config);
  assert.equal(testResult.status, 200);
  assert.equal(testResult.body.ok, true);
  assert.equal((await f.request('/api/settings')).body.hasApiKey, false);
  assert.equal(model.state.requests[0].path, '/custom/v1/chat/completions');
  assert.equal(model.state.requests[0].authorization, 'Bearer sk-test');
  assert.equal(model.state.requests[0].body.model, 'test-model');
  await f.request('/api/settings', 'PUT', config);
  const q = (await f.request('/api/questions', 'POST', { ...sampleQuestion(null), answer: '原参考答案' })).body;
  model.state.response = '## 推荐回答\n闭包是函数和其词法环境的组合。';
  const recommended = await f.request(`/api/questions/${q.id}/recommend`, 'POST');
  assert.equal(recommended.body.answer, model.state.response);
  assert.equal((await f.request(`/api/questions/${q.id}`)).body.answer, '原参考答案');
  model.state.response = `\`\`\`json\n${JSON.stringify(grade)}\n\`\`\``;
  const scored = await f.request(`/api/questions/${q.id}/grade`, 'POST', { answer: '函数访问外部作用域中的变量。' });
  assert.equal(scored.status, 201);
  assert.equal(scored.body.score, 82);
  assert.equal(scored.body.questionTitle, q.title);
  assert.deepEqual(scored.body.dimensions, grade.dimensions);
  assert.equal((await f.request('/api/stats')).body.averageScore, 82);
  assert.equal((await f.request(`/api/questions/${q.id}`)).body.practiceCount, 1);
  assert.equal((await f.request(`/api/questions/${q.id}`)).body.lastScore, 82);
  await f.request(`/api/questions/${q.id}`, 'DELETE');
  assert.equal((await f.request(`/api/practices/${scored.body.id}`)).body.questionTitle, q.title);
});

test('invalid, duplicated, truncated, and out-of-range model grades are rejected without history writes', async t => {
  const model = await modelServer(t);
  const f = await fixture(t);
  await f.request('/api/settings', 'PUT', { baseURL: model.url, model: 'mock', apiKey: 'test' });
  const q = (await f.request('/api/questions', 'POST', sampleQuestion(null))).body;
  const badResults = ['not json', JSON.stringify({ ...grade, score: 101 }), JSON.stringify({ ...grade, dimensions: [grade.dimensions[0], grade.dimensions[0], grade.dimensions[0], grade.dimensions[0]] })];
  for (const value of badResults) {
    model.state.response = value;
    const result = await f.request(`/api/questions/${q.id}/grade`, 'POST', { answer: '测试' });
    assert.equal(result.status, 502);
  }
  model.state.response = JSON.stringify(grade);
  model.state.finishReason = 'length';
  assert.equal((await f.request(`/api/questions/${q.id}/grade`, 'POST', { answer: '测试' })).status, 502);
  assert.deepEqual((await f.request('/api/practices')).body, []);
});

test('upstream errors redact provider details, support full completion URL, and do not retry paid requests', async t => {
  const model = await modelServer(t);
  const f = await fixture(t);
  model.state.status = 401;
  const result = await f.request('/api/settings/test', 'POST', { baseURL: `${model.url}/v1/chat/completions`, model: 'mock', apiKey: 'test' });
  assert.equal(result.status, 502);
  assert.equal(result.body.error.code, 'AI_UPSTREAM_ERROR');
  assert.ok(!JSON.stringify(result.body).includes('sk-provider-secret'));
  assert.equal(model.state.requests.length, 1);
  assert.equal(model.state.requests[0].path, '/v1/chat/completions');
});

test('upstream timeout returns a clear error and leaves no practice record', async t => {
  const model = await modelServer(t);
  const f = await fixture(t, { aiTimeoutMs: 100 });
  model.state.delay = 180;
  const result = await f.request('/api/settings/test', 'POST', { baseURL: model.url, model: 'mock', apiKey: 'test' });
  assert.equal(result.status, 504);
  assert.equal(result.body.error.code, 'AI_TIMEOUT');
  assert.equal((await f.request('/api/practices')).body.length, 0);
});

test('deleted question during model processing does not create a stale practice', async t => {
  const model = await modelServer(t);
  const f = await fixture(t);
  await f.request('/api/settings', 'PUT', { baseURL: model.url, model: 'mock', apiKey: 'test' });
  const q = (await f.request('/api/questions', 'POST', sampleQuestion(null))).body;
  model.state.delay = 120;
  const pending = f.request(`/api/questions/${q.id}/grade`, 'POST', { answer: '我的回答' });
  await new Promise(resolve => setTimeout(resolve, 35));
  await f.request(`/api/questions/${q.id}`, 'DELETE');
  assert.equal((await pending).status, 404);
  assert.equal((await f.request('/api/practices')).body.length, 0);
});

test('origin protection blocks cross-site mutations and security headers do not expose credentials', async t => {
  const f = await fixture(t, { production: true });
  assert.equal((await f.request('/api/demo', 'POST', {}, { Origin: 'https://attacker.example' })).status, 403);
  assert.equal((await f.request('/api/demo', 'POST', {}, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await f.request('/api/demo', 'POST', {}, { Origin: f.url })).status, 200);
  const response = await f.request('/api/settings');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.ok(response.headers.get('content-security-policy').includes("connect-src 'self'"));
  const missing = await f.request('/api/missing');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.code, 'NOT_FOUND');
});

test('development allows only the explicit local Vite origins and rejects malformed JSON', async t => {
  const f = await fixture(t);
  assert.equal((await f.request('/api/categories', 'POST', { name: '开发' }, { Origin: 'http://localhost:5173' })).status, 201);
  assert.equal((await f.request('/api/demo', 'POST', {}, { Origin: 'http://localhost:9999' })).status, 403);
  const response = await fetch(`${f.url}/api/questions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{ broken' });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'INVALID_JSON');
});

test('configuration validates numbers and rejects unsupported environment modes at startup', () => {
  assert.equal(loadConfig({ PORT: '3210', AI_TIMEOUT_MS: '1000' }).port, 3210);
  assert.throws(() => loadConfig({ PORT: '-1' }), /配置错误/);
  assert.throws(() => loadConfig({ AI_TIMEOUT_MS: 'NaN' }), /配置错误/);
  assert.throws(() => loadConfig({ NODE_ENV: 'other' }), /配置错误/);
});
