/**
 * 文章读写层：直接操作 src/content/blog/*.md。
 *
 * 为什么写文件而不是上数据库：内容本来就在 git 里，前台构建也读这些文件。
 * 后台一旦另存一份数据，就必然出现"后台改了但站点没变"的双份真相。
 *
 * 序列化是手写的（只覆盖 content.config.ts 里那几个字段），原因是：
 * 用通用 YAML 库会把 tags 从 [a, b] 改成块状列表，每编辑一次就产生大片无意义
 * diff。手写能保证格式和现有文章一致，改一个字就是一行 diff。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { writeFile, unlink, rename, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { paths } from './env.mjs';

const FM = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const FILE_RE = /\.(md|mdx)$/i;

/* ------------------------------ 读取 ------------------------------ */

export function parseFrontmatter(text) {
  const m = FM.exec(text);
  if (!m) return { data: {}, body: text };
  let data = {};
  try {
    data = parseYaml(m[1]) || {};
  } catch (err) {
    throw new Error(`frontmatter 不是合法 YAML：${err.message}`);
  }
  return { data, body: text.slice(m[0].length), raw: m[1] };
}

const iso = (value) => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toISOString().slice(0, 10);
};

/** 中英混排的"字数"：中日韩字符按字算，拉丁文按词算。 */
export function countWords(markdown) {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ');
  const cjk = (text.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/g) || []).length;
  const latin = (text.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).length;
  return { cjk, latin, total: cjk + latin };
}

export const readingMinutes = ({ cjk, latin }) =>
  Math.max(1, Math.round(cjk / 350 + latin / 220));

export function listPosts({ includeDraft = true } = {}) {
  if (!existsSync(paths.content)) return [];
  const out = [];
  for (const name of readdirSync(paths.content)) {
    if (!FILE_RE.test(name)) continue;
    const full = join(paths.content, name);
    const slug = name.replace(FILE_RE, '');
    const stat = statSync(full);
    const text = readFileSync(full, "utf8");
    let data = {};
    let body = '';
    let broken = null;
    try {
      ({ data, body } = parseFrontmatter(text));
    } catch (err) {
      broken = err.message;
    }
    if (!includeDraft && data.draft === true) continue;
    const words = countWords(body);
    out.push({
      slug,
      file: name,
      title: String(data.title ?? slug),
      description: String(data.description ?? ''),
      category: String(data.category ?? '未分类'),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      series: data.series ? String(data.series) : '',
      seriesOrder: Number.isFinite(Number(data.seriesOrder)) && data.seriesOrder != null
        ? Number(data.seriesOrder)
        : null,
      cover: data.cover ? String(data.cover) : '',
      coverAlt: data.coverAlt ? String(data.coverAlt) : '',
      pubDate: iso(data.pubDate),
      updatedDate: iso(data.updatedDate),
      draft: data.draft === true,
      scheduled: data.scheduled === true,
      toc: data.toc !== false,
      attachments: Array.isArray(data.attachments) ? data.attachments.length : 0,
      words: words.total,
      readingMinutes: readingMinutes(words),
      modified: stat.mtimeMs,
      broken,
    });
  }
  return out.sort((a, b) => (a.pubDate < b.pubDate ? 1 : a.pubDate > b.pubDate ? -1 : 0));
}

