/**
 * 友链。
 *
 * 数据在 src/data/links.json（和 site.json / series.json 一样入库 ——
 * 前台 /links/ 是构建期读它的，放 data/ 的话换台机器构建出来就是空页）；
 * 后台「友链」页整份覆盖写（原子写 tmp + rename）。
 *
 * 字段：
 *   name    站点名
 *   url     站点地址（http/https）
 *   desc    一句话，卡片上显示
 *   avatar  头像（public 路径或外链；留空就用名字首字生成色块）
 *   rss     可选，留空则不显示订阅按钮
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths } from './env.mjs';

const DATA_DIR = join(paths.root, 'src', 'data');
const STORE = join(DATA_DIR, 'links.json');

const emptyStore = () => ({ version: 1, items: [] });
let cache = null;

const text = (value, max) => String(value ?? '').trim().slice(0, max);

const safeUrl = (raw) => {
  const url = text(raw, 300);
  return /^https?:\/\/\S+$/i.test(url) ? url : '';
};

const normalize = (raw) => {
  const name = text(raw?.name, 40);
  const url = safeUrl(raw?.url);
  if (!name || !url) return null;
  return {
    name,
    url,
    desc: text(raw?.desc, 120),
    avatar: text(raw?.avatar, 300),
    rss: safeUrl(raw?.rss),
    since: text(raw?.since, 20),
  };
};

export function readLinks() {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(readFileSync(STORE, 'utf8'));
    cache = {
      version: 1,
      items: (Array.isArray(parsed.items) ? parsed.items : []).map(normalize).filter(Boolean),
    };
  } catch {
    if (existsSync(STORE)) {
      try {
        rename(STORE, `${STORE}.broken-${Date.now()}`);
      } catch {
        /* ignore */
      }
    }
    cache = emptyStore();
  }
  return cache;
}

export async function saveLinks(list) {
  const seen = new Set();
  const items = [];
  for (const raw of Array.isArray(list) ? list.slice(0, 80) : []) {
    const item = normalize(raw);
    if (!item || seen.has(item.url)) continue;
    seen.add(item.url);
    items.push(item);
  }
  cache = { version: 1, items };
  mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
  await rename(tmp, STORE);
  return { items: readLinks().items };
}

export const linksPath = () => STORE;
