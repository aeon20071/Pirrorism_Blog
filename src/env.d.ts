/// <reference types="astro/client" />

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