export function readPost(slug) {
  const file = fileFor(slug);
  if (!existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  const { data, body } = parseFrontmatter(text);
  return {
    slug,
    frontmatter: {
      title: String(data.title ?? ''),
      description: String(data.description ?? ''),
      cover: data.cover ? String(data.cover) : '',
      coverAlt: data.coverAlt ? String(data.coverAlt) : '',
      category: String(data.category ?? ''),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      series: data.series ? String(data.series) : '',
      seriesOrder: data.seriesOrder == null ? '' : Number(data.seriesOrder),
      pubDate: iso(data.pubDate),
      updatedDate: iso(data.updatedDate),
      draft: data.draft === true,
      scheduled: data.scheduled === true,
      toc: data.toc !== false,
      attachments: Array.isArray(data.attachments) ? data.attachments : [],
    },
    body: body.replace(/^\r?\n+/, ''),
    modified: statSync(file).mtimeMs,
  };
}

/* ------------------------------ 序列化 ------------------------------ */

const PLAIN_RE = /^[^\s:#'"\\[\]{},&*!|>%@`][^\n:#]*$/;

function quote(value) {
  const s = String(value ?? '');
  if (s === '') return '""';
  if (PLAIN_RE.test(s) && !/^\s|\s$/.test(s) && !/^(true|false|null|~|\d+(\.\d+)?)$/i.test(s)) {
    return s;
  }
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

const flowList = (arr) => `[${arr.map(quote).join(', ')}]`;

export function serialize(fm, body) {
  const lines = ['---'];
  lines.push(`title: ${quote(fm.title)}`);
  lines.push(`description: ${quote(fm.description)}`);
  if (fm.cover) lines.push(`cover: ${quote(fm.cover)}`);
  if (fm.coverAlt) lines.push(`coverAlt: ${quote(fm.coverAlt)}`);
  lines.push(`category: ${quote(fm.category)}`);
  lines.push(`tags: ${flowList(fm.tags || [])}`);
  /* 系列：不填就不写这两行，保持老文章的 diff 干净 */
  if (fm.series) {
    lines.push(`series: ${quote(fm.series)}`);
    if (fm.seriesOrder !== '' && fm.seriesOrder != null) {
      lines.push(`seriesOrder: ${Number(fm.seriesOrder)}`);
    }
  }
  lines.push(`pubDate: ${quote(fm.pubDate || new Date().toISOString().slice(0, 10))}`);
  if (fm.updatedDate) lines.push(`updatedDate: ${quote(fm.updatedDate)}`);
  // 默认值不写：draft 默认 false、toc 默认 true、attachments 默认空。
  // 写了会让每篇老文章第一次保存时凭空多出三行，diff 没法看。
  if (fm.draft === true) lines.push('draft: true');
  /* scheduled 只在勾了「到点自动发布」时出现：留草稿 + 日期到点就自动转正 */
  if (fm.scheduled === true) lines.push('scheduled: true');
  if (fm.toc === false) lines.push('toc: false');
  const atts = Array.isArray(fm.attachments) ? fm.attachments : [];
  if (atts.length) {
    lines.push('attachments:');
    for (const a of atts) {
      lines.push(`  - type: ${quote(a.type || 'file')}`);
      lines.push(`    src: ${quote(a.src || '')}`);
      for (const key of ['title', 'poster', 'size', 'note']) {
        if (a[key]) lines.push(`    ${key}: ${quote(a[key])}`);
      }
    }
  }
  lines.push('---', '');
  const normalized = body.replace(/^\s*\n/, '').replace(/\s+$/, '');
  return `${lines.join('\n')}\n${normalized}\n`;
}

/* ------------------------------ 写入 ------------------------------ */

export const slugify = (input) => {
  const raw = String(input || '').trim();
  const ascii = raw
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
  if (ascii) return ascii.slice(0, 60);
  // 纯中文标题：保留汉字做 slug，比 post-1737... 这种时间戳可读得多。
  const cjk = raw
    .replace(/[^\u4e00-\u9fff\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return cjk.slice(0, 40) || `post-${Date.now().toString(36)}`;
};

export function fileFor(slug) {
  const safe = String(slug).replace(/[^\w\u4e00-\u9fff-]/g, '');
  if (!safe) throw new Error('非法的文章标识');
  for (const ext of ['.md', '.mdx']) {
    const p = join(paths.content, safe + ext);
    if (existsSync(p)) return p;
  }
  return join(paths.content, safe + '.md');
}

export async function savePost(slug, { frontmatter, body }) {
  await mkdir(paths.content, { recursive: true });
  const file = fileFor(slug);
  const existed = existsSync(file);
  const text = serialize(frontmatter, body);
  if (existed) {
    // 原子写：先写临时文件再替换，避免构建正好读到半截文件。
    const tmp = `${file}.tmp`;
    await writeFile(tmp, text, 'utf8');
    await rename(tmp, file);
  } else {
    await writeFile(file, text, 'utf8');
  }
  return { slug, created: !existed, file };
}

export async function deletePost(slug) {
  const file = fileFor(slug);
  if (!existsSync(file)) throw new Error('文章不存在');
  await unlink(file);
  return { slug };
}

/* ------------------------------ 分类法 ------------------------------ */

/** 从 src/config.ts 里读固定分类（正则够用：结构是稳定的字面量数组）。 */
export function categoriesFromConfig() {
  const file = join(paths.root, 'src', 'config.ts');
  if (!existsSync(file)) return [];
  const src = readFileSync(file, "utf8");
  const block = /export const CATEGORIES[^=]*=\s*\[([\s\S]*?)\n\];/.exec(src);
  if (!block) return [];
  const out = [];
  const re = /\{\s*name:\s*'([^']+)',\s*slug:\s*'([^']+)',\s*lead:\s*'([^']*)'[\s\S]*?emptyNote:\s*'([^']*)'/g;
  let m;
  while ((m = re.exec(block[1]))) {
    out.push({ name: m[1], slug: m[2], lead: m[3], emptyNote: m[4] });
  }
  return out;
}

/**
 * 系列标题：前台读 src/data/series.json，后台只借用里面的 title 给下拉框显示中文名。
 * 文件缺了或写坏了都不该让后台打不开，所以一律兜底成空对象。
 */
function readSeriesTitles() {
  try {
    const file = join(paths.root, 'src', 'data', 'series.json');
    return JSON.parse(readFileSync(file, 'utf8')) || {};
  } catch {
    return {};
  }
}

export function taxonomy(posts = listPosts()) {
  const byCategory = new Map();
  const byTag = new Map();
  const bySeries = new Map();
  const seriesTitles = readSeriesTitles();
  for (const p of posts) {
    const c = byCategory.get(p.category) || { name: p.category, count: 0, words: 0, drafts: 0 };
    c.count += 1;
    c.words += p.words;
    if (p.draft) c.drafts += 1;
    byCategory.set(p.category, c);
    for (const tag of p.tags) {
      const t = byTag.get(tag) || { name: tag, count: 0 };
      t.count += 1;
      byTag.set(tag, t);
    }
    if (p.series) {
      const meta = seriesTitles[p.series] || {};
      const s = bySeries.get(p.series) || {
        slug: p.series,
        title: meta.title || p.series,
        count: 0,
      };
      s.count += 1;
      bySeries.set(p.series, s);
    }
  }
  /* series.json 里登记过、但还没有文章的系列也列出来：先在后台选好系列写第一篇 */
  for (const [slug, meta] of Object.entries(seriesTitles)) {
    if (!bySeries.has(slug)) bySeries.set(slug, { slug, title: meta.title || slug, count: 0 });
  }
  return {
    categories: categoriesFromConfig().map((c) => ({
      ...c,
      ...(byCategory.get(c.name) || { count: 0, words: 0, drafts: 0 }),
    })),
    tags: [...byTag.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    series: [...bySeries.values()].sort(
      (a, b) => b.count - a.count || a.title.localeCompare(b.title),
    ),
  };
}
