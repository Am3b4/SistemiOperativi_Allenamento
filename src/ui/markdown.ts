import { Marked, type Tokens } from 'marked';

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const ANCHOR = /\s*\{#([a-z0-9-]+)\}\s*$/;
const SAFE_HTML_TAG = /^<\/?(?:sup|sub|kbd|br)\s*\/?>$/i;
/** Risposta nascosta: `<details>`, `<summary>testo</summary>` e `</details>`, senza attributi. */
const SAFE_DETAILS = /^(?:\s|<\/?details>|<summary>[^<>]*<\/summary>)+$/;
const SAFE_HREF = /^(?:#\/|\/|https:\/\/)/i;
const SAFE_IMG_SRC = /^(?:\.\/|\/|assets\/|[^:]+$)/i;

function align(a: 'center' | 'left' | 'right' | null | undefined): string {
  return a ? ` style="text-align:${a}"` : '';
}

const marked = new Marked({ gfm: true });
marked.use({
  renderer: {
    html(token: Tokens.HTML | Tokens.Tag) {
      const safe = SAFE_HTML_TAG.test(token.raw.trim()) || SAFE_DETAILS.test(token.raw);
      return safe ? token.raw : esc(token.raw);
    },
    codespan(token: Tokens.Codespan) {
      const safe = esc(token.text).replace(/&lt;(\/?)(sup|sub)&gt;/gi, '<$1$2>');
      return `<code>${safe}</code>`;
    },
    link(token: Tokens.Link) {
      const inner = this.parser.parseInline(token.tokens);
      const href = token.href.trim();
      if (!SAFE_HREF.test(href)) return inner;
      const title = token.title ? ` title="${esc(token.title)}"` : '';
      return `<a href="${esc(href)}"${title}>${inner}</a>`;
    },
    image(token: Tokens.Image) {
      const src = token.href.trim();
      if (!SAFE_IMG_SRC.test(src) || /^(?:javascript|data|vbscript):/i.test(src)) {
        return esc(token.text);
      }
      const title = token.title ? ` title="${esc(token.title)}"` : '';
      return `<img src="${esc(src)}" alt="${esc(token.text)}"${title} />`;
    },
    heading(token: Tokens.Heading) {
      const m = ANCHOR.exec(token.text);
      let inner = this.parser.parseInline(token.tokens);
      if (!m) return `<h${token.depth}>${inner}</h${token.depth}>\n`;
      inner = inner.replace(/\s*\{#[a-z0-9-]+\}\s*$/, '');
      return `<h${token.depth} id="${m[1]}" tabindex="-1">${inner}</h${token.depth}>\n`;
    },
    table(token: Tokens.Table) {
      const head = token.header
        .map((c, i) => `<th${align(token.align[i])}>${this.parser.parseInline(c.tokens)}</th>`)
        .join('');
      const body = token.rows
        .map(
          (r) =>
            `<tr>${r.map((c, i) => `<td${align(token.align[i])}>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`,
        )
        .join('');
      return `<div class="scroll-x"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>\n`;
    },
  },
});

export function mdToHtml(src: string): string {
  return marked.parse(src) as string;
}

export function mdInline(src: string): string {
  return marked.parseInline(src) as string;
}
