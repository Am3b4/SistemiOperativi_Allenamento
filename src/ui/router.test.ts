import { describe, expect, it } from 'vitest';
import { href, parseHash, ROUTES } from './router';

describe('parseHash', () => {
  it('hash vuoto o radice → home', () => {
    expect(parseHash('')).toEqual({ route: 'home', params: [] });
    expect(parseHash('#')).toEqual({ route: 'home', params: [] });
    expect(parseHash('#/')).toEqual({ route: 'home', params: [] });
  });

  it('riconosce tutte le pagine principali', () => {
    for (const r of ROUTES.filter((x) => x.id !== 'home')) {
      expect(parseHash(`#${r.path}`).route).toBe(r.id);
    }
  });

  it('estrae i parametri e ignora la query', () => {
    expect(parseHash('#/teoria/scheda/?x=1')).toEqual({ route: 'teoria', params: ['scheda'] });
    expect(parseHash('#/Allenamento/T1')).toEqual({ route: 'allenamento', params: ['T1'] });
  });

  it('percorso sconosciuto → route null', () => {
    expect(parseHash('#/inesistente')).toEqual({ route: null, params: ['inesistente'] });
  });

  it('hash malformato con % non fa crashare parseHash', () => {
    expect(parseHash('#/teoria/%E0%A4%A')).toEqual({ route: null, params: [] });
  });
});

describe('href', () => {
  it('è l’inverso di parseHash', () => {
    expect(href('home')).toBe('#/');
    expect(href('teoria', 'scheda')).toBe('#/teoria/scheda');
    for (const r of ROUTES.filter((x) => x.id !== 'home')) {
      expect(parseHash(href(r.id, 'a b')).route).toBe(r.id);
    }
    expect(parseHash(href('teoria', 'a b')).params).toEqual(['a b']);
  });
});
