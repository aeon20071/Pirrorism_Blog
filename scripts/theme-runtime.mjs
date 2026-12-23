/**
 * 把站点主题色算成一份运行时色板，写到 public/brand/theme.json。
 *
 * 页面里已经内联了一份构建时的品牌色阶（首屏不闪），这份 JSON 是给
 * 「改了主题色但不想重新构建」用的：前台加载后异步取它，颜色不一样就
 * 换掉注入的 <style>，刷新即生效。后台保存主题色时也会写同一份文件
 * （见 admin/server.mjs），所以两条路径的结果一致。
 *
 * 由 package.json 的 predev / prebuild 调用，也可以手动 node scripts/theme-runtime.mjs。
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { brandCss, brandMetaColors, brandRamp, normalizeHex } from '../src/lib/brand-core.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const siteFile = join(root, 'src', 'data', 'site.json');
const targets = [join(root, 'public', 'brand', 'theme.json')];
// preview 读的是 dist/，已经构建过的话顺手也更新一份，免得预览页还是旧色
const distFile = join(root, 'dist', 'brand', 'theme.json');
if (existsSync(join(root, 'dist'))) targets.push(distFile);

const site = JSON.parse(readFileSync(siteFile, 'utf8'));
const themeColor = normalizeHex(site.themeColor);
const payload = {
  themeColor,
  css: brandCss(themeColor),
  meta: brandMetaColors(themeColor),
  ramp: brandRamp(themeColor),
  generatedAt: new Date().toISOString(),
};

for (const file of targets) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`);
}

console.log(`[theme] ${themeColor} → ${targets.map((f) => f.replace(root, '.')).join(', ')}`);
