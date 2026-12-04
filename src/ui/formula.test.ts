import { describe, expect, it } from 'vitest';
import { formulaAllowed } from './formula';
import { parseHash } from './router';

describe('formulario (UAC-21)', () => {
  it('disponibile in Allenamento, Teoria e Guide', () => {
    for (const h of ['#/allenamento', '#/allenamento/2.2/sched.rr', '#/teoria/2-2', '#/guide']) {
      expect(formulaAllowed(parseHash(h).route), h).toBe(true);
    }
  });
  it('non disponibile in Simulazione (prova in corso, condivisa o revisione)', () => {
    for (const h of ['#/simulazione', '#/simulazione/condivisa/123']) {
      expect(formulaAllowed(parseHash(h).route), h).toBe(false);
    }
    expect(formulaAllowed(null)).toBe(false);
  });
});
