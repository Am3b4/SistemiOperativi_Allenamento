# Design System & Accessibilità

Questa base grafica è già inclusa in `src/ui/styles.css` e `src/ui/components.css`. Non serve riscriverla da zero nei nuovi siti.

---

## 1. Temi, contrasto e palette (`src/ui/styles.css`)

- **Tema Sistema / Chiaro / Scuro** gestito via `data-theme="light" | "dark"` su `<html>` e `@media (prefers-color-scheme: dark)` (`src/ui/theme.ts`).
- **Alto contrasto WCAG AAA (≥ 7:1)** attivabile dal pannello Accessibilità (`data-contrast="high"`) oppure automaticamente via `@media (prefers-contrast: more)` e `@media (forced-colors: active)`.
- **Verifica automatica**: `scripts/contrast.test.mjs` calcola il rapporto di luminanza WCAG su tutte le coppie `--text`, `--muted`, `--accent`, `--notice-text`, `--ok`, `--ko` rispetto ai relativi sfondi (`≥ 4,5:1` standard, `≥ 7,0:1` in alto contrasto).

## 2. Preferenze di Accessibilità (`src/ui/a11y.ts`, `A11yDialog.tsx`)

- **Scala testo**: `100%` (default) / `112,5%` (`data-font="lg"`) / `125%` (`data-font="xl"`).
- **Lettura facilitata (DSA)** (`data-reading="dsa"`): aumenta `letter-spacing`, `word-spacing`, `line-height` e limita la larghezza massima dei paragrafi a `68ch` con allineamento a sinistra.
- **Movimenti ridotti**: `@media (prefers-reduced-motion: reduce)` azzera animazioni e transizioni.
- **Focus tastiera**: `:focus-visible` ad alto contrasto (`outline: 3px solid var(--accent); outline-offset: 2px`) su ogni controllo interattivo.
- **Annunciatore screen reader**: regione `aria-live="polite"` in `src/ui/App.tsx` al cambio pagina e notifiche `<ToastHost />` (`role="status"`).
- **Isolamento origin GitHub Pages**: `localStorage` usa chiavi prefissate con `so` (`so-theme`, `so-a11y`) così siti diversi sullo stesso dominio `github.io` non interferiscono tra loro.

## 3. Header responsive e navigazione

- **Desktop (> 1240 px)**: logo/titolo, link `<nav>` e gruppo `.header-actions` (`Accessibilità`, `Tema` ed eventuali azioni extra) su una sola riga compatta.
- **Schermi medi (781 px – 1240 px, o font ingrandito)**: prima riga = titolo + `.header-actions`, seconda riga = link di navigazione a tutta larghezza.
- **Mobile (≤ 780 px)**: comparsa automatica del pulsante `.nav-toggle` («Menu») che apre/chiude `<nav>` e si richiude al cambio rotta.
- Tutti i target interattivi hanno altezza minima `44px`.

## 4. Stampa PDF (`@media print` in `src/ui/components.css`)

- Forza esplicitamente `--text: #000000 !important`, `background: #ffffff !important` e `color-scheme: light !important` **anche quando è attivo il tema scuro**, evitando PDF grigi illeggibili.
- Nasconde automaticamente header, footer, toolbar, pulsanti condividi, toast e modali.
