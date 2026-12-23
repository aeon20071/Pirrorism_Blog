/**
 * 把节日配置编译成一份运行时 JSON，写到 public/brand/festival.json。
 *
 * 和 theme.json 一个套路：页面加载后异步取它，自己按本地日期判断今天是不是
 * 节日，是就换主题色 + 挂图案 + 开特效。好处是跨年、换天都不用重新构建，
 * 后台点一下保存也是重写同一份文件。
 *
 * 由 package.json 的 predev / prebuild 调用，也可以手动 node scripts/festival-runtime.mjs。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildFestivalPayload, resolveFestival } from '../src/lib/festivals.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const configFile = join(root, 'src', 'data', 'festivals.json');
const targets = [join(root, 'public', 'brand', 'festival.json')];
// preview 读的是 dist/，已经构建过的话顺手也更新一份
const distFile = join(root, 'dist', 'brand', 'festival.json');
if (existsSync(join(root, 'dist'))) targets.push(distFile);

const config = JSON.parse(readFileSync(configFile, 'utf8'));
const payload = buildFestivalPayload(config);
const today = resolveFestival(payload);

for (const file of targets) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`);
}

console.log(
  `[festival] ${payload.enabled ? payload.mode : 'off'} · 今天 → ${
    today ? `${today.name}（${today.color}）` : '无'
  } → ${targets.map((f) => f.replace(root, '.')).join(', ')}`,
);
