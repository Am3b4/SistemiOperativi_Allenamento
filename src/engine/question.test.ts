// UAC-2: buildQuestion e validazione degli item.
import { describe, expect, it } from 'vitest';
import { buildQuestion, validateItem, type BankItem } from './question';

const item: BankItem = {
  id: 'b:2.2:001',
  kind: 'sched.teoria',
  difficulty: 1,
  stem: 'Quale metrica misura il tempo dall’arrivo alla prima esecuzione?',
  answer: 'Tempo di risposta',
  distractors: ['Turnaround', 'Tempo di attesa', 'Throughput', 'Quanto di tempo'],
  explanation: 'Risposta = primo avvio − arrivo.',
  notes: [
    'Turnaround arriva fino al completamento.',
    undefined,
    'È un tasso, non un tempo.',
    'È un parametro del Round Robin.',
  ],
};

describe('buildQuestion', () => {
  it('5 opzioni distinte e correct punta alla risposta, su molti seed', () => {
    const positions = new Set<number>();
    for (let seed = 0; seed < 300; seed++) {
      const q = buildQuestion(item, seed);
      expect(new Set(q.options).size).toBe(5);
      expect(q.options[q.correct]).toBe(item.answer);
      expect(q.notes[q.correct]).toBeUndefined();
      const iT = q.options.indexOf('Turnaround');
      expect(q.notes[iT]).toBe(item.notes![0]);
      expect(q.lesson).toBe('2.2');
      expect(q.topic).toBe('cpu.scheduling-base');
      expect(q.generated).toBe(false);
      positions.add(q.correct);
    }
    expect(positions.size).toBe(5);
  });

  it('stesso seed ⇒ stesso ordine', () => {
    expect(buildQuestion(item, 123).options).toEqual(buildQuestion(item, 123).options);
  });

  it('fixedOrder rispettato (risposta in ultima posizione o in answerPos)', () => {
    const fixed = { ...item, fixedOrder: true, answer: 'Tutte le precedenti' };
    for (let seed = 0; seed < 20; seed++) {
      const q = buildQuestion(fixed, seed);
      expect(q.options).toEqual([...item.distractors, 'Tutte le precedenti']);
      expect(q.correct).toBe(4);
    }
    const q = buildQuestion({ ...fixed, answerPos: 1 }, 5);
    expect(q.correct).toBe(1);
    expect(q.options[0]).toBe('Turnaround');
    expect(q.options[2]).toBe('Tempo di attesa');
  });

  it('kind sconosciuto ⇒ errore', () => {
    expect(() => buildQuestion({ ...item, kind: 'zzz.yyy' }, 1)).toThrow();
  });
});

describe('validateItem', () => {
  it('item valido', () => {
    expect(validateItem(item)).toEqual([]);
  });

  it('rileva opzioni duplicate, vuote, NaN, id e kind errati', () => {
    expect(
      validateItem({ ...item, distractors: ['Turnaround', 'turnaround ', 'X', 'Y'] }),
    ).toContain('opzioni non distinte');
    expect(validateItem({ ...item, answer: ' ' })).toContain('opzione vuota');
    expect(validateItem({ ...item, explanation: 'vale NaN ms' })).toContain(
      'testo con NaN/Infinity/undefined',
    );
    expect(validateItem({ ...item, explanation: 'vale undefined' })).toContain(
      'testo con NaN/Infinity/undefined',
    );
    // Il messaggio del linker non è un valore mancante.
    expect(validateItem({ ...item, stem: 'undefined reference to `f`' })).toEqual([]);
    expect(validateItem({ ...item, id: 'x1' })).toContain('id non valido: x1');
    expect(validateItem({ ...item, id: 'b:4.5b:012' })).toEqual([]);
    expect(validateItem({ ...item, kind: 'no.no' })).toContain('kind sconosciuto: no.no');
    expect(validateItem({ ...item, answerPos: 1 })).toContain('answerPos senza fixedOrder');
  });
});
