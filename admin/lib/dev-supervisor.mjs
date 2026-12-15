/**
 * dev server 的看门狗。
 *
 * 后台点「打开站点」时由 admin/server.mjs 拉起。作用只有一个：后台进程没了，
 * 前台也要跟着走。Windows 关窗口是 TerminateProcess，父进程的 exit 钩子不执行，
 * 所以不能靠 process.on('exit') 收尾——改用 stdin 管道：父进程一死，管道关闭，
 * 这里收到 close 就把 astro dev 的进程树 taskkill 掉，不留孤儿占着 4321。
 *
 * 直接调 node_modules/astro/bin/astro.mjs，而不是 npm run dev：
 * 少一层 cmd，也不会因为 PATH 里的 Node 版本不同而行为不一致。
 */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const port = process.argv[2] || '4321';
const astro = join(ROOT, 'node_modules', 'astro', 'bin', 'astro.mjs');
const isWin = process.platform === 'win32';

// --host 127.0.0.1 不能省：只写 --port 时 Astro 只绑 ::1（localhost 的 IPv6 那条），
// 后台按 127.0.0.1 探测会一直判定「没起来」，浏览器也未必连得上。
const child = spawn(process.execPath, [astro, 'dev', '--port', port, '--host', '127.0.0.1'], {
  cwd: ROOT,
  windowsHide: true,
  env: { ...process.env, FORCE_COLOR: '0' },
  stdio: ['ignore', 'inherit', 'inherit'],
});

let closing = false;
const shutdown = (code = 0) => {
  if (closing) return;
  closing = true;
  try {
    if (isWin) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
    else child.kill('SIGTERM');
  } catch {
    /* 已经退了就算了 */
  }
  // 给 taskkill 一点时间把端口放开，再退
  setTimeout(() => process.exit(code), 400);
};

process.stdin.resume();
process.stdin.on('close', () => shutdown(0));
process.stdin.on('end', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

child.on('error', (err) => {
  console.error(`[dev] 启动失败：${err.message}`);
  process.exit(1);
});
child.on('close', (code) => process.exit(code ?? 0));
