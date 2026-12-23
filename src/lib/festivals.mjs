/**
 * 节日主题目录 + 日期解析（构建脚本、后台、前台运行时共用同一份口径）。
 *
 * 为什么放在运行时 JSON 而不是构建时定死：
 *   节日是「按当天日期」生效的，跨年、换天都不能要求重新构建。所以这里只负责
 *   把「节日目录 + 开关状态」编译成一份 /brand/festival.json，前台加载后自己
 *   按本地日期判断命中哪个节日，再接管主题色、右上角图案和天气特效。
 *
 * 日期分两类：
 *   - annual：每年固定的 MM-DD 区间，可跨年（元旦写成 12-31 → 01-01）；
 *   - windows：按年变化的 ISO 区间。春节没有公历规律，用一张 2025–2045 的
 *     春节日期表推除夕；黑色星期五是 11 月第 4 个星期五，直接算。
 *
 * 配色取自 Fluent 2 调色板里明度接近品牌色（#0f6cbd，L≈40%）的几档，
 * 色阶仍然走 brand-core.mjs 的算法，和站点主题色是同一套台阶。
 */
import { brandCss, brandMetaColors, normalizeHex } from './brand-core.mjs';

const pad = (n) => String(n).padStart(2, '0');
const localISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = (s) => new Date(`${s}T00:00:00Z`);
const utcISO = (d) => d.toISOString().slice(0, 10);

/** 正月初一的公历日期，2025–2045；表外的年份就不自动换春节主题，等表补上 */
const SPRING_FESTIVAL = [
  '2025-01-29',
  '2026-02-17',
  '2027-02-06',
  '2028-01-26',
  '2029-02-13',
  '2030-02-03',
  '2031-01-23',
  '2032-02-11',
  '2033-01-31',
  '2034-02-19',
  '2035-02-08',
  '2036-01-28',
  '2037-02-15',
  '2038-02-04',
  '2039-01-24',
  '2040-02-12',
  '2041-02-01',
  '2042-01-22',
  '2043-02-10',
  '2044-01-30',
  '2045-02-17',
];

