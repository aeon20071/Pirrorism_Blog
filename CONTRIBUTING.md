# 参与贡献

这是个人博客的源码仓库，不是通用模板。默认情况下我只按自己的节奏改；但如果你发现 Bug，或者想改一处具体的东西，欢迎按下面的方式来。

## 提之前

- 先确认问题能在最新 `main` 上复现（`git pull` 之后 `npm install` 再试）。
- 搜一下已有的 Issue，别重复提。
- 视觉问题请说明**页面 + 视口宽度 + 明暗主题**：这个项目对 Fluent 2 的尺寸和间距卡得比较死，750px 和 1440px 下是两套布局，缺了这三个信息很难定位。

## 环境

- Node.js ≥ 22.23.4、npm ≥ 9.6.5。
- 前台 `npm run dev`（`http://127.0.0.1:4321`），后台 `npm run admin`（`http://127.0.0.1:4322`），或直接用 `PirrorismLauncher.exe` 一起起。
- 环境变量照 `.env.example` 复制一份 `.env`，**不要**把 `.env` 提交上来。

## 改代码时的几条硬约定

1. **样式必须对得上 Fluent 2**：颜色、圆角、阴影、动效时长都从 `src/styles/fluent-tokens.css` 里的 `--color*` / `--borderRadius*` / `--shadow*` / `--duration*` 取，不要手写十六进制色值或 `0.3s`。
2. **站内链接一律走 `url()`**（`src/lib/url.ts`）：全站 URL 以 `/` 结尾，手写路径会在 `base` 变化时断掉。
3. **不要引入 UI 框架**（React / Vue / Svelte）和动画库：交互都是原生脚本 + `IntersectionObserver`，加进来会让首屏体积翻倍。
4. **新增交互先想无 JS 的情况**：能服务端渲染的不要放到客户端，媒体一律给 `<noscript>` 兜底。
5. **改动完自己跑一遍**：

   ```bash
   npm run check     # Astro + TS 类型检查，必须 0 errors
   npm run build     # 会顺带跑 Pagefind 索引
   ```

6. **版本号不要手动改**：用 `node scripts/version.mjs patch|minor`，规则见 README「版本号规则」。

## 提交信息

沿用现有的前缀：`feat:` 新功能、`fix:` 修复、`style:` 纯样式、`docs:` 文档、`chore:` 发版与杂项。标题写清做了什么，正文可以说为什么；一次提交只做一件事。

## PR

从自己的 fork 开分支，PR 描述里勾一遍模板里的自测项。视觉改动附改动前后截图。CI 会跑 `check` + `build`，红着不会合。

## 许可

提交代码即表示同意按仓库的 [MIT 许可](LICENSE) 授权。文章正文、图片、音频不在此列，版权仍归作者。
