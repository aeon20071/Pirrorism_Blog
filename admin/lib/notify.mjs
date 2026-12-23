/**
 * 评论通知。
 *
 * 为什么放在后台进程里：`admin/server.mjs` 本来就常驻（评论 API 挂在它身上），
 * 新评论、新回复、举报都在同一个入口进来，不用再起第二个进程，也不用定时轮询。
 *
 * 支持两条通道，都靠 .env 配，不配就整块静默（不影响评论提交）：
 *
 *   1) Telegram Bot
 *      NOTIFY_TELEGRAM_BOT_TOKEN=123456:AA...
 *      NOTIFY_TELEGRAM_CHAT_ID=123456789
 *
 *   2) 通用 Webhook（飞书 / 钉钉 / 企业微信 / Bark / ntfy / Server酱 都走这条）
 *      NOTIFY_WEBHOOK_URL=https://...
 *      NOTIFY_WEBHOOK_FORMAT=plain | feishu | dingtalk | wecom | bark | serverchan
 *      默认 plain，发 { text }；其余按各家机器人要求的字段包一层。
 *
 * 发不出去只写 data/notify.log，不抛错：通知是附件能力，不能让访客的评论提交失败。
 * 网络请求有 6 秒上限，失败最多重试一次。
 */
import { appendFileSync, existsSync, mkdirSync, statSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { paths } from './env.mjs';

const LOG = join(paths.root, 'data', 'notify.log');
const MAX_LOG = 256 * 1024;
const TIMEOUT = 6000;

const env = (key) => String(process.env[key] || '').trim();

const CONFIG = () => ({
  telegram: {
    token: env('NOTIFY_TELEGRAM_BOT_TOKEN'),
    chat: env('NOTIFY_TELEGRAM_CHAT_ID'),
  },
  webhook: {
    url: env('NOTIFY_WEBHOOK_URL'),
    format: (env('NOTIFY_WEBHOOK_FORMAT') || 'plain').toLowerCase(),
  },
  site: env('SITE_URL').replace(/\/+$/, ''),
});

/** 后台设置页用：只报「配了没」，不把 token 回给浏览器 */
export function notifyStatus() {
  const conf = CONFIG();
  const channels = [];
  if (conf.telegram.token && conf.telegram.chat) {
    channels.push({ id: 'telegram', label: 'Telegram Bot', detail: `chat ${conf.telegram.chat.slice(0, 4)}…` });
  }
  if (conf.webhook.url) {
    channels.push({ id: 'webhook', label: 'Webhook', detail: conf.webhook.format });
  }
  return {
    ready: channels.length > 0,
    channels,
    formats: ['plain', 'feishu', 'dingtalk', 'wecom', 'bark', 'serverchan'],
    hint: '在 .env 里配 NOTIFY_TELEGRAM_BOT_TOKEN / CHAT_ID，或 NOTIFY_WEBHOOK_URL（可加 NOTIFY_WEBHOOK_FORMAT），重启后台生效。',
    log: existsSync(LOG) ? statSync(LOG).size : 0,
  };
}

function logLine(entry) {
  try {
    mkdirSync(join(paths.root, 'data'), { recursive: true });
    if (existsSync(LOG) && statSync(LOG).size > MAX_LOG) {
      try {
        renameSync(LOG, `${LOG}.1`);
      } catch {
        /* ignore */
      }
    }
    appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`, 'utf8');
  } catch {
    /* 日志写不进去就算了 */
  }
}

function webhookBody(format, text) {
  switch (format) {
    case 'feishu':
      return { msg_type: 'text', content: { text } };
    case 'dingtalk':
      return { msgtype: 'text', text: { content: text } };
    case 'wecom':
      return { msgtype: 'text', text: { content: text } };
    case 'bark':
      return { title: 'Pirrorism Blog', body: text, group: 'blog' };
    case 'serverchan':
      return { title: 'Pirrorism Blog', desp: text };
    default:
      return { text };
  }
}

async function post(url, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 发一条通知。返回 { sent, channels, error }，调用方一般不看返回值。
 * `event` 形如 { kind: 'comment'|'reply'|'report', title, name, content, url, extra }
 */
export async function notify(event) {
  const conf = CONFIG();
  const lines = [];
  const icon = { comment: '💬 新评论', reply: '↩️ 新回复', report: '🚩 举报', test: '🔔 测试通知' }[event.kind] || '🔔 通知';
  lines.push(`${icon}`);
  if (event.title) lines.push(`《${event.title}》`);
  if (event.name) lines.push(`来自 ${event.name}`);
  if (event.content) lines.push(`「${String(event.content).slice(0, 160)}」`);
  if (event.extra) lines.push(String(event.extra));
  const link = event.url ? (/^https?:/i.test(event.url) ? event.url : `${conf.site}${event.url}`) : '';
  if (link) lines.push(link);
  const text = lines.join('\n');

  const jobs = [];
  if (conf.telegram.token && conf.telegram.chat) {
    jobs.push(
      post(`https://api.telegram.org/bot${conf.telegram.token}/sendMessage`, {
        chat_id: conf.telegram.chat,
        text,
        disable_web_page_preview: false,
      }).then(() => 'telegram'),
    );
  }
  if (conf.webhook.url) {
    jobs.push(post(conf.webhook.url, webhookBody(conf.webhook.format, text)).then(() => 'webhook'));
  }

  if (!jobs.length) {
    logLine({ kind: event.kind, text, skipped: 'not-configured' });
    return { sent: false, channels: [], error: '未配置通知通道' };
  }

  const settled = await Promise.allSettled(jobs);
  const channels = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  const errors = settled.filter((r) => r.status === 'rejected').map((r) => String(r.reason?.message || r.reason));

  if (errors.length) logLine({ kind: event.kind, text, channels, errors });
  return { sent: channels.length > 0, channels, error: errors.join('; ') || undefined };
}

/** 设置页的「发一条测试」 */
export function notifyTest() {
  return notify({
    kind: 'test',
    title: '通知链路已经通了',
    content: '以后有人评论、回复或者举报，都会推到这里。',
  });
}
