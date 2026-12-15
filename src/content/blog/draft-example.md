---
title: 草稿示例
description: '这是一篇草稿。设置 draft: true 后，本地开发能看到它，生产构建会自动隐藏。'
category: 随笔
cover: /media/images/poster-circles.jpg
coverAlt: 几何图形占位封面
tags: [草稿]
pubDate: 2026-09-05
draft: true
---

如果你在本地开发（`npm run dev`）里看到这篇文章，说明草稿过滤工作正常。

`npm run build` 之后，这篇文章不会出现在任何页面里，搜索索引里也不会有它。

把 frontmatter 里的 `draft: true` 删掉，它就会正常发布。
