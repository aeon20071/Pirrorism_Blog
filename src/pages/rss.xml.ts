/**
 * 全站订阅源：/rss.xml
 *
 * 只列已发布文章（getPosts 已经处理草稿与「未来日期」），
 * 每篇给全文 content:encoded，图片地址绝对化，音频附件塞进 <enclosure>。
 */
import type { APIRoute } from 'astro';
import { SITE } from '@/config';
import { getPosts } from '@/lib/posts';
import { postUrl, url } from '@/lib/url';
import { rssDocument, renderPostHtml, type FeedItem } from '@/lib/feed';

export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL('https://example.com');
  const posts = await getPosts();

  const items: FeedItem[] = [];
  for (const post of posts) {
    const audio = post.data.attachments.find((item) => item.type === 'audio');
    items.push({
      title: post.data.title,
      link: new URL(postUrl(post.id), origin).href,
      summary: post.data.description,
      content: await renderPostHtml(post, origin),
      pubDate: post.data.pubDate,
      categories: [post.data.category, ...post.data.tags],
      image: post.data.cover ? new URL(post.data.cover, origin).href : undefined,
      author: SITE.author,
      enclosure: audio
        ? {
            url: new URL(audio.src, origin).href,
            type: 'audio/mpeg',
            length: 0,
          }
        : undefined,
    });
  }

  return new Response(
    rssDocument({
      title: SITE.title,
      description: SITE.description,
      home: new URL(url(''), origin).href,
      self: new URL(url('rss.xml'), origin).href,
      icon: new URL('/brand/icon-192.png', origin).href,
      lang: SITE.lang,
      items,
    }),
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
