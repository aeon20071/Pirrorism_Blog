/**
 * 后台这边对「节日主题」的读写。
 *
 * 和 theme.mjs 一样的分工：
 *   - 配置的唯一真相是 src/data/festivals.json（开总开关、三态模式、固定节日、
 *     单节日开关与配色）；
 *   - 保存时重写 public/brand/festival.json，前台刷新就换主题，不用重新构建；
 *   - 已经构建过 dist/ 的话顺手写一份，preview 也能看到效果。
 *
 * 日期解析与目录都在 src/lib/festivals.mjs，后台不另立一套。
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

import {
  buildFestivalPayload,
  nextOccurrence,
  normalizeConfig,
  resolveFestival,
} from '../../src/lib/festivals.mjs';
import { markSvg } from '../../src/lib/festival-marks.mjs';
import { paths } from './env.mjs';

const configFile = () => join(paths.root, 'src', 'data', 'festivals.json');

const targetFiles = () => {
  const files = [join(paths.root, 'public', 'brand', 'festival.json')];
  if (existsSync(join(paths.root, 'dist'))) {
    files.push(join(paths.root, 'dist', 'brand', 'festival.json'));
  }
  return files;
};

/** 读配置；文件缺失或写坏了都按默认（开启、跟随日期）走，不让后台崩 */
export function readFestivalConfig() {
  try {
    return normalizeConfig(JSON.parse(readFileSync(configFile(), 'utf8')));
  } catch {
    return normalizeConfig({});
  }
}

/** 写运行时目录。返回写到的文件列表，接口回显用 */
export async function writeFestivalRuntime(config = readFestivalConfig()) {
  const payload = buildFestivalPayload(config);
  const body = `${JSON.stringify(payload, null, 2)}\n`;
  const written = [];
  for (const file of targetFiles()) {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, body, 'utf8');
    await rename(tmp, file);
    written.push(relative(paths.root, file).split(sep).join('/'));
  }
  return written;
}

/** 保存配置：先落配置文件，再重发运行时 JSON */
export async function saveFestivalConfig(patch = {}) {
  const current = readFestivalConfig();
  const next = normalizeConfig({
    enabled: patch.enabled === undefined ? current.enabled : patch.enabled,
    mode: patch.mode || current.mode,
    fixed: patch.fixed || current.fixed,
    overrides: patch.overrides || current.overrides,
  });
  const file = configFile();
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  await rename(tmp, file);
  const files = await writeFestivalRuntime(next);
  return { config: next, files };
}

const localISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * 后台「节日」页要的全部数据：
 * 今天的日期与命中结果、三态设置、以及带图案和下一次日期的目录。
 * css（每个节日那份色阶）只在运行时 JSON 里，不回传给界面。
 */
export function festivalOverview(now = new Date()) {
  const config = readFestivalConfig();
  const payload = buildFestivalPayload(config, { now });
  const active = resolveFestival(payload, now);
  return {
    today: localISO(now),
    enabled: config.enabled,
    mode: config.mode,
    fixed: config.fixed,
    active: active
      ? {
          id: active.id,
          name: active.name,
          color: active.color,
          effect: active.effect,
          mark: active.mark,
        }
      : null,
    catalog: payload.catalog.map((item) => ({
      id: item.id,
      name: item.name,
      note: item.note,
      dates: item.dates,
      color: item.color,
      effect: item.effect,
      mark: item.mark,
      markSvg: markSvg(item.mark),
      enabled: item.enabled,
      next: nextOccurrence(item, now),
    })),
  };
}
