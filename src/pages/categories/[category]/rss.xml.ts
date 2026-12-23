/**
 * 分类订阅源：/categories/<slug>/rss.xml
 *
 * 只收这个分类里的文章。给「只关心技术」或「只听播客」的读者一个入口，
 * 不用在全文 feed 里翻。标题里带分类名，订阅器列表里一眼能分。
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { CATEGORIES, SITE, categorySlug } from '@/config';
import { getCategoryFeed } from '@/lib/posts';
import { categoryUrl, postUrl, url } from '@/lib/url';
import { rssDocument, renderPostHtml, type FeedItem } from '@/lib/feed';

export const getStaticPaths: GetStaticPaths = () =>
  CATEGORIES.map((def) => ({ params: { category: def.slug }, props: { name: def.name } }));

export const GET: APIRoute = async ({ props, site }) => {
  const origin = site ?? new URL('https://example.com');
  const name = props.name as string;
  const feed = await getCategoryFeed();
  const posts = feed.find((item) => item.def.name === name)?.posts ?? [];

  const items: FeedItem[] = [];
  for (const post of posts) {
    items.push({
      title: post.data.title,
      link: new URL(postUrl(post.id), origin).href,
      summary: post.data.description,
      content: await renderPostHtml(post, origin),
      pubDate: post.data.pubDate,
      categories: [post.data.category, ...post.data.tags],
      image: post.data.cover ? new URL(post.data.cover, origin).href : undefined,
      author: SITE.author,
    });
  }

  return new Response(
    rssDocument({
      title: `${SITE.title} · ${name}`,
      description: `Pirrorism Blog 的「${name}」分类更新`,
      home: new URL(categoryUrl(categorySlug(name)), origin).href,
      self: new URL(url(`categories/${categorySlug(name)}/rss.xml`), origin).href,
      icon: new URL('/brand/icon-192.png', origin).href,
      lang: SITE.lang,
      items,
    }),
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
