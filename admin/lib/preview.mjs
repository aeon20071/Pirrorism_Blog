/**
 * 草稿预览链接。
 *
 * 场景：文章还没发，但想让别人先看排版。前台是静态站，草稿不会进构建，
 * 所以由后台自己发一个带令牌的临时地址：`/preview/<token>`。
 *
 * 几条规则：
 * - 令牌是 capability：谁拿到谁就能看，所以默认 72 小时过期、可随时吊销；
 * - HTML 由编辑器那边渲染好再交过来（前后台用同一套 Markdown 渲染），
 *   这里只负责存文件和记过期时间，不引入第二套渲染器；
 * - 只存在 data/ 下（不入库），后台重启不掉，换机器就没了 —— 这是临时物，本该如此。
 */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths } from './env.mjs';

const DIR = join(paths.root, 'data', 'previews');
const INDEX = join(paths.root, 'data', 'previews.json');
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_HOURS = 24 * 30;

const emptyIndex = () => ({ version: 1, items: {} });

function readIndex() {
  try {
    const parsed = JSON.parse(readFileSync(INDEX, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || !parsed.items) return emptyIndex();
    return { version: 1, items: parsed.items };
  } catch {
    return emptyIndex();
  }
}

async function writeIndex(index) {
  mkdirSync(DIR, { recursive: true });
  const tmp = `${INDEX}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(index, null, 2)}\n`, 'utf8');
  await rename(tmp, INDEX);
}

function fileOf(token) {
  return join(DIR, `${token}.html`);
}

export function listPreviews() {
  const index = readIndex();
  const now = Date.now();
  return Object.entries(index.items)
    .map(([token, meta]) => ({ token, ...meta, expired: new Date(meta.expiresAt).getTime() <= now }))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function createPreview({ slug, title, html, hours = 72 }) {
  if (!html || typeof html !== 'string') throw new Error('没有收到预览内容');
  if (Buffer.byteLength(html, 'utf8') > MAX_BYTES) throw new Error('预览内容太大（超过 3MB）');

  const span = Math.min(MAX_HOURS, Math.max(1, Number(hours) || 72));
  const token = randomBytes(9).toString('base64url');
  mkdirSync(DIR, { recursive: true });
  await writeFile(fileOf(token), html, 'utf8');

  const now = new Date();
  const index = readIndex();
  index.items[token] = {
    slug: String(slug || ''),
    title: String(title || ''),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + span * 3600 * 1000).toISOString(),
    hours: span,
    size: Buffer.byteLength(html, 'utf8'),
  };
  await writeIndex(index);

  return { token, expiresAt: index.items[token].expiresAt, hours: span };
}

export async function readPreview(token) {
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(String(token || ''))) throw Object.assign(new Error('链接不对'), { status: 404 });
  const index = readIndex();
  const meta = index.items[token];
  if (!meta) throw Object.assign(new Error('这个预览链接不存在，或者已经被删掉了'), { status: 404 });
  if (new Date(meta.expiresAt).getTime() <= Date.now()) {
    throw Object.assign(new Error('这个预览链接过期了，回后台重新生成一个'), { status: 410 });
  }
  if (!existsSync(fileOf(token))) throw Object.assign(new Error('预览文件丢了，重新生成一个'), { status: 410 });
  return { meta, html: readFileSync(fileOf(token), 'utf8') };
}

export async function revokePreview(token) {
  const index = readIndex();
  if (!index.items[token]) throw new Error('没有这个预览链接');
  delete index.items[token];
  await writeIndex(index);
  try {
    await unlink(fileOf(token));
  } catch {
    /* 文件已经不在就算了 */
  }
  return { token };
}

/** 顺手清掉过期的：每次生成新链接时跑一遍，免得 data/previews 越攒越多 */
export async function prunePreviews() {
  const index = readIndex();
  const now = Date.now();
  const removed = [];
  for (const [token, meta] of Object.entries(index.items)) {
    if (new Date(meta.expiresAt).getTime() > now) continue;
    delete index.items[token];
    removed.push(token);
    try {
      await unlink(fileOf(token));
    } catch {
      /* ignore */
    }
  }
  if (removed.length) await writeIndex(index);
  return removed;
}
