/**
 * 文章查询与聚合。
 *
 * 所有页面都从这里取数据，不要在页面里直接调 getCollection，
 * 这样「草稿过滤 / 排序 / 分类聚合」的规则只有一份。
 */
import type { CollectionEntry } from 'astro:content';
import { getCollection } from 'astro:content';
import { CATEGORIES, type CategoryDef, type MediaKind } from '@/config';

export type Post = CollectionEntry<'blog'>;

/** 每页文章数（首页 + /page/N/ 共用） */
export const POSTS_PER_PAGE = 8;

/**
 * 取全部已发布文章，按发布时间倒序。
 * 草稿：本地开发（import.meta.env.DEV）可见，生产构建隐藏。
 */
export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection('blog', ({ data }) =>
    import.meta.env.PROD ? data.draft !== true : true,
  );
  return posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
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

/** 第一条音频附件的时长 / 体积文案，播客列表用 */
export function audioLength(post: Post): string {
  const audio = post.data.attachments.find((item) => item.type === 'audio');
  return audio?.note ?? audio?.size ?? '';
}

/** 第一篇视频附件的封面（没有就用文章封面），视频墙用 */
export function videoPoster(post: Post): string | undefined {
  const video = post.data.attachments.find((item) => item.type === 'video');
  return video?.poster ?? post.data.cover;
}

/**
 * 固定分类法 + 各自的文章，顺序按 config.ts 里 CATEGORIES 的定义。
 * 空分类也会返回（posts 为空数组），页面需要渲染空状态。
 */
export async function getCategoryFeed(): Promise<{ def: CategoryDef; posts: Post[] }[]> {
  const posts = await getPosts();
  return CATEGORIES.map((def) => ({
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
