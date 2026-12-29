/**
 * 站内链接与 public 资源路径的拼装。
 *
 * 所有内部链接都走这里，而不是手写字符串，原因有两个：
 *   1. 以后若部署到 GitHub Pages 的子路径（astro.config.mjs 的 base），
 *      只需要改这一处，不用全站搜替换。
 *   2. 统一补齐尾部斜杠 —— 配置了 trailingSlash: 'always'，少写斜杠会多一次 301。
 */

const BASE = import.meta.env.BASE_URL; // '/' 或 '/仓库名/'

/** 把站内路径（相对根）拼成带 base 的完整路径 */
export function url(path: string): string {
  const clean = path.replace(/^\/+/, '');
  const prefix = BASE.endsWith('/') ? BASE : `${BASE}/`;
  // 幂等：已经带 base 的路径不再重复加（清单里有旧版本可能已经写过前缀）
  const baseName = prefix.replace(/^\/+|\/+$/g, '');
  if (baseName && (clean === baseName || clean.startsWith(`${baseName}/`))) {
    return `/${clean}`;
  }
  return `${prefix}${clean}`;
}

/** public 下的静态资源（图片、音视频、附件） */
export function asset(path: string): string {
  // 已经是完整 URL 或非路径协议的直接返回
  if (/^(https?:)?\/\//.test(path) || /^(mailto:|tel:|data:|javascript:)/i.test(path)) return path;
  return url(path);
}

export function postUrl(id: string): string {
  return url(`posts/${id}/`);
}

export function categoryUrl(name: string): string {
  return url(`categories/${encodeURIComponent(name)}/`);
}

export function tagUrl(name: string): string {
  return url(`tags/${encodeURIComponent(name)}/`);
}

/** 列表分页：第 1 页回到列表首页，第 2 页起在 <base>/page/N/ */
export function pageUrl(page: number, base = ''): string {
  const clean = base.replace(/^\/+/, '').replace(/\/+$/, '');
  const root = clean ? `${clean}/` : '';
  return page <= 1 ? url(root) : url(`${root}page/${page}/`);
}