const shiftDays = (isoDate, days) => {
  const d = parseISO(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return utcISO(d);
};

/** 11 月的第 4 个星期五（美国感恩节次日，黑色星期五） */
const blackFriday = (year) => {
  const nov1 = new Date(Date.UTC(year, 10, 1));
  const offset = (5 - nov1.getUTCDay() + 7) % 7; // 5 = Friday
  return utcISO(new Date(Date.UTC(year, 10, 1 + offset + 21)));
};

/** 春节按「假期」算：除夕（正月初一前一天）到正月初六，一共七天 */
const springWindows = () =>
  SPRING_FESTIVAL.map((cny) => [shiftDays(cny, -1), shiftDays(cny, 5)]);

const blackFridayWindows = () => {
  const years = new Set(SPRING_FESTIVAL.map((d) => Number(d.slice(0, 4))));
  const now = new Date().getFullYear();
  for (let y = now - 1; y <= now + 8; y += 1) years.add(y);
  return [...years].sort().map((y) => {
    const day = blackFriday(y);
    return [day, day];
  });
};

/** 特效只有这三种：不下、下雪、下雨。新增特效要同时改前台 FestivalLayer */
export const FESTIVAL_EFFECTS = ['snow', 'rain', 'none'];
export const FESTIVAL_MODES = ['auto', 'off', 'fixed'];

/**
 * 节日目录本体。顺序即优先级：同一天命中多个时取靠前的。
 * 想加节日，往这里加一项就够 —— 后台清单、前台特效都按这份目录走。
 */
export const FESTIVALS = [
  {
    id: 'newyear',
    name: '元旦',
    note: '跨年的一夜，雪和烟花。',
    dates: '12-31 – 01-01',
    color: '#4f52b2',
    effect: 'snow',
    mark: 'firework',
    annual: [['12-31', '01-01']],
  },
  {
    id: 'spring',
    name: '春节',
    note: '除夕到初一，红灯笼，下着雪。',
    dates: '除夕 – 正月初一',
    color: '#c50f1f',
    effect: 'snow',
    mark: 'lantern',
    windows: springWindows,
  },
  {
    id: 'christmas',
    name: '平安夜 · 圣诞',
    note: '一年里最安静的两天，松绿、雪松和雪。',
    dates: '12-24 – 12-25',
    color: '#107c10',
    effect: 'snow',
    mark: 'pine',
    annual: [['12-24', '12-25']],
  },
  {
    id: 'halloween',
    name: '万圣节',
    note: '南瓜、雨夜，橘色的一晚。',
    dates: '10-31',
    color: '#ca5010',
    effect: 'rain',
    mark: 'pumpkin',
    annual: [['10-31', '10-31']],
  },
  {
    id: 'sale',
    name: '购物季',
    note: '618、双十一、黑五，一年三场大促并成同一个主题。',
    dates: '06-16 – 06-18 · 11-09 – 11-11 · 11 月第 4 个星期五',
    color: '#e3008c',
    effect: 'none',
    mark: 'bag',
    /* 618 与双十一按 MM-DD 每年重复，黑五没有公历规律，走按年算好的窗口 */
    annual: [
      ['06-16', '06-18'],
      ['11-09', '11-11'],
    ],
    windows: blackFridayWindows,
  },
  {
    id: 'national',
    name: '国庆节',
    note: '七天假期，正红，礼花。',
    dates: '10-01 – 10-07',
    color: '#a4262c',
    effect: 'none',
    mark: 'ribbon',
    annual: [['10-01', '10-07']],
  },
];

/** 后台写进 src/data/festivals.json 的形状；缺字段一律按默认补齐 */
export function normalizeConfig(raw = {}) {
  const overrides = {};
  for (const [id, value] of Object.entries(raw.overrides || {})) {
    if (!value || typeof value !== 'object') continue;
    if (!FESTIVALS.some((festival) => festival.id === id)) continue;
    overrides[id] = {
      enabled: value.enabled !== false,
      ...(value.color ? { color: normalizeHex(value.color) } : {}),
      ...(FESTIVAL_EFFECTS.includes(value.effect) ? { effect: value.effect } : {}),
    };
  }
  return {
    enabled: raw.enabled !== false,
    mode: FESTIVAL_MODES.includes(raw.mode) ? raw.mode : 'auto',
    fixed: FESTIVALS.some((f) => f.id === raw.fixed) ? raw.fixed : FESTIVALS[0].id,
    overrides,
  };
}

/** MM-DD 区间命中，允许跨年（start > end 时按「或」判断） */
const inAnnual = (md, [start, end]) => (start <= end ? md >= start && md <= end : md >= start || md <= end);

/** 某个节日在指定日期是否生效（只看日期，不看总开关） */
export function matchFestival(item, date = new Date()) {
  const isoDate = localISO(date);
  const md = isoDate.slice(5);
  if ((item.annual || []).some((range) => inAnnual(md, range))) return true;
  return (item.windows || []).some(([from, to]) => isoDate >= from && isoDate <= to);
}

/** 目录 + 配置 → 运行时 JSON（每个节日的色阶在这里一次算好，浏览器不再算一遍） */
export function buildFestivalPayload(rawConfig = {}, { now = new Date() } = {}) {
  const config = normalizeConfig(rawConfig);
  const catalog = FESTIVALS.map((festival) => {
    const override = config.overrides[festival.id] || {};
    const color = normalizeHex(override.color || festival.color);
    return {
      id: festival.id,
      name: festival.name,
      note: festival.note,
      dates: festival.dates,
      color,
      effect: override.effect || festival.effect,
      mark: festival.mark,
      enabled: festival.enabled !== false && override.enabled !== false,
      annual: festival.annual || [],
      windows: typeof festival.windows === 'function' ? festival.windows() : [],
      css: brandCss(color, { force: true }),
      meta: brandMetaColors(color),
    };
  });

  return {
    enabled: config.enabled,
    mode: config.mode,
    fixed: config.fixed,
    catalog,
    generatedAt: now.toISOString(),
  };
}

/** 今天该用哪个节日；返回 null 表示按普通主题走 */
export function resolveFestival(payload, date = new Date()) {
  if (!payload || payload.enabled === false || payload.mode === 'off') return null;
  const catalog = payload.catalog || [];
  if (payload.mode === 'fixed') {
    const hit = catalog.find((item) => item.id === payload.fixed);
    return hit && hit.enabled ? hit : null;
  }
  return catalog.find((item) => item.enabled && matchFestival(item, date)) || null;
}

/** 下一次命中是哪天（后台状态卡用），370 天内找不到就给 null */
export function nextOccurrence(item, from = new Date()) {
  for (let i = 0; i <= 370; i += 1) {
    const day = new Date(from);
    day.setDate(day.getDate() + i);
    if (matchFestival(item, day)) return localISO(day);
  }
  return null;
}
