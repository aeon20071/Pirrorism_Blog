/**
 * 订阅源（RSS 2.0）的公共部分。
 *
 * 三个 feed 共用这里：全站 /rss.xml、分类 /categories/<slug>/rss.xml、评论 /comments/rss.xml。
 * 之前只有摘要，订阅器里点进去才知道写了什么；现在给 content:encoded 全文，
 * 图片、代码块、引用都跟着走 —— 这是独立博客的默认礼仪，读者用 Reeder / Inoreader
 * 时不该被迫跳浏览器。
 *
 * 全文渲染走 Astro 的 Container：Markdown 渲染出来的组件树在构建期被串成 HTML，
 * 和页面上看到的是同一份渲染结果（代码高亮的双主题变量也在里面）。
 */
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { render } from 'astro:content';
import type { Post } from './posts';

/** XML 文本转义 */
export const xml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/**
 * 把站内相对地址补成绝对地址。
 * 订阅器不在本域上下文里，src="/media/…" 会解析到阅读器自己的域名上，图全裂。
 * 顺手处理 srcset（响应式图片是逗号分隔的一组 URL）。
 */
export function absolutize(html: string, origin: URL): string {
  const base = origin.href.replace(/\/+$/, '');
  return html
    .replace(/(\s(?:src|href|poster)=")\/(?!\/)/g, `$1${base}/`)
    .replace(/(\s(?:src|href|poster)=')\/(?!\/)/g, `$1${base}/`)
    .replace(/(srcset=")([^"]+)"/g, (_, prefix: string, list: string) => {
      const next = list
        .split(',')
        .map((part) => {
          const [url, descriptor] = part.trim().split(/\s+/);
          const abs = url?.startsWith('/') ? `${base}${url}` : url;
          return abs ? `${abs}${descriptor ? ` ${descriptor}` : ''}` : '';
        })
        .filter(Boolean)
        .join(', ');
      return `${prefix}${next}"`;
    });
}

/** 构建期把一篇文章渲染成 HTML 字符串（含图片绝对化） */
export async function renderPostHtml(post: Post, origin: URL): Promise<string> {
  const { Content } = await render(post);
  const container = await AstroContainer.create();
  const html = await container.renderToString(Content);
  return absolutize(html, origin);
}

export interface FeedItem {
  title: string;
  link: string;
  summary: string;
  /** 全文 HTML；没有就只出摘要 */
  content?: string;
  pubDate: Date;
  categories?: string[];
  image?: string;
  author?: string;
  /** 音频 / 视频附件，进 <enclosure>，播客类阅读器能直接播 */
  enclosure?: { url: string; type: string; length: number };
}

export interface FeedMeta {
  title: string;
  description: string;
  /** 站点根（绝对地址） */
  home: string;
  /** 这个 feed 自己的地址（atom:link rel=self） */
  self: string;
  /** 站点图标 */
  icon?: string;
  lang?: string;
  items: FeedItem[];
}

/** 生成一份完整的 RSS 2.0 文档 */
export function rssDocument(meta: FeedMeta): string {
  const now = new Date().toUTCString();
  const lastBuild = meta.items.reduce<Date | null>(
    (latest, item) => (!latest || item.pubDate > latest ? item.pubDate : latest),
    null,
  );

  const items = meta.items
    .map((item) => {
      const parts = [
        `      <title>${xml(item.title)}</title>`,
        `      <link>${xml(item.link)}</link>`,
        `      <guid isPermaLink="true">${xml(item.link)}</guid>`,
        `      <description>${xml(item.summary)}</description>`,
        item.content ? `      <content:encoded><![CDATA[${item.content}]]></content:encoded>` : '',
        `      <pubDate>${item.pubDate.toUTCString()}</pubDate>`,
        item.author ? `      <dc:creator>${xml(item.author)}</dc:creator>` : '',
        ...(item.categories ?? []).map((name) => `      <category>${xml(name)}</category>`),
        item.image
          ? `      <media:content url="${xml(item.image)}" medium="image" />`
          : '',
        item.enclosure
          ? `      <enclosure url="${xml(item.enclosure.url)}" type="${xml(item.enclosure.type)}" length="${item.enclosure.length}" />`
          : '',
      ];
      return `    <item>\n${parts.filter(Boolean).join('\n')}\n    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:dc="http://purl.org/dc/elements/1.1/"
     xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${xml(meta.title)}</title>
    <link>${xml(meta.home)}</link>
    <description>${xml(meta.description)}</description>
    <language>${xml(meta.lang ?? 'zh-CN')}</language>
    <lastBuildDate>${now}</lastBuildDate>
    ${lastBuild ? `<pubDate>${lastBuild.toUTCString()}</pubDate>` : ''}
    <generator>Pirrorism Blog</generator>
    <atom:link href="${xml(meta.self)}" rel="self" type="application/rss+xml" />
    ${meta.icon ? `<image><url>${xml(meta.icon)}</url><title>${xml(meta.title)}</title><link>${xml(meta.home)}</link></image>` : ''}
${items}
  </channel>
</rss>
`;
}
