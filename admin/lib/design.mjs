/**
 * 后台这边对「界面风格」的读写（data/design.json）。
 *
 * 和主题色一样的套路：
 *   - 只存一个 id，不存整套皮肤；
 *   - 存完立刻重写运行时快照 public/brand/design.json（还有 dist/ 那份），
 *     前台取到后换掉 <html data-design>，刷新即生效；
 *   - 目录与契约不复制，统一走 src/lib/design.mjs，前台/后台/脚本同一份。
 */
import { existsSync, mkdirSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

import {
  buildDesignPayload,
  designOptions,
  readDesign,
  resolveDesign,
} from '../../src/lib/design.mjs';
import { paths } from './env.mjs';

const STORE = join(paths.root, 'data', 'design.json');

const runtimeFiles = () => {
  const files = [join(paths.root, 'public', 'brand', 'design.json')];
  if (existsSync(join(paths.root, 'dist'))) {
    files.push(join(paths.root, 'dist', 'brand', 'design.json'));
  }
  return files;
};

/** 后台设置页要的东西：当前选择 + 四套风格的展示信息 + 契约变量名 */
export function designOverview() {
  const { active } = readDesign(STORE);
  return {
    ...buildDesignPayload(active),
    options: designOptions(),
    file: relative(paths.root, STORE).split(sep).join('/'),
  };
}

/**
 * 保存选择：认不出来的 id 会落回 Fluent 2（resolveDesign 兜底），
 * 所以前端传错也不会把站点写成无样式状态。
 */
export async function saveDesign(active) {
  const next = resolveDesign(active);
  const payload = {
    version: 1,
    active: next.id,
    updatedAt: new Date().toISOString(),
  };

  mkdirSync(dirname(STORE), { recursive: true });
  const tmp = `${STORE}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  await rename(tmp, STORE);

  const snapshot = `${JSON.stringify(buildDesignPayload(next.id), null, 2)}\n`;
  const written = [];
  for (const file of runtimeFiles()) {
    mkdirSync(dirname(file), { recursive: true });
    const target = `${file}.${process.pid}.tmp`;
    await writeFile(target, snapshot, 'utf8');
    await rename(target, file);
    written.push(relative(paths.root, file).split(sep).join('/'));
  }

  return {
    ...buildDesignPayload(next.id),
    options: designOptions(),
    requested: String(active ?? ''),
    files: written,
  };
}
