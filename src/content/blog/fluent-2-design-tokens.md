---
title: Fluent 2 设计系统是怎么落到代码里的
description: 从官方 token 到 Tailwind 工具类：这个博客的样式分四层，以及 Acrylic / Mica、圆角、阴影、字体阶梯分别取了哪些值。
cover: /media/images/cover-fluent.svg
coverAlt: Fluent 2 设计变量示意图
category: 技术
tags: [Fluent 2, Tailwind CSS, 设计系统]
series: fluent-redesign
seriesOrder: 2
pubDate: 2026-12-02
updatedDate: 2026-12-14
---

[Fluent 2](https://fluent2.microsoft.design/) 的设计规范在官网上是一套图和说明，真正能直接用的数值在 `@fluentui/tokens` 这个包里。这个博客的样式就是从那个包导出来的。

## 样式分四层

```text
fluent-tokens.css   原始 token：--colorNeutralBackground1、--shadow8 …
theme.css           语义映射：--color-canvas、--shadow-8 …
base.css            页面基础样式 + Acrylic / Mica 材质
prose.css           Markdown 正文排版
```

第一层保持官方命名（camelCase），不改一个字符，方便和官方文档、Figma 插件对照。第二层起一个短名字，写起来省事：

| 工具类 | 官方 token |
| --- | --- |
| `bg-canvas` | `--colorNeutralBackground1` |
| `bg-card` | `--colorNeutralCardBackground` |
| `text-fg1` / `text-fg2` / `text-fg3` | `--colorNeutralForeground1/2/3` |
| `border-stroke1` | `--colorNeutralStroke1` |
| `rounded-xl` | `--borderRadiusXLarge`（8px） |
| `shadow-8` | `--shadow8` |
| `text-body1` | `--fontSizeBase300`（14px / 20px） |

映射用的是 `@theme inline`，工具类会直接输出 `var(--colorNeutralBackground1)`，而不是再包一层自定义属性。这样 `<html class="dark">` 切换时值能正确跟着变。

## 材质

**Mica** 是整页背景：底色 + 三个很淡的径向光晕（品牌蓝、薰衣草、青）+ 3% 的噪点。固定在视口最底层。

**Acrylic** 是叠在 Mica 之上的半透明层：

```css
.acrylic {
  background-color: var(--colorNeutralBackgroundAlpha2);
  backdrop-filter: blur(30px) saturate(1.25);
}
```

导航栏、搜索弹窗都用它。必须叠在有内容的背景上才看得出效果 —— 这也是为什么页面里要有一层 Mica。

## 圆角与阴影

圆角直接沿用官方阶梯：`2px` 小控件、`4px` 按钮、`6px` 标签、`8px` 卡片、`12px` 浮层、`16px` 对话框。

阴影是「环境光 + 主光」两层叠加，所以看起来比单层 box-shadow 柔和：

```css
--shadow8: 0 0 2px rgba(0, 0, 0, 0.12), 0 4px 8px rgba(0, 0, 0, 0.14);
```

卡片静止态用 `shadow-2`，悬浮时抬到 `shadow-8` 并上移 2px。

## 一个坑

Astro 7 升到 Vite 8 之后，CSS 压缩会按目标浏览器裁掉「多余」的厂商前缀，`-webkit-backdrop-filter` 会被删掉，Safari 上的 Acrylic 直接失效。所以 `astro.config.mjs` 里把 `cssTarget` 压低到了 Safari 15。

另外官方 `--fontFamilyBase` 只有西文字体，中文会掉到系统默认衬线体，所以在 `theme.css` 里补了一段中文回退。
