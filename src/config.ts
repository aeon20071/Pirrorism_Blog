/**
 * 站点级配置。改导航、改标题、配 Giscus 都在这里，不用翻组件。
 */
import { url } from '@/lib/url';

export const SITE = {
  title: 'Pirrorism Blog',
  /** 首页副标题 */
  tagline: '记录技术、折腾与一些没写完的想法',
  description: 'Pirrorism 的个人博客 —— 基于 Astro + Tailwind CSS，视觉遵循 Fluent 2 Design System。',
  author: 'Pirrorism',
  lang: 'zh-CN',
  /** 社交链接，填了才显示 */
  links: {
    github: 'https://github.com/aeon20071/Pirrorism_Blog',
    rss: '/rss.xml',
  },
} as const;

export interface NavItem {
  label: string;
  href: string;
}

/** 顶部导航。href 用站内相对路径，url() 会自动补 base 和尾部斜杠 */
export const NAV: NavItem[] = [
  { label: '首页', href: url('') },
  { label: '分类', href: url('categories/') },
  { label: '标签', href: url('tags/') },
  { label: '关于', href: url('about/') },
];

/**
 * Giscus 评论配置。
 *
 * 取值方式：打开 https://giscus.app → 填你的仓库 → 复制页面底部 <script> 里的
 * data-repo / data-repo-id / data-category / data-category-id，
 * 写进项目根目录的 .env（参考 .env.example）：
 *
 *   PUBLIC_GISCUS_REPO=你的用户名/仓库名
 *   PUBLIC_GISCUS_REPO_ID=R_kgDOxxxxxx
 *   PUBLIC_GISCUS_CATEGORY=Announcements
 *   PUBLIC_GISCUS_CATEGORY_ID=DIC_kwDOxxxxxx
 *
 * 没配时文章页会显示一张「还没接入评论」的提示卡，不影响其他功能。
 */
export const GISCUS = {
  repo: import.meta.env.PUBLIC_GISCUS_REPO ?? '',
  repoId: import.meta.env.PUBLIC_GISCUS_REPO_ID ?? '',
  category: import.meta.env.PUBLIC_GISCUS_CATEGORY ?? 'Announcements',
  categoryId: import.meta.env.PUBLIC_GISCUS_CATEGORY_ID ?? '',
  /** pathname = 用当前页面路径当 GitHub Discussion 标题，天然按文章隔离 */
  mapping: 'pathname',
  lang: 'zh-CN',
} as const;

export const GISCUS_READY = Boolean(
  GISCUS.repo && GISCUS.repoId && GISCUS.category && GISCUS.categoryId,
);
