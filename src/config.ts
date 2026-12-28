/**
 * 站点级配置。改标题、作者、导航、分类都在这里，不用翻组件。
 *
 * 会变的部分（站点名、作者、头像、联系方式、主题色、导航页面开关、
 * 隐藏分类）存在 `src/data/site.json` 里，后台「个人」和「设置」页直接写那个
 * 文件；这份 TS 只负责把它拼成组件要的形状，并守住类型。
 * 这样后台不用拿正则去改源码，前台也不用多一层运行时请求。
 */
import { url } from '@/lib/url';
import siteData from './data/site.json';

interface SiteProfile {
  site: { title: string; tagline: string; description: string };
  author: { name: string; avatar: string; bio: string; location: string };
  contacts: { github: string; mail: string; douyin: string };
  themeColor: string;
  pages: { archive: boolean; bookmarks: boolean };
  hiddenCategories: string[];
}

export const PROFILE = siteData as SiteProfile;

export const SITE = {
  title: PROFILE.site.title,
  /** 首页副标题 */
  tagline: PROFILE.site.tagline,
  description: PROFILE.site.description,
  author: PROFILE.author.name,
  lang: 'zh-CN',
  /** 作者所在地，关于页与作者卡用 */
  location: PROFILE.author.location,
  /** 顶栏头像（public 路径） */
  avatar: PROFILE.author.avatar,
  /** 头像悬浮卡上的一行自我介绍 */
  authorBio: PROFILE.author.bio,
  /** 主题色：Fluent 品牌色阶由 src/lib/brand.ts 从这里推导 */
  themeColor: PROFILE.themeColor,
  /** 社交链接，填了才显示 */
  links: {
    github: `https://github.com/${PROFILE.contacts.github.replace(/^@/, '')}`,
    /** 头像卡上显示的是账号名，不是整条 URL */
    githubHandle: PROFILE.contacts.github.replace(/^@/, ''),
    repo: 'https://github.com/aeon20071/Pirrorism_Blog',
    mail: PROFILE.contacts.mail,
    /** 抖音号：只做展示与复制，没有稳定可用的主页链接 */
    douyin: PROFILE.contacts.douyin,
    rss: '/rss.xml',
  },
};

export interface NavItem {
  label: string;
  href: string;
}

/** 顶部导航。href 用站内相对路径，url() 会自动补 base 和尾部斜杠 */
export const NAV: NavItem[] = [
  { label: '首页', href: url('') },
  { label: '分类', href: url('categories/') },
  { label: '标签', href: url('tags/') },
  /* 系列原先只挂在页脚，读者找不到入口 —— 2026-12 提到顶栏 */
  { label: '系列', href: url('series/') },
  ...(PROFILE.pages.archive ? [{ label: '归档', href: url('archive/') }] : []),
  ...(PROFILE.pages.bookmarks ? [{ label: '收藏', href: url('bookmarks/') }] : []),
  { label: '友链', href: url('links/') },
  /* 「关于」不再进顶栏：头像浮层底部的「关于我」是唯一入口，省得两处重复 */
];

/** 分类支持的媒体形态，决定分类页用哪套布局 */
export type MediaKind = 'article' | 'audio' | 'video' | 'image';

export const MEDIA_LABEL: Record<MediaKind, string> = {
  article: '文章',
  audio: '音频',
  video: '视频',
  image: '图片',
};

/** 分类的强调色，取值对应 fluent-tokens 里的 palette 组 */
export type Accent = 'blue' | 'lavender' | 'pink' | 'marigold' | 'teal';

export interface CategoryDef {
  /** 分类名，frontmatter 里 category 的取值 */
  name: string;
  /** URL 段：全小写英文，只用于路由。中文名不再进 URL */
  slug: string;
  /** 卡片/导航里的一句话说明 */
  lead: string;
  /** 这个分类主要收什么、附带什么 */
  kinds: MediaKind[];
  /** 列表布局：阅读列表 / 卡片网格 / 单集列表 / 图片画廊 / 视频墙 */
  layout: 'essay' | 'tech' | 'podcast' | 'design' | 'video';
  accent: Accent;
  /** 图标 key，见 components/CategoryIcon.astro */
  icon: 'pen' | 'terminal' | 'mic' | 'palette' | 'play';
  /** 空分类时的补充说明 */
  emptyNote: string;
}

/**
 * 固定分类法（5 个）。顺序即导航下拉与总览页的顺序。
 * 分类不随内容浮动：新建文章只要 frontmatter 里 category 写这五个之一就会自动归档。
 */
