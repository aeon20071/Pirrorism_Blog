/**
 * 后台这边对「站点主题色」的读写。
 *
 * 三件事：
 *   1. 给后台自己的界面算一份实时品牌色阶（/assets/brand-theme.css，不缓存），
 *      所以后台改完颜色，刷新或直接换 stylesheet 就能看到，不用重启；
 *   2. 保存主题色时重写 public/brand/theme.json —— 前台加载后对一下这份文件，
 *      颜色不同就换掉注入的色阶，于是「改完 → 刷新前台」就生效，不必重新构建；
 *   3. dist/ 已经构建过的话顺手写一份，preview 也不会还是旧色。
 *
 * 色阶算法不在这里：统一走 src/lib/brand-core.mjs，前台/后台/脚本同一份。
 */
import { existsSync, mkdirSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

import { brandCss, brandMetaColors, brandRamp, normalizeHex } from '../../src/lib/brand-core.mjs';
import { paths } from './env.mjs';

const targetFiles = () => {
  const files = [join(paths.root, 'public', 'brand', 'theme.json')];
  if (existsSync(join(paths.root, 'dist'))) {
    files.push(join(paths.root, 'dist', 'brand', 'theme.json'));
  }
  return files;
};

/** 后台 stylesheet 的内容；默认色返回一段注释（官方色阶不用覆盖） */
export function themeCss(hex) {
  const themeColor = normalizeHex(hex);
  const css = brandCss(themeColor);
  return css || `/* 站点主题色 ${themeColor}：使用 fluent-tokens 的官方色阶 */\n`;
}

/**
 * 写运行时色板。themeColor 省略时按传给它的值算；调用方负责传「已保存」的颜色。
 * 返回写到的文件列表，方便日志/接口回显。
 */
export async function writeThemeRuntime(themeColor) {
  const hex = normalizeHex(themeColor);
  const payload = {
    themeColor: hex,
    css: brandCss(hex),
    meta: brandMetaColors(hex),
    ramp: brandRamp(hex),
    generatedAt: new Date().toISOString(),
  };
  const body = `${JSON.stringify(payload, null, 2)}\n`;
  const written = [];
  for (const file of targetFiles()) {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, body, 'utf8');
    await rename(tmp, file);
    written.push(relative(paths.root, file).split(sep).join('/'));
  }
  return { themeColor: hex, files: written };
}
