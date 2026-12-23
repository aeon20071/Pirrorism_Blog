/**
 * 友链数据（构建期读 src/data/links.json）。
 *
 * 和 series.json / site.json 一样入库：这一页是构建期渲染的，
 * 数据放在被 .gitignore 掉的根 data/ 里，换台机器构建出来就是空页。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface LinkItem {
  name: string;
  url: string;
  desc: string;
  avatar: string;
  rss: string;
  since: string;
}

const FILE = join(process.cwd(), 'src', 'data', 'links.json');

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
const safeUrl = (raw: unknown) => {
  const url = text(raw, 300);
  return /^https?:\/\/\S+$/i.test(url) ? url : '';
};

export function links(): LinkItem[] {
  try {
    const parsed = JSON.parse(readFileSync(FILE, 'utf8')) as { items?: unknown[] };
    return (Array.isArray(parsed.items) ? parsed.items : [])
      .map((raw) => {
        const item = raw as Record<string, unknown>;
        const name = text(item.name, 40);
        const url = safeUrl(item.url);
        if (!name || !url) return null;
        return {
          name,
          url,
          desc: text(item.desc, 120),
          avatar: text(item.avatar, 300),
          rss: safeUrl(item.rss),
          since: text(item.since, 20),
        } satisfies LinkItem;
      })
      .filter((item): item is LinkItem => Boolean(item));
  } catch {
    return [];
  }
}
