/**
 * 结构化数据（JSON-LD）。
 *
 * 只做搜索引擎真正会用的四种：
 *   WebSite      —— 站点本身，顺带把作者挂上去
 *   Person       —— 作者（头像、主页、GitHub）
 *   BlogPosting  —— 文章（标题、摘要、封面、发布时间、修改时间、字数）
 *   BreadcrumbList —— 分类 → 文章的面包屑
 *
 * 写法上一个约定：`@id` 用「页面 URL + #片段」，几段数据之间靠 @id 互相引用，
 * 而不是各写一份重复的 Person。Google 的富媒体测试认这个。
 *
 * 这些对象由页面传进 BaseLayout 的 `jsonLd`，最终输出成一段 <script>。
 * 注意：不要往里面塞 undefined —— JSON.stringify 会把键直接丢掉，但空串会被保留，
 * 所以这里的字段都做了存在性判断。
 */
import { SITE } from '@/config';
import { asset, postUrl } from '@/lib/url';
import type { Post } from '@/lib/posts';
import { readingMinutes } from '@/lib/format';

type Ld = Record<string, unknown>;

const abs = (path: string, origin: URL) =>
  /^https?:\/\//.test(path) ? path : new URL(asset(path), origin).href;

/** 每个站点唯一的锚点：首页地址 + 片段 */
const anchor = (origin: URL, fragment: string) => `${new URL(asset('/'), origin).href}#${fragment}`;

/** 作者，多处以 @id 引用 */
export function personLd(origin: URL): Ld {
  const sameAs = [SITE.links.github, SITE.links.repo].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': anchor(origin, 'author'),
    name: SITE.author,
    url: new URL(asset('/about/'), origin).href,
    image: abs(SITE.avatar, origin),
    description: SITE.authorBio,
    ...(SITE.location ? { homeLocation: { '@type': 'Place', name: SITE.location } } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function websiteLd(origin: URL): Ld {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': anchor(origin, 'website'),
    name: SITE.title,
    alternateName: SITE.tagline,
    description: SITE.description,
    url: new URL(asset('/'), origin).href,
    inLanguage: SITE.lang,
    author: { '@id': anchor(origin, 'author') },
    publisher: { '@id': anchor(origin, 'author') },
  };
}

/** 文章封面：优先用构建期生成的分享卡，其次封面图，最后站点图标 */
export function coverLd(post: Post, origin: URL): string[] {
  const card = abs(`/og/${post.id}.png`, origin);
  const cover = post.data.cover ? abs(post.data.cover, origin) : undefined;
  return cover ? [card, cover] : [card];
}

export function blogPostingLd(post: Post, origin: URL): Ld {
  const { title, description, category, tags, pubDate, updatedDate } = post.data;
  const url = new URL(postUrl(post.id), origin).href;
  const body = post.body ?? '';
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    headline: title,
    description,
    image: coverLd(post, origin),
    datePublished: pubDate.toISOString(),
    dateModified: (updatedDate ?? pubDate).toISOString(),
    inLanguage: SITE.lang,
    articleSection: category,
    ...(tags.length ? { keywords: tags.join(', ') } : {}),
    wordCount: body.trim().split(/\s+/).length,
    timeRequired: `PT${readingMinutes(body)}M`,
    author: { '@id': anchor(origin, 'author') },
    publisher: { '@id': anchor(origin, 'author') },
    isAccessibleForFree: true,
  };
}

/** 面包屑：传 [{ name, path }]，最后一项是当前页 */
export function breadcrumbLd(items: { name: string; path: string }[], origin: URL): Ld {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: new URL(item.path, origin).href,
    })),
  };
}
