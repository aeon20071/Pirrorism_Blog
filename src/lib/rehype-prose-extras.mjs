/**
 * 正文的阅读细节（rehype 插件）：
 *
 *   1. `![替代文本](/x.png "图注")` → <figure><img alt="替代文本"><figcaption>图注</figcaption></figure>
 *      图注取谁，分两种情况：
 *        - 写了 title：用它。title 才是「这张图在说明什么」的那句话；
 *        - 没写 title、但 alt 写得够长（≥ 12 字）：用 alt 当可见图注，
 *          同时给 figcaption 加 aria-hidden —— 读屏器只读 img 的 alt，
 *          不会把同一句话说两遍。短 alt（"风景""首页"）不配图注，一张图配俩字没意义。
 *
 *   2. 站外链接补 target="_blank" + rel="noopener noreferrer" + 一个小箭头
 *      （样式在 prose.css 的 .prose a.ext-link，箭头是 CSS 画的，不额外加节点）。
 *      站内相对链接一律不动 —— 站内跳转留在同一个标签页才符合直觉。
 *
 * 顺序：挂在 rehype-responsive-images 之后。srcset 已经写在 img 上，
 * 这里把整个 <p> 换成 <figure>，属性跟着节点走，不会丢。
 */

/** 深度遍历，带父节点和下标，方便直接替换节点 */
function visitParents(node, callback, parent = null, index = -1) {
  callback(node, parent, index);
  const children = node.children;
  if (!Array.isArray(children)) return;
  for (let i = 0; i < children.length; i += 1) {
    visitParents(children[i], callback, node, i);
  }
}

/** 段落里只有这一张图（可能夹着空白文本）时，整段换成 figure 才是合法 HTML */
function soloImage(node) {
  if (!node || node.type !== 'element' || node.tagName !== 'p') return null;
  const meaningful = (node.children ?? []).filter(
    (child) => !(child.type === 'text' && !child.value.trim()),
  );
  if (meaningful.length !== 1) return null;
  const only = meaningful[0];
  return only.type === 'element' && only.tagName === 'img' ? only : null;
}

/** 长到这个程度的 alt 已经是一句说明，重复给读屏器听没意义 */
const ALT_AS_CAPTION_MIN = 12;

const isExternal = (href) => /^https?:\/\//i.test(href);

export default function rehypeProseExtras() {
  return (tree) => {
    visitParents(tree, (node, parent, index) => {
      if (!parent || index < 0) return;

      /* ── 图注：只处理「一张图独占一段」的情况，混在文字里的图保持原样 ── */
      if (node.type === 'element' && node.tagName === 'p') {
        const img = soloImage(node);
        if (!img) return;

        const title = img.properties?.title;
        const alt = typeof img.properties?.alt === 'string' ? img.properties.alt.trim() : '';
        const caption = title || (alt.length >= ALT_AS_CAPTION_MIN ? alt : '');
        if (!caption) return;

        // title 已经变成可见图注，去掉避免浏览器再弹一个 tooltip
        if (title) delete img.properties.title;

        parent.children[index] = {
          type: 'element',
          tagName: 'figure',
          properties: { className: ['figure'] },
          children: [
            img,
            {
              type: 'element',
              tagName: 'figcaption',
              // alt 当日用图注时对读屏器隐藏，避免与 img 的 alt 重复朗读
              properties: title ? {} : { 'aria-hidden': 'true' },
              children: [{ type: 'text', value: caption }],
            },
          ],
        };
        return;
      }

      /* ── 站外链接 ── */
      if (node.type === 'element' && node.tagName === 'a') {
        const href = node.properties?.href;
        if (typeof href !== 'string' || !isExternal(href)) return;
        const className = Array.isArray(node.properties.className)
          ? node.properties.className
          : [];
        node.properties.className = [...className, 'ext-link'];
        node.properties.target = '_blank';
        node.properties.rel = ['noopener', 'noreferrer'];
      }
    });
  };
}
