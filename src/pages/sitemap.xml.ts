/**
 * sitemap.xml。
 *
 * 手写而不是装 @astrojs/sitemap：这张站点的页面结构是固定的（列表 + 分类 + 标签 +
 * 文章），自己走一遍 getPosts() 就能列全，还顺带拿到每篇的 updatedDate 当 lastmod。
 * 少一个依赖，也多一份「哪些页面进 sitemap」的显式控制。
 *
 * URL 一律由 src/lib/url.ts 生成，子路径部署（base）时不用改这里。
 */
import type { APIRoute } from 'astro';
import { VISIBLE_CATEGORIES, PROFILE } from '@/config';
import { getPosts, getSeriesList, getTags, paginate } from '@/lib/posts';
import { categoryUrl, pageUrl, postUrl, tagUrl, url } from '@/lib/url';

/** XML 文本转义 */
const esc = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const day = (date: Date) => date.toISOString().slice(0, 10);

export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL('https://example.com');
  const posts = await getPosts();
  const tags = await getTags();
  const now = new Date();

  /** [路径, 最后修改日, 权重] */
  const entries: [string, string, string][] = [];
  const push = (path: string, lastmod: string, priority: string) =>
    entries.push([new URL(path, origin).href, lastmod, priority]);

  /* 列表页：列表首页 + 所有分页 */
  push(url(''), day(now), '1.0');
  for (const { page } of paginate(posts)) {
    if (page > 1) push(pageUrl(page), day(now), '0.6');
  }
  push(url('hot/'), day(now), '0.7');
  for (const { page } of paginate(posts)) {
    if (page > 1) push(pageUrl(page, 'hot'), day(now), '0.4');
  }
  push(url('talk/'), day(now), '0.7');
  for (const { page } of paginate(posts)) {
    if (page > 1) push(pageUrl(page, 'talk'), day(now), '0.4');
  }

  /* 索引页 */
  push(url('categories/'), day(now), '0.8');
  push(url('tags/'), day(now), '0.6');
  push(url('series/'), day(now), '0.7');
  push(url('subscribe/'), day(now), '0.5');
  push(url('links/'), day(now), '0.4');
  if (PROFILE.pages.archive) push(url('archive/'), day(now), '0.6');
  if (PROFILE.pages.bookmarks) push(url('bookmarks/'), day(now), '0.5');
  push(url('about/'), day(now), '0.5');

  /* 分类与标签：分类路由用 slug，不是中文名 */
  for (const def of VISIBLE_CATEGORIES) push(categoryUrl(def.slug), day(now), '0.7');
  for (const [tag] of tags) push(tagUrl(tag), day(now), '0.4');

  /* 系列：lastmod 取系列内最新的一篇 */
  for (const item of await getSeriesList()) {
    const latest = item.posts[item.posts.length - 1]!;
    push(url(`series/${item.slug}/`), day(latest.data.updatedDate ?? latest.data.pubDate), '0.7');
  }

  /* 文章：lastmod 取「更新于」，没有就用发布时间 */
  for (const post of posts) {
    const stamp = post.data.updatedDate ?? post.data.pubDate;
    push(postUrl(post.id), day(stamp), '0.9');
  }

  const body = entries
    .map(
      ([loc, lastmod, priority]) =>
        `  <url>\n    <loc>${esc(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${priority}</priority>\n  </url>`,
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
