import { describe, expect, it } from 'vitest';
import { mdToHtml } from './markdown';

const ANSWER =
  '<details>\n<summary>Mostra risposta</summary>\n\nUna **sola** miss.\n\n</details>\n';

describe('risposte nascoste nelle schede', () => {
  it('rende <details> e il Markdown al suo interno', () => {
    const html = mdToHtml(ANSWER);
    expect(html).toContain('<details>\n<summary>Mostra risposta</summary>');
    expect(html).toContain('<p>Una <strong>sola</strong> miss.</p>');
    expect(html).toContain('</details>');
    expect(html).not.toContain('&lt;');
  });

  it.each([
    '<details ontoggle="alert(1)">\n\nx',
    '<details><script>alert(1)</script>\n\nx',
    '<summary><img src=x onerror=alert(1)></summary>\n\nx',
    '<script>alert(1)</script>',
  ])('continua a neutralizzare il resto: %s', (src) => {
    expect(mdToHtml(src)).not.toMatch(/<(?:script|img|details ontoggle)/);
  });
});
