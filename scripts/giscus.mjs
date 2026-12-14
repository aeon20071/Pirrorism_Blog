/**
 * Giscus 配置助手 —— 打印 / 写入 PUBLIC_GISCUS_CATEGORY_ID。
 *
 * 用法（在项目根目录）：
 *   node scripts/giscus.mjs                      # 只读：看仓库是否开了 Discussions、有哪些分类
 *   GITHUB_TOKEN=github_pat_xxx node scripts/giscus.mjs --write
 *                                                # 找到同名分类后写回 .env 的 PUBLIC_GISCUS_CATEGORY_ID
 *
 * 需要的 token 权限：对目标仓库有 Discussions 读写（fine-grained）或 repo（classic）。
 * 只开 Discussions 还需要 Administration 写权限，脚本不替你改仓库设置：
 *   → Repo → Settings → Features → 勾选 Discussions
 *   → 装 App：https://github.com/apps/giscus/installations/new （选中该仓库，这两步只能用网页点）
 *
 * 为什么不在构建里跑：categoryId 是仓库侧的一次性常量，构建时联网会让本地构建依赖网络和权限。
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = join(root, '.env');

const repoSlug = (() => {
  if (process.env.GISCUS_REPO) return process.env.GISCUS_REPO;
  if (!existsSync(envPath)) return 'aeon20071/Pirrorism_Blog';
  const line = readFileSync(envPath, 'utf8').match(/^PUBLIC_GISCUS_REPO=(.+)$/m);
  return line ? line[1].trim() : 'aeon20071/Pirrorism_Blog';
})();

const categoryName = process.env.GISCUS_CATEGORY ?? 'Announcements';
const [owner, name] = repoSlug.split('/');
const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? '';
const write = process.argv.includes('--write');

const graphql = async (query, variables = {}) => {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'pirrorism-blog-giscus-helper',
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
  return json.data;
};

if (!token) {
  console.error('缺少 GITHUB_TOKEN。示例：GITHUB_TOKEN=github_pat_xxx node scripts/giscus.mjs');
  process.exit(1);
}

const data = await graphql(
  `query ($owner: String!, $name: String!) {
     repository(owner: $owner, name: $name) {
       hasDiscussionsEnabled
       discussionCategories(first: 25) { nodes { id name } }
     }
   }`,
  { owner, name },
);

const repo = data.repository;
console.log(`仓库：${repoSlug}`);
console.log(`Discussions 已开启：${repo.hasDiscussionsEnabled ? '是' : '否'}`);

if (!repo.hasDiscussionsEnabled) {
  console.log('\n还没开启 Discussions，先做这两步（只能用网页）：');
  console.log(`  1. https://github.com/${repoSlug}/settings → Features → 勾选 Discussions → Save`);
  console.log('  2. https://github.com/apps/giscus/installations/new → 选中该仓库 → Install');
  console.log('然后重新运行本脚本。');
  process.exit(2);
}

const categories = repo.discussionCategories.nodes;
console.log(`分类（${categories.length} 个）：${categories.map((c) => c.name).join('、') || '（空）'}`);

const hit = categories.find((c) => c.name === categoryName);
if (!hit) {
  console.error(`\n没找到名为「${categoryName}」的分类。改 .env 里的 PUBLIC_GISCUS_CATEGORY，或用 GISCUS_CATEGORY=xxx 指定。`);
  process.exit(3);
}

console.log(`\n${hit.name} → ${hit.id}`);

if (!write) {
  console.log('\n只读模式。要写进 .env：加 --write 再跑一次。');
  process.exit(0);
}

if (!existsSync(envPath)) {
  console.error('项目根目录没有 .env，先复制 .env.example。');
  process.exit(4);
}

const before = readFileSync(envPath, 'utf8');
const after = /^PUBLIC_GISCUS_CATEGORY_ID=.*$/m.test(before)
  ? before.replace(/^PUBLIC_GISCUS_CATEGORY_ID=.*$/m, `PUBLIC_GISCUS_CATEGORY_ID=${hit.id}`)
  : `${before.replace(/\s*$/, '')}\nPUBLIC_GISCUS_CATEGORY_ID=${hit.id}\n`;

writeFileSync(envPath, after);
console.log(`已写入 .env：PUBLIC_GISCUS_CATEGORY_ID=${hit.id}`);
console.log('重启 dev（或重新 build）后，文章页底部就会出现评论区。');
