/**
 * 节日图案（首页右上角那枚装饰）。
 *
 * 只此一份：前台由 FestivalMark.astro 直接内联，后台由 /api/festivals 带下来
 * 做清单里的小图标 —— 两边不能各画一套，不然改一个改不全。
 *
 * 画法跟站内图标一致：48 栅格、1.6 描边、圆角连接、fill="none"，
 * 需要一点体量的地方用 currentColor 低透明度铺底。颜色不写死，
 * 由调用方的 color 决定，所以节日换主题色时图案自动跟着走。
 */

const svg = (body) =>
  `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const FESTIVAL_MARKS = {
  /* 元旦：烟花 */
  firework: svg(`
    <circle cx="24" cy="24" r="3.2" fill="currentColor" fill-opacity=".9" stroke="none"/>
    <path d="M32.5 24h8M30 30l5.7 5.7M24 32.5v8M18 30l-5.7 5.7M15.5 24h-8M18 18l-5.7-5.7M24 15.5v-8M30 18l5.7-5.7"/>
    <circle cx="40.5" cy="24" r="1.5" fill="currentColor" fill-opacity=".55" stroke="none"/>
    <circle cx="35.7" cy="35.7" r="1.5" fill="currentColor" fill-opacity=".55" stroke="none"/>
    <circle cx="24" cy="40.5" r="1.5" fill="currentColor" fill-opacity=".55" stroke="none"/>
    <circle cx="12.3" cy="35.7" r="1.5" fill="currentColor" fill-opacity=".55" stroke="none"/>
    <circle cx="7.5" cy="24" r="1.5" fill="currentColor" fill-opacity=".55" stroke="none"/>
    <circle cx="12.3" cy="12.3" r="1.5" fill="currentColor" fill-opacity=".55" stroke="none"/>
    <circle cx="24" cy="7.5" r="1.5" fill="currentColor" fill-opacity=".55" stroke="none"/>
    <circle cx="35.7" cy="12.3" r="1.5" fill="currentColor" fill-opacity=".55" stroke="none"/>
  `),

  /* 春节：灯笼 */
  lantern: svg(`
    <path d="M24 8.5v3" />
    <circle cx="24" cy="7" r="1.5" />
    <path d="M19 11.5h10" />
    <ellipse cx="24" cy="24" rx="9.5" ry="11.5" fill="currentColor" fill-opacity=".14" />
    <path d="M20.6 13.4c-2.2 3-2.2 18.2 0 21.2M27.4 13.4c2.2 3 2.2 18.2 0 21.2M24 13v22" />
    <path d="M19 36.5h10" />
    <path d="M24 36.5V41" />
    <path d="M24 41l-2.4 4M24 41l2.4 4" />
  `),

  /* 平安夜 · 圣诞：雪松 */
  pine: svg(`
    <path d="M24 9.5L32.5 20H15.5z" fill="currentColor" fill-opacity=".12" />
    <path d="M24 16l10.5 12H13.5z" fill="currentColor" fill-opacity=".12" />
    <path d="M24 22.5L36.5 35.5H11.5z" fill="currentColor" fill-opacity=".12" />
    <path d="M24 35.5v5" />
    <path d="M21.6 40.5h4.8" />
    <path d="M24 4.6l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill="currentColor" fill-opacity=".7" stroke-width="1.2" />
    <circle cx="15.8" cy="15.4" r="1.2" fill="currentColor" fill-opacity=".6" stroke="none" />
    <circle cx="33.4" cy="26.6" r="1.2" fill="currentColor" fill-opacity=".6" stroke="none" />
  `),

  /* 万圣节：南瓜灯 */
  pumpkin: svg(`
    <path d="M22.4 16.4c0-2.6 1.1-4.6 3.1-4.6 1.7 0 2.5 1.5 2.2 3.2" />
    <ellipse cx="24" cy="27" rx="13" ry="10" fill="currentColor" fill-opacity=".14" />
    <path d="M24 17c-3.2 3-3.2 17 0 20M18 18.4c-2.6 3.4-2.6 14.2 0 17.6M30 18.4c2.6 3.4 2.6 14.2 0 17.6" />
    <path d="M18.4 24.6l3 .6-1.4 2.6z" fill="currentColor" fill-opacity=".75" stroke-width="1.2" />
    <path d="M29.6 24.6l-3 .6 1.4 2.6z" fill="currentColor" fill-opacity=".75" stroke-width="1.2" />
    <path d="M19.6 30.4c1.4 2 2.9 3 4.4 3s3-1 4.4-3" />
  `),

  /* 黑色星期五：购物袋 */
  bag: svg(`
    <path d="M13.5 17h21l-2.3 20.2a2.6 2.6 0 0 1-2.6 2.3H18.4a2.6 2.6 0 0 1-2.6-2.3z" fill="currentColor" fill-opacity=".12" />
    <path d="M19 20v-3.6a5 5 0 0 1 10 0V20" />
    <path d="M32.4 10.4l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="currentColor" fill-opacity=".6" stroke-width="1.2" />
  `),

  /* 618：折扣吊牌 */
  tag: svg(`
    <path d="M20.5 8.5H36a3 3 0 0 1 3 3v10.2a3 3 0 0 1-.9 2.1L25.4 36.5a3 3 0 0 1-4.2 0L11.5 26.8a3 3 0 0 1 0-4.2L18.4 9.4a3 3 0 0 1 2.1-.9z" fill="currentColor" fill-opacity=".12" />
    <circle cx="32.4" cy="15.6" r="2" />
    <path d="M21 28l7-7" />
    <circle cx="21.3" cy="21.3" r="1.5" />
    <circle cx="27.7" cy="27.7" r="1.5" />
  `),

  /* 双十一：礼物盒 */
  gift: svg(`
    <rect x="12" y="20" width="24" height="18" rx="2.4" fill="currentColor" fill-opacity=".12" />
    <rect x="10" y="14.6" width="28" height="6.6" rx="2" fill="currentColor" fill-opacity=".2" />
    <path d="M24 14.6v23.4" />
    <path d="M24 14.2c-1.6-4.2-4.8-5.6-6.7-4.2-1.9 1.4-1.1 4.8 2.1 5.4" />
    <path d="M24 14.2c1.6-4.2 4.8-5.6 6.7-4.2 1.9 1.4 1.1 4.8-2.1 5.4" />
  `),

  /* 国庆节：礼花 */
  ribbon: svg(`
    <path d="M24 9.5l3.3 7 7.7.9-5.7 5.3 1.5 7.6-6.8-3.8-6.8 3.8 1.5-7.6-5.7-5.3 7.7-.9z" fill="currentColor" fill-opacity=".16" />
    <path d="M9.5 12.5l3 3M38.5 12.5l-3 3M8.5 31l3-3M39.5 31l-3-3" />
    <circle cx="12" cy="22" r="1.3" fill="currentColor" fill-opacity=".6" stroke="none" />
    <circle cx="36" cy="22" r="1.3" fill="currentColor" fill-opacity=".6" stroke="none" />
    <circle cx="24" cy="42" r="1.3" fill="currentColor" fill-opacity=".6" stroke="none" />
  `),
};

/** 目录里的 mark 名 → svg；找不到给个中性圆点，不至于崩 */
export const markSvg = (id) =>
  FESTIVAL_MARKS[id] || svg('<circle cx="24" cy="24" r="9" fill="currentColor" fill-opacity=".18" />');
