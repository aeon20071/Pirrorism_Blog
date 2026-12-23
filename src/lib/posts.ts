/**
 * 文章查询与聚合。
 *
 * 所有页面都从这里取数据，不要在页面里直接调 getCollection，
 * 这样「草稿过滤 / 排序 / 分类聚合」的规则只有一份。
 */
import type { CollectionEntry } from 'astro:content';
import { getCollection } from 'astro:content';
import { VISIBLE_CATEGORIES, type Accent, type CategoryDef, type MediaKind } from '@/config';
import { getHeat } from './heat';
import seriesData from '@/data/series.json';

export type Post = CollectionEntry<'blog'>;

/** 每页文章数（首页 + /page/N/ + /hot/ + /talk/ 共用） */
export const POSTS_PER_PAGE = 9;

/** 列表排序：最新 / 阅读最多 / 讨论最多 */
export type PostSort = 'date' | 'views' | 'comments';

/**
 * 取全部已发布文章，按发布时间倒序。
 *
 * 什么时候算「已发布」：
 *   - 本地开发（import.meta.env.DEV）：全部可见，草稿也看得到，方便调版式；
 *   - 生产构建：草稿隐藏，**发布日期在未来的也隐藏** —— 也就是「定时发布」，
 *     后台把 pubDate 写到明天，明天那次构建之后它才出现。
 *
 * 列表、RSS、sitemap、分享卡都走这里，所以一处判断就全站一致。
 */
export async function getPosts(): Promise<Post[]> {
  const now = Date.now();
  const posts = await getCollection('blog', ({ data }) => {
    if (import.meta.env.DEV) return true;
    if (data.draft === true) return false;
    return data.pubDate.valueOf() <= now;
  });
  return posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

/**
 * 按热度排序的文章列表。
 * 阅读 / 评论数都是构建时快照（src/lib/heat.ts），没有数据时退回按时间。
 */
export async function getPostsSorted(sort: PostSort = 'date'): Promise<Post[]> {
  const posts = await getPosts();
  if (sort === 'date') return posts;
  const field = sort === 'views' ? 'views' : 'comments';
  const heat = getHeat();
  const score = (post: Post) => heat[post.id]?.[field] ?? 0;
  return [...posts].sort(
    (a, b) => score(b) - score(a) || b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );
}

/**
 * 一篇文章实际包含的媒体形态。文章本身算 article，
 * 附件里出现的音频 / 视频 / 图片再往上加，卡片角标和分类导航都读这个。
 */
export function postKinds(post: Post): MediaKind[] {
  const kinds = new Set<MediaKind>(['article']);
  for (const item of post.data.attachments) {
    if (item.type === 'audio' || item.type === 'video' || item.type === 'image') {
      kinds.add(item.type);
    }
  }
  return [...kinds];
}

/** 第一条音频附件的时长文案，播客列表用 */
export function audioLength(post: Post): string {
  const audio = post.data.attachments.find((item) => item.type === 'audio');
  if (!audio) return '';
  // note 可能是「1 分 41 秒 · 128 kbps」，也可能是「1 分 41 秒 · 未做母带处理的小样」。
  // 列表右侧只要时长那一段，带整条 note 会把波形挤没。抠不出来就退回原文案。
  const match = /(?:\d+\s*分)?\s*\d+\s*秒/.exec(audio.note ?? '');
  return match?.[0]?.trim() ?? audio.note ?? audio.size ?? '';
}

/** 第一篇视频附件的封面（没有就用文章封面），视频墙用 */
export function videoPoster(post: Post): string | undefined {
  const video = post.data.attachments.find((item) => item.type === 'video');
  return video?.poster ?? post.data.cover;
}

/**
 * 固定分类法 + 各自的文章，顺序按 config.ts 里 CATEGORIES 的定义。
 * 空分类也会返回（posts 为空数组），页面需要渲染空状态。
 *
 * 后台隐藏掉的分类不在这里出现：导航、总览、首页分类带和分类页路由
 * 都由它派生，隐藏一处就全站生效；文章本身仍在首页、标签和归档里。
 */
export async function getCategoryFeed(): Promise<{ def: CategoryDef; posts: Post[] }[]> {
  const posts = await getPosts();
  return VISIBLE_CATEGORIES.map((def) => ({
    def,
    posts: posts.filter((post) => post.data.category === def.name),
  }));
}

/** 按标签聚合，返回按文章数倒序的 [标签名, 文章[]] */
export async function getTags(): Promise<[string, Post[]][]> {
  const posts = await getPosts();
  const map = new Map<string, Post[]>();
  for (const post of posts) {
    for (const tag of post.data.tags) {
      const list = map.get(tag) ?? [];
      list.push(post);
      map.set(tag, list);
    }
  }
  return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
}

/** 把文章切成页，返回 [{ page, posts, total }]，page 从 1 开始 */
export function paginate(posts: Post[], perPage = POSTS_PER_PAGE) {
  const total = Math.max(1, Math.ceil(posts.length / perPage));
  return Array.from({ length: total }, (_, i) => ({
    page: i + 1,
    posts: posts.slice(i * perPage, (i + 1) * perPage),
    total,
  }));
}

/** 上一篇（更早）/ 下一篇（更新），按时间倒序列表的前后项 */
export function getNeighbors(posts: Post[], current: Post) {
  const index = posts.findIndex((p) => p.id === current.id);
  return {
    newer: index > 0 ? posts[index - 1] : undefined,
    older: index >= 0 && index < posts.length - 1 ? posts[index + 1] : undefined,
  };
}

/**
 * 相关文章：先按标签重合度，再按同分类，最后用时间补足。
 * 不做全文相似度 —— 几十篇的量，标签 + 分类已经够用，也算得动。
 */
export function getRelated(posts: Post[], current: Post, limit = 3): Post[] {
  const tags = new Set(current.data.tags);
  const scored = posts
    .filter((post) => post.id !== current.id)
    .map((post) => {
      const sameTags = post.data.tags.filter((tag) => tags.has(tag)).length;
      const sameCategory = post.data.category === current.data.category ? 1 : 0;
      return { post, score: sameTags * 2 + sameCategory };
    })
    .sort(
      (a, b) =>
        b.score - a.score || b.post.data.pubDate.valueOf() - a.post.data.pubDate.valueOf(),
    );
  const picked = scored.filter((item) => item.score > 0).slice(0, limit).map((i) => i.post);
  if (picked.length >= limit) return picked;
  for (const { post } of scored) {
    if (picked.length >= limit) break;
    if (!picked.includes(post)) picked.push(post);
  }
  return picked;
}

/** 归档：按年份分组，年内的文章按时间倒序 */
export function groupByYear(posts: Post[]): { year: number; posts: Post[] }[] {
  const map = new Map<number, Post[]>();
  for (const post of posts) {
    const year = post.data.pubDate.getFullYear();
    const list = map.get(year) ?? [];
    list.push(post);
    map.set(year, list);
  }
  return [...map.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, posts: list }));
}

