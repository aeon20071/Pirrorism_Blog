---
title: 媒体与附件展示
description: 这篇文章演示博客支持的四种资源类型：图片、音频、视频、普通文件。附件写在 frontmatter 里，渲染时自动分发给对应组件。
cover: /media/images/cover-media.svg
coverAlt: 图片、音频、视频、附件
category: 设计
tags: [Video.js, Astro, 资源分享]
pubDate: 2026-10-30
attachments:
  - type: video
    src: /media/video/demo.mp4
    title: 演示视频（测试图案 + 440Hz 正弦音）
    poster: /media/images/demo-poster.svg
    size: 584 KB
    note: 1280×720 · 6 秒
  - type: audio
    src: /media/audio/demo.mp3
    title: 演示音频（440Hz 正弦音）
    size: 33 KB
    note: 8 秒
  - type: image
    src: /media/images/demo-photo.svg
    title: 演示图片
    note: SVG 矢量图
  - type: file
    src: /media/files/sample.pdf
    title: sample.pdf
    size: 728 B
    note: PDF 文档
---

这篇文章的正文很短，重点在**页面底部的「资源附件」区块**。四种类型都放了一份，你可以直接点播放、点下载。

## 附件是怎么组织的

文件放在 `public/media/` 下，按类型分目录：

```text
public/media/
├── images/   封面、插图
├── video/    mp4 / webm
├── audio/    mp3 / m4a
└── files/    任意格式的下载文件
```

文章在 frontmatter 里用 `attachments` 数组描述它们：

```yaml
attachments:
  - type: video
    src: /media/video/demo.mp4
    title: 演示视频
    poster: /media/images/demo-poster.svg
    size: 584 KB
    note: 1280×720 · 6 秒
```

`type` 决定用哪个组件渲染：`video` / `audio` 走 Video.js 10 播放器，`image` 渲染成带说明的图，`file` 只给下载卡片。字段定义在 `src/content.config.ts`，写错类型构建会直接报错。

## 在正文里内嵌媒体

除了文末的附件区块，正文里也可以直接放媒体。

图片用标准 Markdown 语法就行：

```markdown
![风景](/media/images/demo-photo.svg)
```

音视频直接写原生标签，样式由 `prose.css` 统一处理：

```html
<video src="/media/video/demo.mp4" poster="/media/images/demo-poster.svg" controls></video>
<audio src="/media/audio/demo.mp3" controls></audio>
```

## 以后想做成独立的资源板块

现在的结构已经为扩展留好了口子：

1. `attachments` 的 schema 集中在 `src/content.config.ts`，加字段只改一处
2. 类型分发集中在 `src/components/media/AttachmentList.astro`，加新类型加一个分支
3. 想做独立的 `/resources/` 页面，新建一个内容集合（`src/content/resources/`），
   复用 `media/` 下现有的组件即可

播放器封装在 `VideoPlayer.astro` / `AudioPlayer.astro` 两个文件里，用的是 Video.js 10（Web Components 版）。播放器主题通过 `src/styles/player.css` 映射到 Fluent 2 token。以后要换播放器，只动这两个文件，文章里的 `attachments` 数据不用改。
