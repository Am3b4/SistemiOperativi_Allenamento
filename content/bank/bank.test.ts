// UAC-8 (struttura degli item di banca) e UAC-9 (≥ 25 quesiti per lezione).
import { describe, expect, it } from 'vitest';
import { kindById } from '../kinds';
import { LESSONS } from '../topics';
import { buildQuestion, validateItem } from '../../src/engine/question';
import { BANK_LESSONS, loadBank, loadBanks } from './index';

const MIN_PER_LESSON = 25;
/** Quota massima di item in cui la risposta è strettamente l'opzione più lunga. */
const MAX_ANSWER_LONGEST = 0.4;

describe('banca di teoria', () => {
  it('id univoci in tutte le banche', async () => {
    const ids = (await loadBanks()).map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ogni lezione disponibile ha una banca', () => {
    expect([...BANK_LESSONS]).toEqual(LESSONS.filter((l) => l.available).map((l) => l.id));
  });

  for (const lesson of BANK_LESSONS) {
    it(`Lez. ${lesson}: item validi, kind di teoria della stessa lezione`, async () => {
      const bank = await loadBank(lesson);
      for (const item of bank) {
        const errs = validateItem(item);
        expect(errs, `${item.id}: ${errs.join(', ')}`).toEqual([]);
        expect(item.id.startsWith(`b:${lesson}:`), item.id).toBe(true);
        const k = kindById(item.kind)!;
        expect(k.lesson, item.id).toBe(lesson);
        expect(k.mode, item.id).toBe('teoria');
        const q = buildQuestion(item, 7);
        expect(q.options[q.correct]).toBe(item.answer);
      }
      // La risposta non deve essere riconoscibile perché è sistematicamente la più lunga.
      const longest = bank.filter((it) => {
        const others = Math.max(...it.distractors.map((d) => d.length));
        return it.answer.length > others;
      }).length;
      if (bank.length > 0) {
        expect(longest / bank.length, `Lez. ${lesson}: risposta più lunga`).toBeLessThanOrEqual(
          MAX_ANSWER_LONGEST,
        );
      }
      expect(bank.length, `Lez. ${lesson}`).toBeGreaterThanOrEqual(MIN_PER_LESSON);
    });
  }
});
