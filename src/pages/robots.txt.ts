/**
 * robots.txt。
 *
 * 生成而不是放 public/robots.txt：Sitemap 那一行必须是绝对地址，
 * 域名一换（SITE_URL）这里跟着变，不用记着改两处。
 *
 * 后台服务（admin/）跑在另一个端口，本来就不在站点目录下；
 * 但还是显式 Disallow 一下 —— 万一有人把后台挂到同域的 /admin 下。
 */
import type { APIRoute } from 'astro';
import { url } from '@/lib/url';

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL('https://example.com');
  const sitemap = new URL(url('sitemap.xml'), origin).href;

  const body = `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /pagefind/

Sitemap: ${sitemap}
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
