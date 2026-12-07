import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

function hexToRgb(hex) {
  const h = hex.trim().replace(/^#/, '');
  if (h.length !== 6) throw new Error(`Colore hex atteso a 6 cifre: ${hex}`);
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

function luminance([r, g, b]) {
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(a, b) {
  const l1 = luminance(hexToRgb(a));
  const l2 = luminance(hexToRgb(b));
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

function extractVars(block) {
  const vars = {};
  for (const m of block.matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    vars[`--${m[1]}`] = m[2];
  }
  return vars;
}

describe('contrasto WCAG 2.1 AA / AAA', () => {
  const stylesPath = fileURLToPath(new URL('../src/ui/styles.css', import.meta.url));
  const componentsPath = fileURLToPath(new URL('../src/ui/components.css', import.meta.url));
  const stylesCss = readFileSync(stylesPath, 'utf8');
  const rootMatch = /:root\s*\{([\s\S]*?)\}/.exec(stylesCss);
  const sepiaMatch = /:root\[data-theme='sepia'\]\s*\{([\s\S]*?)\}/.exec(stylesCss);
  const darkMatch = /:root\[data-theme='dark'\]\s*\{([\s\S]*?)\}/.exec(stylesCss);
  const hcLightMatch = /:root\[data-contrast='high'\]\s*\{([\s\S]*?)\}/.exec(stylesCss);
  const hcSepiaMatch = /:root\[data-theme='sepia'\]\[data-contrast='high'\]\s*\{([\s\S]*?)\}/.exec(
    stylesCss,
  );
  const hcDarkMatch = /:root\[data-theme='dark'\]\[data-contrast='high'\]\s*\{([\s\S]*?)\}/.exec(
    stylesCss,
  );

  const pairs = [
    ['--text', '--bg'],
    ['--text', '--surface'],
    ['--text', '--surface-2'],
    ['--muted', '--surface'],
    ['--accent', '--surface'],
    ['--accent-text', '--accent'],
    ['--notice-text', '--notice-bg'],
    ['--ok', '--ok-bg'],
    ['--ko', '--ko-bg'],
  ];

  it('tema chiaro raggiunge >= 4.5:1', () => {
    expect(rootMatch).not.toBeNull();
    const vars = extractVars(rootMatch[1]);
    for (const [fg, bg] of pairs) {
      expect(contrastRatio(vars[fg], vars[bg]), `chiaro ${fg} su ${bg}`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it('tema carta (sepia) raggiunge >= 4.5:1', () => {
    expect(sepiaMatch).not.toBeNull();
    const vars = extractVars(sepiaMatch[1]);
    for (const [fg, bg] of pairs) {
      expect(contrastRatio(vars[fg], vars[bg]), `carta ${fg} su ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('tema scuro raggiunge >= 4.5:1', () => {
    expect(darkMatch).not.toBeNull();
    const vars = extractVars(darkMatch[1]);
    for (const [fg, bg] of pairs) {
      expect(contrastRatio(vars[fg], vars[bg]), `scuro ${fg} su ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('alto contrasto chiaro raggiunge WCAG AAA >= 7.0:1', () => {
    expect(hcLightMatch).not.toBeNull();
    const vars = extractVars(hcLightMatch[1]);
    for (const [fg, bg] of pairs) {
      expect(
        contrastRatio(vars[fg], vars[bg]),
        `alto contrasto chiaro ${fg} su ${bg}`,
      ).toBeGreaterThanOrEqual(7.0);
    }
  });

  it('alto contrasto carta (sepia) raggiunge WCAG AAA >= 7.0:1', () => {
    expect(hcSepiaMatch).not.toBeNull();
    const vars = extractVars(hcSepiaMatch[1]);
    for (const [fg, bg] of pairs) {
      expect(
        contrastRatio(vars[fg], vars[bg]),
        `alto contrasto carta ${fg} su ${bg}`,
      ).toBeGreaterThanOrEqual(7.0);
    }
  });

  it('alto contrasto scuro raggiunge WCAG AAA >= 7.0:1', () => {
    expect(hcDarkMatch).not.toBeNull();
    const vars = extractVars(hcDarkMatch[1]);
    for (const [fg, bg] of pairs) {
      expect(
        contrastRatio(vars[fg], vars[bg]),
        `alto contrasto scuro ${fg} su ${bg}`,
      ).toBeGreaterThanOrEqual(7.0);
    }
  });

  it('stampa PDF forza testo nero su sfondo bianco anche dal tema scuro', () => {
    const componentsCss = readFileSync(componentsPath, 'utf8');
    const printIdx = componentsCss.indexOf('@media print');
    expect(printIdx).toBeGreaterThan(-1);
    const printBlock = componentsCss.slice(printIdx);
    expect(printBlock).toContain('--text: #000000 !important;');
    expect(printBlock).toContain('--partial-bg: #ffffff !important;');
    expect(printBlock).toContain('color: #000000 !important;');
    expect(printBlock).toContain(":root[data-theme='dark']");
    expect(printBlock).toContain(":root[data-theme='sepia']");
  });
});
