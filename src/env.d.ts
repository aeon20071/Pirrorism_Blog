/// <reference types="astro/client" />

/**
 * 只声明构建时真正用到的那几个 Node API。
 *
 * 项目没有装 @types/node（Astro 侧只在构建时读两个 JSON，不需要整套 Node 类型），
 * 所以这里按需声明，而不是把几百 KB 的类型定义塞进依赖。
 * 见 src/lib/heat.ts：构建时读 data/views.json 与 data/comments.json。
 */
declare module 'node:fs' {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: 'utf8'): string;
}

declare module 'node:path' {
  export function join(...parts: string[]): string;
}

declare const process: { cwd(): string };

/**
 * Vidstack 是 Web Components 实现，Astro 模板里直接写 <media-player> 这类标签。
 * 这里声明一下，避免 astro check 报「未知元素」。
 */
declare namespace astroHTML.JSX {
  interface IntrinsicElements {
    'media-player': Record<string, unknown>;
    'media-provider': Record<string, unknown>;
    'media-video-layout': Record<string, unknown>;
    'media-audio-layout': Record<string, unknown>;
  }
}

interface ImportMetaEnv {
  /** Giscus：仓库，格式 用户名/仓库名 */
  readonly PUBLIC_GISCUS_REPO?: string;
  readonly PUBLIC_GISCUS_REPO_ID?: string;
  readonly PUBLIC_GISCUS_CATEGORY?: string;
  readonly PUBLIC_GISCUS_CATEGORY_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
