import path from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  HOST: z.string().min(1).default('127.0.0.1'),
  DATA_DIR: z.string().min(1).default('./data'),
  STATIC_DIR: z.string().min(1).default('./dist'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(100).max(300000).default(60000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export function loadConfig(env = process.env) {
  const result = envSchema.safeParse(env);
  if (!result.success) throw new Error(`启动配置错误：${result.error.issues.map(i => i.path.join('.')).join(', ')}`);
  const value = result.data;
  return {
    port: value.PORT,
    host: value.HOST,
    dataDir: path.resolve(value.DATA_DIR),
    staticDir: path.resolve(value.STATIC_DIR),
    aiTimeoutMs: value.AI_TIMEOUT_MS,
    production: value.NODE_ENV === 'production',
  };
}
