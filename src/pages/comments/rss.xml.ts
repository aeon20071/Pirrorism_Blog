/**
 * 评论订阅源：/comments/rss.xml
 *
 * 为什么单独做一个：评论是这站唯一的活人痕迹，常来看的人不需要每次都把
 * 所有文章翻一遍。内容只出「已通过」的评论，且**不带邮箱、IP、指纹** ——
 * 那些是服务的内部字段，不该出现在公开 feed 里。
 *
 * 数据在构建期从 data/comments.json 读。文件不存在（新克隆、CI 里没数据）时
 * 输出一份空 feed，而不是让构建失败。
 */
import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE } from '@/config';
import { url } from '@/lib/url';
import { rssDocument, xml, type FeedItem } from '@/lib/feed';

interface StoredComment {
  id: string;
  postSlug: string;
  postTitle: string;
  name: string;
  content: string;
  createdAt: string;
  status: string;
  isAdmin?: boolean;
}

const readComments = (): StoredComment[] => {
  try {
    const raw = JSON.parse(readFileSync(join(process.cwd(), 'data', 'comments.json'), 'utf8'));
    const list = Array.isArray(raw?.comments) ? raw.comments : [];
    return list.filter((item: StoredComment) => item.status === 'approved');
  } catch {
    return [];
  }
};

/** 评论正文是纯文本，转义后把换行折成 <br>，别让读者看到一坨 */
const bodyOf = (text: string) => xml(text).replace(/\r?\n/g, '<br>');

export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL('https://example.com');
  const comments = readComments()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 50);

  const items: FeedItem[] = comments.map((comment) => {
    const link = new URL(`${comment.postSlug.replace(/^\/+|\/+$/g, '')}/#comments`, origin).href;
    return {
      title: `「${comment.postTitle}」${comment.isAdmin ? '博主回复' : `${comment.name} 的评论`}`,
      link,
      summary: comment.content.slice(0, 120),
      content: `<p><strong>${xml(comment.name)}</strong> 评论于「${xml(comment.postTitle)}」：</p><p>${bodyOf(comment.content)}</p>`,
      pubDate: new Date(comment.createdAt),
      author: comment.name,
      categories: ['评论'],
    };
  });

  return new Response(
    rssDocument({
      title: `${SITE.title} · 评论`,
      description: `Pirrorism Blog 的最新评论`,
      home: new URL(url(''), origin).href,
      self: new URL(url('comments/rss.xml'), origin).href,
      icon: new URL('/brand/icon-192.png', origin).href,
      lang: SITE.lang,
      items,
    }),
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