/* ─────────────────────────── 系列 / 专栏 ─────────────────────────── */

/**
 * 系列的展示信息。
 *
 * 标题和说明写在 src/data/series.json 里（一个系列只描述一次），
 * 文章上只记 `series: <slug>`。slug 在 JSON 里没登记时不报错：
 * 直接用 slug 当标题，页面照样渲染 —— 先写文章、后补说明是被允许的。
 */
export interface SeriesMeta {
  slug: string;
  title: string;
  description: string;
  accent: Accent;
}

export interface Series extends SeriesMeta {
  /** 系列内的文章，按 seriesOrder 升序；没写的按发布时间接在后面 */
  posts: Post[];
}

const SERIES_MAP = seriesData as Record<
  string,
  { title?: string; description?: string; accent?: Accent }
>;

export function seriesMeta(slug: string): SeriesMeta {
  const raw = SERIES_MAP[slug];
  return {
    slug,
    title: raw?.title || slug,
    description: raw?.description || '',
    accent: raw?.accent ?? 'blue',
  };
}

/** 系列内排序：先按 seriesOrder，同一序号（或都没写）再按发布时间 */
const bySeriesOrder = (a: Post, b: Post) => {
  const orderA = a.data.seriesOrder ?? Number.POSITIVE_INFINITY;
  const orderB = b.data.seriesOrder ?? Number.POSITIVE_INFINITY;
  if (orderA !== orderB) return orderA - orderB;
  return a.data.pubDate.valueOf() - b.data.pubDate.valueOf();
};

/**
 * 全部系列，按「最近一篇更新的时间」倒序 —— 系列页的第一张卡永远是最新在写的那个。
 * 只有一篇文章的系列不隐藏：作者可能就是想把单篇归到某个栏目下。
 */
export async function getSeriesList(): Promise<Series[]> {
  const posts = await getPosts();
  const map = new Map<string, Post[]>();
  for (const post of posts) {
    const slug = post.data.series;
    if (!slug) continue;
    const list = map.get(slug) ?? [];
    list.push(post);
    map.set(slug, list);
  }
  return [...map.entries()]
    .map(([slug, list]) => ({ ...seriesMeta(slug), posts: [...list].sort(bySeriesOrder) }))
    .sort(
      (a, b) =>
        b.posts[b.posts.length - 1]!.data.pubDate.valueOf() -
        a.posts[a.posts.length - 1]!.data.pubDate.valueOf(),
    );
}

/**
 * 这篇文章属于哪个系列、排在系列里第几篇。
 * 返回的 index 从 0 开始，页面显示时 +1。
 */
export function locateInSeries(
  list: Series[],
  post: Post,
): { series: Series; index: number } | undefined {
  const slug = post.data.series;
  if (!slug) return undefined;
  const series = list.find((item) => item.slug === slug);
  if (!series) return undefined;
  const index = series.posts.findIndex((item) => item.id === post.id);
  if (index < 0) return undefined;
  return { series, index };
}
