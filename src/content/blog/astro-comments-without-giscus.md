---
title: 把 giscus 换掉：自建评论区的一次完整迁移
description: giscus 的样式被 iframe 锁死、国内加载又慢，于是用 Node 加文件存储写了一套评论区：验证码、审核、地区与设备识别、楼中楼，全部自己控。
cover: /media/images/desk-code.jpg
coverAlt: 夜间书桌上的笔记本与代码
category: 技术
tags: [Astro, Node, 评论系统, Fluent 2]
pubDate: 2026-12-13
attachments:
  - type: video
    src: /media/video/ui-walkthrough.mp4
    title: 评论区浅色 / 深色走查
    poster: /media/images/ui-light.jpg
    size: 950 KB
    note: 1280×720 · 11 秒 · 静音
---

评论区的第一版用的是 giscus。

它确实省事：仓库开 Discussions，贴两行配置，评论区就有了。但用久了问题很明显——样式被锁在 iframe 里，主题 CSS 要靠 `:not(#gsc)` 抬权重去覆盖；国内访问 GitHub 本来就不稳，加载慢的时候页面底部会先出现一片空白，再慢慢长出几条线。

所以这周把它整个换掉了。

## 目标先写清楚

需求其实不复杂：

1. 访客填昵称、邮箱、验证码就能发，不需要任何第三方账号
2. 评论要带 IP 地区和发送设备，方便判断是不是同一台机器在刷
3. 后台能自动通过，也能切成人工审核
4. 支持回复（楼中楼）、删除、标记垃圾

## 数据就放在一个 JSON 里

博客是静态站，评论量也不会大到需要数据库。于是一条评论一个对象，全部落在 `data/comments.json`：

```json
{
  "id": "b1f0c4a2",
  "postSlug": "/posts/astro-comments-without-giscus",
  "parentId": null,
  "name": "林深",
  "email": "linshen@foxmail.com",
  "content": "这套楼中楼比一层层卡片舒服。",
  "createdAt": "2026-12-13T14:22:09.000Z",
  "status": "approved",
  "isAdmin": false,
  "ip": "203.0.113.*",
  "region": "中国",
  "device": { "browser": "Chrome 139", "os": "Windows", "form": "桌面" }
}
```

写入用「临时文件 + rename」，避免写到一半进程被杀导致文件截断。启动时如果 JSON 解析失败，就把坏文件改名留档，再重建一个空库——宁可丢历史，也不能让服务起不来。

## 验证码不做图片

图片验证码要引依赖、要存 session，还得考虑无障碍。这里用的是算术题加 HMAC 签名：

```js
const token = `${id}.${exp}.${sign(`${id}|${answer}|${exp}`)}`;
```

服务端只发题目和 token，不发答案。提交时把用户填的数字代回去重算签名，对得上才放行，5 分钟过期。整个过程无状态，重启服务也不影响还没提交的题目。

蜜罐字段是另一道保险：表单里藏一个 `hp` 输入框，真人看不见，脚本会填。填了就静默丢弃，返回「已收到」，让它以为成功了。

## 地区和设备

地区优先读 CDN 给的国家码请求头：

```js
const country = req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'];
```

本机请求直接标成「本机」；没有请求头又没有配 Geo API 的时候显示「未知地区」，不硬猜。

IP 不存原文，只存掩码后的 `/24`（IPv6 取前三段）和一段哈希。设备从 UA 里解析浏览器主版本、系统和形态，够用，也不至于把指纹存下来。

## 审核的两种模式

`data/comments.config.json` 里只有一个字段：

```json
{ "moderation": "manual", "allowSite": true }
```

- `manual`：新评论先 `pending`，后台点通过才出现在前台
- `auto`：没命中垃圾规则的直接 `approved`

垃圾规则很土但有效：命中词表、链接超过 3 个、全是符号没有字母数字、内容过短。命中的统一进 `spam`，不打扰访客，也不占待审列表。

限流按 `ipHash` 做：同一来源 1 分钟最多 1 条、10 分钟最多 3 条。个人博客的量级，这个阈值够挡住脚本，也不会误伤正常讨论。

## 前台的样子

前台组件换了，但阅读体验没变：标题行保留评论数，右下角仍是那个浮动按钮，点一下跳到评论区，再点一下回到刚才读到的位置。

这次把楼层做轻了：外层是分区，里面一张卡片装表单和列表；每条评论是更亮一层的白卡，回复只用一条竖线缩进，不套第二层卡片。深色下也一样，靠底色差和描边分层，不堆分割线。

表单只留三列：昵称、邮箱、网址（手机上网址会收起）。验证码和提交按钮在同一行，输入框下面实时显示字数。

## 还没做的

- 邮件通知：有人回复时给被回复的人发一封信，需要 SMTP，暂时没接
- 编辑：发出去就不能改，只能删了重发
- 迁移：老的 giscus 评论还在 GitHub Discussions 里，没导过来

评论数据在本地文件里，部署到有持久磁盘的机器上就能用；如果以后上 Serverless，把 `comments.mjs` 里的读写换成数据库即可，接口不用动。
