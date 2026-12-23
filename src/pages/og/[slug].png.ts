/**
 * 分享卡（Open Graph 图），构建期渲染成 1200×630 的 PNG。
 *
 * 为什么不用现成的封面图：文章封面是 4K 界面截图，缩到社交平台的小卡片里
 * 只剩一片糊。分享出去的第一触点应该是一张「标题可读」的卡：
 * 站点标识 + 分类 + 标题 + 一句摘要 + 作者与阅读时长。
 *
 * 技术选择：sharp 把 SVG 光栅化。不引 satori —— 它要额外带字体文件，
 * 而 sharp 的 SVG 走系统字体，中文直接能用（Windows 上是微软雅黑）。
 * 代价是文字排版得自己算宽度换行，所以下面有一个按字符估算宽度的 wrap()。
 *
 * 颜色：分类强调色为底；如果构建这天正好命中节日，就用节日色（和前台一致）。
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { SITE, getCategory } from '@/config';
import { getPosts, type Post } from '@/lib/posts';
import { formatDate, readingMinutes } from '@/lib/format';
import { buildFestivalPayload, resolveFestival } from '@/lib/festivals.mjs';
import festivalConfig from '@/data/festivals.json';

/** 分类强调色：取 fluent-tokens 里对应组的 60 号色，保证和页面上看到的一致 */
const ACCENT: Record<string, string> = {
  blue: '#0f6cbd',
  lavender: '#7160b8',
  pink: '#c2397f',
  marigold: '#a86b00',
  teal: '#0f7a76',
};

const W = 1200;
const H = 630;
const PAD = 64;
const FONT = 'Segoe UI, Microsoft YaHei UI, Microsoft YaHei, Noto Sans SC, sans-serif';

const esc = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/**
 * 估算一段文字的排版宽度（以 em 为单位）。
 * 中文/全角按 1，大写字母 0.64，小写与数字 0.56，标点 0.3 —— 够用来决定在哪断行。
 */
const emWidth = (text: string) => {
  let sum = 0;
  for (const ch of text) {
    if (/[\u2e80-\u9fff\uff00-\uffef\u3000-\u303f]/.test(ch)) sum += 1;
    else if (/[A-Z]/.test(ch)) sum += 0.64;
    else if (/[a-z0-9]/.test(ch)) sum += 0.56;
    else if (ch === ' ') sum += 0.3;
    else sum += 0.42;
  }
  return sum;
};

/**
 * 按宽度断行，最多 maxLines 行；超出的部分截断并补省略号。
 * 英文尽量在空格处断，中文逐字断。
 */
function wrap(text: string, fontSize: number, maxWidth: number, maxLines: number): string[] {
  const limit = maxWidth / fontSize;
  const chars = [...text.replace(/\s+/g, ' ').trim()];
  const lines: string[] = [];
  let line = '';
  let width = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    const w = emWidth(ch);
    if (width + w > limit) {
      /* 英文单词不从中间劈开：回退到最近一个空格 */
      const space = line.lastIndexOf(' ');
      if (space > 0 && /[a-zA-Z0-9]/.test(ch)) {
        const tail = line.slice(space + 1);
        line = line.slice(0, space);
        lines.push(line);
        line = tail + ch;
        width = emWidth(line);
      } else {
        lines.push(line);
        line = ch;
        width = w;
      }
      if (lines.length === maxLines) break;
    } else {
      line += ch;
      width += w;
    }
  }

  if (lines.length < maxLines && line) lines.push(line);

  /* 还有剩：最后一行补省略号（先腾出两个字符的位置） */
  const consumed = lines.join('').length;
  if (consumed < chars.length) {
    const tail = lines[maxLines - 1] ?? '';
    lines[maxLines - 1] = `${[...tail].slice(0, Math.max(1, [...tail].length - 1)).join('')}…`;
  }

  return lines.slice(0, maxLines);
}

