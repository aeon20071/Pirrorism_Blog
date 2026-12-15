/**
 * 最小 .env 读取器。
 *
 * Astro 自己会读 .env（Vite 的 loadEnv），但后台是独立进程，不经过 Astro，
 * 所以这里自己读一遍。Node 22 的 process.loadEnvFile 够用，缺了再手动兜底。
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
export const ENV_PATH = join(ROOT, '.env');

export function loadEnv() {
  if (!existsSync(ENV_PATH)) return;
  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(ENV_PATH);
      return;
    } catch {
      /* 落到下面的手写解析 */
    }
  }
  for (const line of readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || line.trimStart().startsWith('#')) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (!(m[1] in process.env)) process.env[m[1]] = value;
  }
}

/** 把一行写进 .env（用于首次启动自动生成后台密码）。 */
export function appendEnv(key, value, comment) {
  const block = `${comment ? `\n# ${comment}\n` : ''}${key}=${value}\n`;
  const current = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, 'utf8') : '';
  const sep = current && !current.endsWith('\n') ? '\n' : '';
  return import('node:fs/promises').then(({ appendFile }) =>
    appendFile(ENV_PATH, `${sep}${block}`, 'utf8'),
  );
}

export const paths = {
  root: ROOT,
  content: join(ROOT, 'src', 'content', 'blog'),
  media: join(ROOT, 'public', 'media'),
  ui: join(ROOT, 'admin', 'ui'),
  tokens: join(ROOT, 'src', 'styles', 'fluent-tokens.css'),
  state: join(ROOT, 'admin', '.state.json'),
};
