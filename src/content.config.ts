import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * 文章里的「资源附件」。
 *
 * 这是为以后扩展「资源分享板块」预留的统一数据结构：
 * 图片 / 音频 / 视频 / 普通文件都走同一套字段，
 * 渲染时由 src/components/media/ 下的组件按 type 分发。
 *
 * 文件本身放在 public/media/<类型>/ 下（见 README「媒体资源」章节），
 * 这里只写路径，例如：
 *   { type: 'video', src: '/media/video/demo.mp4', poster: '/media/images/demo-poster.png' }
 */
const attachmentSchema = z.object({
  type: z.enum(['image', 'audio', 'video', 'file']),
  /** public 下的根路径，如 /media/video/demo.mp4 */
  src: z.string(),
  /** 展示标题；缺省时用文件名 */
  title: z.string().optional(),
  /** 视频/音频封面图（public 路径） */
  poster: z.string().optional(),
  /** 体积文案，如 "2.4 MB"；缺省时不显示 */
  size: z.string().optional(),
  /** 补充说明，如格式、版本号 */
  note: z.string().optional(),
});

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    /** 标题 */
    title: z.string(),
    /** 摘要，用于列表卡片、SEO description、RSS */
    description: z.string(),
    /** 封面图，public 根路径，如 /media/images/cover.png */
    cover: z.string().optional(),
    /** 封面图无障碍描述 */
    coverAlt: z.string().optional(),
    /** 分类（单篇一个分类，分类页按此聚合） */
    category: z.string(),
    /** 标签（可多个） */
    tags: z.array(z.string()).default([]),
    /**
     * 系列（专栏）标识，取值见 src/data/series.json。
     * 一个系列里的文章会串成一条阅读顺序，文章页底部给出「第 N 篇 / 共 M 篇」。
     */
    series: z.string().optional(),
    /** 在系列里的位置，从 1 开始；不写就按发布时间排在后面 */
    seriesOrder: z.number().int().positive().optional(),

    /** 发布日期 */
    pubDate: z.coerce.date(),
    /** 最后更新日期，可选 */
    updatedDate: z.coerce.date().optional(),
    /** 草稿：本地开发可见，生产构建隐藏 */
    draft: z.boolean().default(false),
    /**
     * 定时发布：草稿 + 这个开关 + 发布日期到了，后台每天到点自动转正式并构建。
     * 站点本身不读这个字段，它只是给后台看的「这篇是计划好的，别当残篇」。
     */
    scheduled: z.boolean().default(false),
    /** 是否显示目录 */
    toc: z.boolean().default(true),
    /** 文末资源附件列表 */
    attachments: z.array(attachmentSchema).default([]),
  }),
});

export const collections = { blog };