/** 品牌图标转 data URI，SVG 里可以直接嵌 */
const brandIcon = (() => {
  try {
    const buf = readFileSync(join(process.cwd(), 'public', 'brand', 'icon-192.png'));
    return `data:image/png;base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
})();

/** 今天命中的节日（没有就 null），用来给卡片换色 */
const festival = (() => {
  try {
    const payload = buildFestivalPayload(festivalConfig, { now: new Date() });
    return resolveFestival(payload, new Date());
  } catch {
    return null;
  }
})();

interface CardInput {
  title: string;
  description: string;
  category: string;
  accent: string;
  meta: string;
  url: string;
  badge: string;
}

function renderSvg(card: CardInput): string {
  const accent = card.accent;
  /* 标题控制在 862px 内：右边要留给那三块装饰板，压到边会撞在一起 */
  const titleLines = wrap(card.title, 56, 862, 2);
  const titleTop = 268;
  const lineHeight = 74;
  const descLines = wrap(card.description, 25, W - PAD * 2 - 60, 2);

  const pillTextWidth = emWidth(card.badge) * 22;
  const pillWidth = Math.round(pillTextWidth + 40);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#f1f5fb"/>
    </linearGradient>
    <linearGradient id="tint" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0.03"/>
    </linearGradient>
    <clipPath id="clip"><rect width="${W}" height="${H}"/></clipPath>
  </defs>

  <g clip-path="url(#clip)">
    <rect width="${W}" height="${H}" fill="url(#bg)"/>

    <!-- 右上角的「层叠板」：首页 hero 的那三块玻璃片，这里换成强调色的淡影 -->
    <g opacity="0.8">
      <rect x="952" y="58" width="212" height="212" rx="48" fill="url(#tint)" transform="rotate(12 1058 164)"/>
      <rect x="1008" y="150" width="168" height="168" rx="38" fill="${accent}" opacity="0.10" transform="rotate(-8 1092 234)"/>
      <rect x="928" y="252" width="146" height="146" rx="32" fill="${accent}" opacity="0.06" transform="rotate(18 1001 325)"/>
    </g>

    <!-- 品牌 -->
    ${brandIcon ? `<image x="${PAD}" y="${PAD}" width="52" height="52" href="${brandIcon}"/>` : ''}
    <text x="${PAD + 66}" y="${PAD + 34}" font-family="${FONT}" font-size="27" font-weight="600" fill="#101418">${esc(SITE.title)}</text>

    <!-- 分类 / 节日 胶囊 -->
    <g transform="translate(${PAD} ${PAD + 92})">
      <rect width="${pillWidth}" height="40" rx="20" fill="${accent}" fill-opacity="0.12"/>
      <text x="${pillWidth / 2}" y="${27}" text-anchor="middle" font-family="${FONT}" font-size="21" font-weight="600" fill="${accent}">${esc(card.badge)}</text>
    </g>

    <!-- 标题 -->
    ${titleLines
      .map(
        (line, index) =>
          `<text x="${PAD}" y="${titleTop + index * lineHeight}" font-family="${FONT}" font-size="60" font-weight="600" letter-spacing="-0.5" fill="#0d1216">${esc(line)}</text>`,
      )
      .join('\n    ')}

    <!-- 摘要 -->
    ${descLines
      .map(
        (line, index) =>
          `<text x="${PAD}" y="${titleTop + titleLines.length * lineHeight + 26 + index * 38}" font-family="${FONT}" font-size="26" fill="#4a5563">${esc(line)}</text>`,
      )
      .join('\n    ')}

    <!-- 分隔线 + 页脚 -->
    <line x1="${PAD}" y1="${H - 108}" x2="${W - PAD}" y2="${H - 108}" stroke="#e2e7ef" stroke-width="1"/>
    <text x="${PAD}" y="${H - 62}" font-family="${FONT}" font-size="22" fill="#6b7684">${esc(card.meta)}</text>
    <text x="${W - PAD}" y="${H - 62}" text-anchor="end" font-family="${FONT}" font-size="22" fill="#6b7684">${esc(card.url)}</text>
  </g>
</svg>`;
}

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getPosts();
  return [
    /* 站点默认卡：首页、分类、标签、关于等所有非文章页共用 */
    { params: { slug: 'default' }, props: { kind: 'site' as const } },
    ...posts.map((post) => ({ params: { slug: post.id }, props: { kind: 'post' as const, post } })),
  ];
};

export const GET: APIRoute = async ({ props, site }) => {
  const origin = site ?? new URL('https://example.com');
  const host = origin.host.replace(/^www\./, '');

  let input: CardInput;
  if (props.kind === 'post') {
    const post = props.post as Post;
    const def = getCategory(post.data.category);
    input = {
      title: post.data.title,
      description: post.data.description,
      category: post.data.category,
      accent: festival?.color ?? ACCENT[def?.accent ?? 'blue'] ?? ACCENT.blue!,
      badge: festival ? `${post.data.category} · ${festival.name}` : post.data.category,
      meta: `${SITE.author} · ${formatDate(post.data.pubDate)} · 阅读约 ${readingMinutes(post.body)} 分钟`,
      url: host,
    };
  } else {
    input = {
      /* 站点卡不重复副标题：标题就是站名，副标题交给下面那行摘要 */
      title: SITE.title,
      description: SITE.tagline,
      category: '',
      accent: festival?.color ?? ACCENT.blue!,
      badge: festival ? `节日主题 · ${festival.name}` : '个人博客',
      meta: `${SITE.author} · ${SITE.location}`,
      url: host,
    };
  }

  const svg = renderSvg(input);
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
