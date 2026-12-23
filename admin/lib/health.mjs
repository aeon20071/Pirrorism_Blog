/**
 * 内容体检。
 *
 * 一次扫全站，回答一个很具体的问题：「现在这篇发出去，会不会有地方是坏的？」
 * 检查项都是能直接判定的，不做"文笔评分"这种玄学：
 *
 *   dead-link        正文里指向 /posts/… 、/media/… 的地址在磁盘上不存在
 *   dead-cover       封面路径不存在
 *   image-alt        图片没有替代文本（含 Markdown 与 <img> 两种写法）
 *   desc-long        摘要超过 120 字，列表卡片会被截
 *   desc-empty       没有摘要，SEO 与卡片都会空着
 *   title-dup        两篇标题一样（或只差空格/标点）
 *   orphan           没有任何其它文章链到它（孤岛，读者只能从列表点进来）
 *   future-published 日期在未来却已经发布
 *   broken-frontmatter  frontmatter 不是合法 YAML，构建会直接失败
 *
 * 评分只是把这些按严重度加权后的一个数，别当 KPI：先把 error 清掉就行。
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { paths } from './env.mjs';
import { listPosts, readPost } from './content.mjs';

const DESC_LIMIT = 120;

const MD_IMAGE = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const MD_LINK = /(?<!!)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const HTML_IMG = /<img\b[^>]*>/gi;
const HTML_A = /<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi;

const SEVERITY = { error: 0, warn: 1, info: 2 };

/** 去掉锚点、查询串和末尾斜杠，剩下的才是要判存在的路径 */
const cleanTarget = (raw) =>
  String(raw || '')
    .trim()
    .replace(/[)>.,，。；;]+$/, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');

const isExternal = (href) => /^(https?:|mailto:|tel:|data:|javascript:)/i.test(href);
const isInternalFile = (href) => href.startsWith('/media/') || href.startsWith('/brand/');

function publicFileExists(href) {
  const rel = href.replace(/^\/+/, '');
  return existsSync(join(paths.root, 'public', rel));
}

function normalizeTitle(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[\s·・,，。.:：!！?？'"“”‘’()（）[\]【】<>《》-]+/g, '');
}

export function healthReport() {
  const posts = listPosts({ includeDraft: true });
  const published = posts.filter((p) => !p.draft);
  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  const issues = [];

  const push = (level, code, post, detail, extra = {}) => {
    issues.push({
      level,
      code,
      slug: post?.slug || '',
      title: post?.title || '',
      file: post?.file || '',
      draft: Boolean(post?.draft),
      detail,
      ...extra,
    });
  };

  /* 标题重复：先把同样的标题聚起来，再一次性报 */
  const titleMap = new Map();
  for (const p of posts) {
    const key = normalizeTitle(p.title);
    if (!key) continue;
    if (!titleMap.has(key)) titleMap.set(key, []);
    titleMap.get(key).push(p);
  }
  for (const group of titleMap.values()) {
    if (group.length < 2) continue;
    for (const p of group) {
      const others = group.filter((o) => o.slug !== p.slug).map((o) => o.title);
      push('error', 'title-dup', p, `和其它 ${others.length} 篇标题相同：${others.join(' / ')}`);
    }
  }

  const inbound = new Map();
  const today = new Date().toISOString().slice(0, 10);

  for (const p of posts) {
    if (p.broken) push('error', 'broken-frontmatter', p, p.broken);
    if (!p.description.trim()) push('warn', 'desc-empty', p, '没有摘要，列表卡片和搜索结果会是空的');
    else if ([...p.description].length > DESC_LIMIT) {
      push('warn', 'desc-long', p, `摘要 ${[...p.description].length} 字，超过 ${DESC_LIMIT} 字会被截`);
    }
    if (!p.draft && p.pubDate && p.pubDate > today) {
      push('warn', 'future-published', p, `发布日期 ${p.pubDate} 还没到，但已经是发布状态`);
    }
    if (p.scheduled && !p.draft) {
      push('warn', 'scheduled-published', p, '勾了「到点自动发布」，但这篇已经是发布状态，那个开关不会起作用');
    }
    if (p.cover && !publicFileExists(p.cover)) {
      push('error', 'dead-cover', p, `封面 ${p.cover} 不存在`, { target: p.cover });
    }

    let post;
    try {
      post = readPost(p.slug);
    } catch {
      post = null;
    }
    if (!post) continue;
    const body = post.body;

    /* 图片替代文本：Markdown 空 alt、HTML <img> 缺 alt 都算 */
    const imageHits = [];
    for (const m of body.matchAll(MD_IMAGE)) {
      if (!m[1].trim()) imageHits.push(m[2]);
    }
    for (const tag of body.match(HTML_IMG) || []) {
      if (!/\balt\s*=/i.test(tag)) {
        const src = /src=["']([^"']+)["']/i.exec(tag)?.[1] || '';
        imageHits.push(src);
      }
    }
    if (imageHits.length) {
      push('warn', 'image-alt', p, `${imageHits.length} 张图没有替代文本`, {
        targets: imageHits.slice(0, 6),
        count: imageHits.length,
      });
    }

    /* 内链与静态资源 */
    const links = new Set();
    for (const m of body.matchAll(MD_LINK)) links.add(m[2]);
    for (const m of body.matchAll(HTML_A)) links.add(m[1]);

    const dead = [];
    for (const raw of links) {
      const href = cleanTarget(raw);
      if (!href || href.startsWith('#') || isExternal(href)) continue;

      if (isInternalFile(href)) {
        if (!publicFileExists(href)) dead.push(href);
        continue;
      }

      const postMatch = /^\/posts\/([^/]+)$/.exec(href);
      if (postMatch) {
        const slug = decodeURIComponent(postMatch[1]);
        if (!bySlug.has(slug)) dead.push(href);
        else inbound.set(slug, (inbound.get(slug) || 0) + 1);
      }
    }
    if (dead.length) {
      push('error', 'dead-link', p, `${dead.length} 个站内链接指向不存在的目标`, {
        targets: [...new Set(dead)].slice(0, 8),
        count: dead.length,
      });
    }
  }

  /* 孤岛：发布过的文章，没有任何别的文章链到它 */
  for (const p of published) {
    if ((inbound.get(p.slug) || 0) === 0) {
      push('info', 'orphan', p, '没有其它文章链到这篇，只能从列表进来');
    }
  }

  issues.sort((a, b) => (SEVERITY[a.level] - SEVERITY[b.level]) || a.code.localeCompare(b.code));

  const counts = { error: 0, warn: 0, info: 0 };
  for (const it of issues) counts[it.level] += 1;

  /* 每篇平均扣分：17 篇里 1 个死链不该把分打到 60，所以按篇数归一 */
  const perPost = posts.length || 1;
  const penalty = (counts.error * 8 + counts.warn * 2.5 + counts.info * 0.5) / perPost;
  const score = Math.max(0, Math.min(100, Math.round(100 - penalty * 6)));

  const codes = new Map();
  for (const it of issues) {
    const c = codes.get(it.code) || { code: it.code, level: it.level, count: 0 };
    c.count += 1;
    codes.set(it.code, c);
  }

  return {
    scannedAt: new Date().toISOString(),
    score,
    counts,
    totals: { posts: posts.length, published: published.length, drafts: posts.length - published.length },
    codes: [...codes.values()].sort((a, b) => SEVERITY[a.level] - SEVERITY[b.level]),
    issues,
  };
}

export const healthRules = {
  descLimit: DESC_LIMIT,
};
