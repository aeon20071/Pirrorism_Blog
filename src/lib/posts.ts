/**
 * 文章查询与聚合。
 *
 * 所有页面都从这里取数据，不要在页面里直接调 getCollection，
 * 这样「草稿过滤 / 排序 / 分类聚合」的规则只有一份。
 */
import type { CollectionEntry } from 'astro:content';
import { getCollection } from 'astro:content';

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

/** 按分类聚合，返回按文章数倒序的 [分类名, 文章[]] */
export async function getCategories(): Promise<[string, Post[]][]> {
  const posts = await getPosts();
  const map = new Map<string, Post[]>();
  for (const post of posts) {
    const list = map.get(post.data.category) ?? [];
    list.push(post);
    map.set(post.data.category, list);
  }
  return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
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
