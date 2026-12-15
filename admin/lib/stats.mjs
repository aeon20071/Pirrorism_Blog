/**
 * 统计：全部从内容文件现场算，不依赖任何外部服务。
 * 后台只在本机跑，所以"访问量"这类数据本来就没有 —— 与其编一个假的，
 * 不如把能真实反映写作状态的指标做扎实：字数、节奏、分类分布、体检结果。
 */
import { listPosts, readingMinutes, taxonomy } from './content.mjs';
import { listMedia } from './media.mjs';

const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

export function stats() {
  const posts = listPosts();
  const { categories, tags } = taxonomy(posts);
  const media = listMedia();

  const words = posts.reduce((n, p) => n + p.words, 0);
  const published = posts.filter((p) => !p.draft);
  const drafts = posts.filter((p) => p.draft);

  // 近 180 天，按发布日期铺成周热力图（周一为列首）
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - 27 * 7 + 1);
  // 对齐到周一
  const shift = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - shift);

  const publishedByDay = posts.reduce((acc, p) => {
    if (!p.pubDate) return acc;
    acc[p.pubDate] = (acc[p.pubDate] || 0) + 1;
    return acc;
  }, {});

  for (let i = 0; i < 28 * 7; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = dayKey(d.getTime());
    days.push({
      date: key,
      week: Math.floor(i / 7),
      weekday: i % 7,
      count: publishedByDay[key] || 0,
      future: d > today,
    });
  }

  const validCategories = new Set(categories.map((c) => c.name));
  const checks = [];
  for (const p of posts) {
    if (!p.description) checks.push({ level: 'warn', slug: p.slug, title: p.title, text: '缺摘要（description）' });
    if (!validCategories.has(p.category))
      checks.push({ level: 'error', slug: p.slug, title: p.title, text: `分类「${p.category}」不在固定分类里` });
    if (!p.cover) checks.push({ level: 'info', slug: p.slug, title: p.title, text: '没有封面图' });
    if (p.broken) checks.push({ level: 'error', slug: p.slug, title: p.title, text: `frontmatter 解析失败：${p.broken}` });
  }

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const thisMonth = posts.filter((p) => p.pubDate.startsWith(monthPrefix)).length;

  const byMonth = {};
  for (const p of posts) {
    const key = p.pubDate.slice(0, 7);
    byMonth[key] = (byMonth[key] || 0) + p.words;
  }
  const months = Object.keys(byMonth).sort().slice(-12);

  return {
    totals: {
      posts: posts.length,
      published: published.length,
      drafts: drafts.length,
      words,
      readingMinutes: posts.reduce((n, p) => n + readingMinutes({ cjk: p.words, latin: 0 }), 0),
      attachments: posts.reduce((n, p) => n + p.attachments, 0),
      thisMonth,
      avgWords: posts.length ? Math.round(words / posts.length) : 0,
    },
    categories,
    tags,
    calendar: days,
    months: months.map((m) => ({ month: m, words: byMonth[m] })),
    recent: [...posts].sort((a, b) => b.modified - a.modified).slice(0, 6),
    drafts: drafts.slice(0, 5),
    media: media.usage,
    checks,
  };
}
