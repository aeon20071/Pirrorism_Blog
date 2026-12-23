/**
 * 把界面风格的选择写成一份运行时快照：public/brand/design.json。
 *
 * 页面里已经把构建时选中的风格写进了 <html data-design>，这份 JSON 是给
 * 「后台改完不想重新构建」用的：前台取它，和 <html> 上那个值比一下，
 * 不一样就把属性换掉 —— 变量跟着换，页面立刻变样。
 *
 * 由 package.json 的 predev / prebuild 调用，后台保存风格时也写同一份
 * （见 admin/lib/design.mjs），两条路径的结果一致。
 *
 * 手动跑：node scripts/design-runtime.mjs
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDesignPayload, readDesign } from '../src/lib/design.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const targets = [join(root, 'public', 'brand', 'design.json')];
// preview 读的是 dist/，构建过就顺手更新，免得预览还是旧风格
const distFile = join(root, 'dist', 'brand', 'design.json');
if (existsSync(join(root, 'dist'))) targets.push(distFile);

const { active } = readDesign(join(root, 'data', 'design.json'));
const payload = buildDesignPayload(active);

for (const file of targets) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`);
}

const target = payload.systems.find((item) => item.id === payload.active);
console.log(
  `[design] ${payload.active}（${target?.status === 'ready' ? '已实现' : '脚手架，继承 Fluent 2'}） → ${targets
    .map((f) => f.replace(root, '.'))
    .join(', ')}`,
);
