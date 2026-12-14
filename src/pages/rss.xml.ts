/**
 * RSS 2.0 订阅源。
 *
 * 没有用 @astrojs/rss 插件 —— 这点逻辑用 Astro 自带的 API 路由写就够，
 * 少一个依赖。输出内容：标题、链接、摘要、发布时间、分类。
 */
import type { APIRoute } from 'astro';
import { SITE } from '@/config';
import { getPosts } from '@/lib/posts';
import { postUrl } from '@/lib/url';

/** XML 文本转义 */
const escape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL('https://example.com');
  const posts = await getPosts();

  const items = posts
    .map((post) => {
      const link = new URL(postUrl(post.id), origin).href;
      return `    <item>
      <title>${escape(post.data.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${escape(post.data.description)}</description>
      <pubDate>${post.data.pubDate.toUTCString()}</pubDate>
      <category>${escape(post.data.category)}</category>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escape(SITE.title)}</title>
    <link>${origin.href}</link>
    <description>${escape(SITE.description)}</description>
    <language>${SITE.lang}</language>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