export const CATEGORIES: CategoryDef[] = [
  {
    name: '随笔',
    slug: 'essays',
    lead: '想到哪写到哪的短文，技术之外的那些话。',
    kinds: ['article'],
    layout: 'essay',
    accent: 'marigold',
    icon: 'pen',
    emptyNote: '这里放不赶时间的文字：近况、读后感和没写完的想法。',
  },
  {
    name: '技术',
    slug: 'tech',
    lead: '踩坑记录、实现笔记，偶尔夹一段演示视频。',
    kinds: ['article', 'video'],
    layout: 'tech',
    accent: 'blue',
    icon: 'terminal',
    emptyNote: '这里放代码与工程相关的内容，附带的视频会直接挂在文章里。',
  },
  {
    name: '播客',
    slug: 'podcast',
    lead: '一个人说话的节目，音频为主。',
    kinds: ['audio'],
    layout: 'podcast',
    accent: 'lavender',
    icon: 'mic',
    emptyNote: '这里放音频节目：每期一篇文章配一条音频附件，列表会显示单集时长。',
  },
  {
    name: '设计',
    slug: 'design',
    lead: '视觉相关的记录，以图为主，偶尔配视频。',
    kinds: ['image', 'video'],
    layout: 'design',
    accent: 'pink',
    icon: 'palette',
    emptyNote: '这里放设计稿、界面截图与配色笔记，封面图会直接铺成画廊。',
  },
  {
    name: '视频',
    slug: 'video',
    lead: '屏幕录制与短片，视频为主。',
    kinds: ['video'],
    layout: 'video',
    accent: 'teal',
    icon: 'play',
    emptyNote: '这里放视频作品：封面取视频的 poster，点进去就能播放。',
  },
];

/**
 * 后台「分类与标签」页可以隐藏某个分类：只是从前台导航/总览/列表里撤掉，文章还在。
 * 存的是 slug（design / life …），不是中文名 —— 中文名改一个字，存的值就失效了。
 */
export const HIDDEN_CATEGORIES: string[] = PROFILE.hiddenCategories;

/** 前台可见的分类（顺序不变）。隐藏分类的文章仍会出现在首页、标签和归档里 */
export const VISIBLE_CATEGORIES: CategoryDef[] = CATEGORIES.filter(
  (item) => !HIDDEN_CATEGORIES.includes(item.slug),
);

export const isHiddenCategory = (slug: string): boolean => HIDDEN_CATEGORIES.includes(slug);

/** 按名字取分类定义 */
export function getCategory(name: string): CategoryDef | undefined {
  return CATEGORIES.find((item) => item.name === name);
}

/** 按 slug 取分类定义（分类页路由用） */
export function getCategoryBySlug(slug: string): CategoryDef | undefined {
  return CATEGORIES.find((item) => item.slug === slug);
}

/**
 * 文章 frontmatter 写的是中文分类名，链接要的是 slug。
 * 未登记的分类（作者自己写了个新名字）回退成原名，交给 URL 编码。
 */
export function categorySlug(name: string): string {
  return getCategory(name)?.slug ?? name;
}


/**
 * 自建评论。
 *
 * 评论区由本项目的 Node 服务提供（本地默认 http://127.0.0.1:4322，
 * 也就是 `npm run admin` 起的那个进程，它同时提供 /api/comments）。
 * 上线时把 PUBLIC_COMMENTS_API 改成评论服务的公网地址再构建即可；
 * 站点本身仍然是纯静态的。
 */
export const COMMENTS = {
  api: (import.meta.env.PUBLIC_COMMENTS_API || 'http://127.0.0.1:4322').replace(/\/+$/, ''),
  /** 设为 false 可以整块关掉评论区（不影响文章） */
  enabled: (import.meta.env.PUBLIC_COMMENTS_ENABLED ?? 'true') !== 'false',
} as const;

/**
 * Giscus 配置（**已停用**，保留仅为兼容旧 .env 与文档）。
 * 现在文章页用的是上面的 COMMENTS，不再加载任何 iframe。
 */
export const GISCUS = {
  repo: import.meta.env.PUBLIC_GISCUS_REPO ?? '',
  repoId: import.meta.env.PUBLIC_GISCUS_REPO_ID ?? '',
  category: import.meta.env.PUBLIC_GISCUS_CATEGORY ?? 'Announcements',
  categoryId: import.meta.env.PUBLIC_GISCUS_CATEGORY_ID ?? '',
  /** pathname = 用当前页面路径当 GitHub Discussion 标题，天然按文章隔离 */
  mapping: (import.meta.env.PUBLIC_GISCUS_MAPPING || 'pathname') as
    | 'pathname'
    | 'specific'
    | 'number',
  /**
   * 只有当 mapping 不是 pathname 时才需要：'specific' 填讨论标题，'number' 填编号。
   * 平时留空，拿任意一条已有讨论当样例、看评论区在有数据时的样子很方便。
   */
  term: import.meta.env.PUBLIC_GISCUS_TERM ?? '',
  lang: 'zh-CN',
} as const;

export const GISCUS_READY = Boolean(
  GISCUS.repo && GISCUS.repoId && GISCUS.category && GISCUS.categoryId,
);
