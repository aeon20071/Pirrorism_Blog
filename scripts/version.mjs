#!/usr/bin/env node
/**
 * 版本号管理（零依赖，只用 Node 内置模块）。
 *
 * 规则（预上线阶段）：
 *   - 版本号格式固定为 0.MINOR.PATCH，主版本号在正式上线前恒为 0
 *   - MINOR ≤ 99、PATCH ≤ 999，即上限 0.99.999
 *   - 达到上限时必须先「正式上线」才能继续往上走
 *
 * 用法：
 *   node scripts/version.mjs check          只校验当前版本号是否合规
 *   node scripts/version.mjs patch          0.1.0 → 0.1.1   修复、文档、样式微调
 *   node scripts/version.mjs minor          0.1.1 → 0.2.0   新功能、结构调整
 *   node scripts/version.mjs 0.2.3          直接指定版本号
 *
 * 可选参数（可组合）：
 *   --dry-run        只打印结果，不写文件、不动 git
 *   --commit         顺手提交 package.json，commit message 为 "chore: 发布 vX.Y.Z"
 *   --tag            在当前提交上打带注释的 tag：vX.Y.Z
 *
 * 脚本不会自动 push，push 与否由你决定。
 *
 * 正式上线时（版本号要突破 0.99.999），用：
 *   node scripts/version.mjs 1.0.0 --allow-release
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const PKG_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../package.json');

/** 预上线阶段的版本号上限 */
const CEILING = { major: 0, minor: 99, patch: 999 };

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const positional = args.filter((a) => !a.startsWith('--'));
const dryRun = flags.has('--dry-run');
const allowRelease = flags.has('--allow-release');

const log = (...m) => console.log(...m);
const fail = (msg) => {
  console.error(`\n[错误] ${msg}\n`);
  process.exit(1);
};

/** 解析并校验版本号字符串，返回 {major, minor, patch} */
function parse(raw, { label = '版本号' } = {}) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(raw).trim());
  if (!m) fail(`${label} "${raw}" 格式不对，必须是 X.Y.Z 三个数字（如 0.1.0）`);
  const [, major, minor, patch] = m.map(Number);
  if (!allowRelease) {
    if (major !== 0) {
      fail(
        `${label} "${raw}" 的主版本号是 ${major}，但预上线阶段主版本号必须为 0。\n` +
          '        正式上线后请加 --allow-release 再改主版本号。',
      );
    }
    if (minor > CEILING.minor) fail(`${label} "${raw}" 的次版本号超过上限 ${CEILING.minor}`);
    if (patch > CEILING.patch) fail(`${label} "${raw}" 的修订号超过上限 ${CEILING.patch}`);
    if (minor === CEILING.minor && patch > CEILING.patch) {
      fail(`${label} "${raw}" 超过预上线上限 0.99.999`);
    }
  }
  return { major, minor, patch };
}

const fmt = (v) => `${v.major}.${v.minor}.${v.patch}`;

/** 数值比较：a > b 返回正数 */
function compare(a, b) {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

function git(...argv) {
  return execFileSync('git', argv, { cwd: path.dirname(PKG_PATH), encoding: 'utf8' }).trim();
}

// ───────────── 读当前版本 ─────────────
const pkg = JSON.parse(readFileSync(PKG_PATH, 'utf8'));
const currentRaw = pkg.version;
const current = parse(currentRaw, { label: 'package.json 里的版本号' });

const action = positional[0] ?? 'check';

// ───────────── check ─────────────
if (action === 'check') {
  log(`当前版本号 ${currentRaw} —— 合规`);
  log(`预上线阶段上限 ${fmt(CEILING)}`);
  process.exit(0);
}

// ───────────── 算目标版本 ─────────────
let target;
if (action === 'patch') {
  target = { ...current, patch: current.patch + 1 };
} else if (action === 'minor') {
  target = { major: current.major, minor: current.minor + 1, patch: 0 };
} else if (action === 'major') {
  fail(
    '预上线阶段不允许提升主版本号。\n' +
      '        正式上线请用：node scripts/version.mjs 1.0.0 --allow-release',
  );
} else {
  target = parse(action, { label: '指定的目标版本号' });
}

// ───────────── 边界与单调性检查 ─────────────
if (compare(target, current) <= 0) {
  fail(`目标版本 ${fmt(target)} 必须大于当前版本 ${fmt(current)}（版本号只能递增）`);
}

if (!allowRelease) {
  // 1) 每一段都不能超出上限位宽。
  //    注意：0.1.1000 在语义化排序里其实小于 0.99.999，但修订号出现 4 位
  //    破坏了 0.99.999 的位宽约定，所以这里单独拦掉。
  if (target.major !== 0) {
    fail(
      `目标版本 ${fmt(target)} 的主版本号是 ${target.major}，但预上线阶段主版本号必须为 0。\n` +
        '        正式上线后请加 --allow-release 再改主版本号。',
    );
  }
  if (target.minor > CEILING.minor) {
    fail(`目标版本 ${fmt(target)} 的次版本号超过上限 ${CEILING.minor}`);
  }
  if (target.patch > CEILING.patch) {
    fail(
      `目标版本 ${fmt(target)} 的修订号超过上限 ${CEILING.patch}。\n` +
        '        修订号用尽后请改用 minor 迭代：node scripts/version.mjs minor',
    );
  }

  // 2) 整体不能超过 0.99.999
  const over =
    target.major > CEILING.major ||
    (target.major === CEILING.major && target.minor > CEILING.minor) ||
    (target.major === CEILING.major &&
      target.minor === CEILING.minor &&
      target.patch > CEILING.patch);
  if (over) {
    fail(
      `目标版本 ${fmt(target)} 超过预上线上限 0.99.999。\n` +
        '        需要突破上限时，请先正式上线，再加 --allow-release。',
    );
  }
  if (target.minor === CEILING.minor && target.patch === CEILING.patch) {
    log('⚠️  提醒：0.99.999 是预上线阶段的最后一个版本号，下一次迭代前需要先正式上线。');
  }
}

// ───────────── 执行 ─────────────
log(`版本号 ${fmt(current)} → ${fmt(target)}`);

if (dryRun) {
  log('（--dry-run：未写入文件，未操作 git）');
  process.exit(0);
}

pkg.version = fmt(target);
writeFileSync(PKG_PATH, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
log(`已写入 package.json`);

if (flags.has('--commit')) {
  git('add', 'package.json');
  git('commit', '-m', `chore: 发布 v${fmt(target)}`);
  log(`已提交：chore: 发布 v${fmt(target)}`);
}

if (flags.has('--tag')) {
  const tag = `v${fmt(target)}`;
  const exists = git('tag', '--list', tag);
  if (exists) fail(`tag ${tag} 已经存在，请先删除或换个版本号`);
  git('tag', '-a', tag, '-m', `v${fmt(target)}`);
  log(`已打 tag：${tag}`);
}

log('');
log('下一步（确认无误后自己执行）：');
log('  git push origin main --follow-tags');
