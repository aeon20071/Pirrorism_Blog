/** 一点点 HTTP 小工具：JSON 读写、体积限制、multipart 解析。不引框架。 */

export function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

export const ok = (res, payload = {}) => json(res, 200, { ok: true, ...payload });
export const fail = (res, status, message, extra = {}) =>
  json(res, status, { ok: false, error: message, ...extra });

export async function readBody(req, limit = 8 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) {
      const err = new Error('请求体过大');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readJson(req, limit) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    const err = new Error('请求体不是合法 JSON');
    err.status = 400;
    throw err;
  }
}

/**
 * multipart/form-data 解析：只做上传需要的那点事。
 * 返回 [{ name, filename, contentType, data: Buffer }]。
 */
export function parseMultipart(buffer, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!m) throw new Error('缺少 multipart boundary');
  const boundary = (m[1] || m[2]).trim();
  const delim = Buffer.from(`--${boundary}`);
  const parts = [];

  let index = buffer.indexOf(delim);
  while (index >= 0) {
    const start = index + delim.length;
    if (buffer.slice(start, start + 2).toString() === '--') break; // 结束标记
    const next = buffer.indexOf(delim, start);
    if (next < 0) break;
    let chunk = buffer.slice(start + 2, next - 2); // 去掉前导 CRLF 与尾部 CRLF
    const headerEnd = chunk.indexOf('\r\n\r\n');
    if (headerEnd > 0) {
      const head = chunk.slice(0, headerEnd).toString('utf8');
      const data = chunk.slice(headerEnd + 4);
      const name = /name="([^"]*)"/i.exec(head)?.[1] || '';
      const filename = /filename="([^"]*)"/i.exec(head)?.[1] || null;
      const type = /content-type:\s*([^\r\n]+)/i.exec(head)?.[1]?.trim() || '';
      parts.push({ name, filename, contentType: type, data });
      chunk = null;
    }
    index = next;
  }
  return parts;
}

export const fmtBytes = (n) => {
  if (!n) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};
