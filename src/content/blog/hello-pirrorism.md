---
title: 你好，Pirrorism Blog
description: 这个博客的起点：为什么用 Astro + Tailwind CSS，视觉为什么选 Fluent 2，以及后面打算写些什么。
cover: /media/images/cover-hello.svg
coverAlt: Pirrorism Blog 封面
category: 随笔
tags: [Astro, Tailwind CSS, 博客]
pubDate: 2026-12-14
---

这是这个博客的第一篇文章。

## 为什么是 Astro

个人博客的需求其实很朴素：写 Markdown、构建成静态页面、扔到 GitHub 上就能访问。Astro 正好只做这件事，没有多余运行时，首屏就是纯 HTML。

更重要的一点是它的 **Content Collections** —— 文章的 frontmatter 有 schema 校验。标题、摘要、分类、标签、日期写错了，构建阶段就会报错，而不是等到线上渲染出一个空标题。

## 为什么是 Fluent 2

我想要一套「有材质感」的界面：亚克力（Acrylic）的半透明模糊、云母（Mica）的整页底色、分级的阴影和圆角。Fluent 2 官网给的是设计规范，而 `@fluentui/tokens` 给的是可以直接用的数值。

这个博客的做法是：把官方 token 全量导出成 CSS 变量，再在 Tailwind 里做一层语义化映射。于是写样式时用的是 `bg-card`、`text-fg2`、`shadow-8`、`rounded-xl` 这类名字，值全部来自官方 token，浅色和深色两套自动跟着切。

> 想看具体怎么映射的，可以看[这篇](../fluent-2-design-tokens/)。

## 后面打算写什么

- 一些技术笔记，写给自己以后查
- 折腾记录：环境配置、踩坑、版本升级
- 偶尔的资源分享：图片、音频、视频、附件

资源分享这块已经在文章里内嵌支持了，具体用法见[媒体与附件展示](../media-showcase/)。
