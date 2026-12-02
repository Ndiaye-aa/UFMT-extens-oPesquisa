import { describe, it, expect } from 'vitest';
import { checkRequirements } from '../../src/services/requirements.js';

const robotica = {
  requisitos: {
    semestreMin: 3,
    coeficienteMin: 6.0,
    horarios: [{ dia: 'QUI', inicio: '14:00', fim: '16:00' }],
  },
};
const thiago = { semestre: 3, coeficiente: 6.62, disponibilidade: ['QUI-TARDE', 'SEX-MANHA'] };

describe('checkRequirements (RF12)', () => {
  it('Thiago atende os 3 requisitos da Robótica, como no protótipo', () => {
    const r = checkRequirements(thiago, robotica);
    expect(r.ok).toBe(true);
    expect(r.items.map((i) => [i.label, i.you])).toEqual([
      ['Semestre ≥ 3º', '3º'],
      ['Coeficiente ≥ 6,0', '6,62'],
      ['Disponível qui 14h–16h', undefined],
    ]);
  });
  it('aponta cada requisito não atendido', () => {
    const beatriz = { semestre: 4, coeficiente: 6.35, disponibilidade: ['SEG-MANHA'] };
    const gabriel = { semestre: 3, coeficiente: 5.9, disponibilidade: ['QUI-TARDE'] };
    expect(checkRequirements(beatriz, robotica).items.map((i) => i.ok)).toEqual([true, true, false]);
    const g = checkRequirements(gabriel, robotica);
    expect(g.ok).toBe(false);
    expect(g.items[1]).toMatchObject({ key: 'coeficiente', ok: false, you: '5,90' });
  });
  it('limites exatos contam como atendidos', () => {
    expect(
      checkRequirements({ semestre: 3, coeficiente: 6.0, disponibilidade: ['QUI-TARDE'] }, robotica).ok,
    ).toBe(true);
  });
  it('sem registro acadêmico nada é atendido', () => {
    const r = checkRequirements(null, robotica);
    expect(r.ok).toBe(false);
    expect(r.items.every((i) => !i.ok)).toBe(true);
    expect(r.items[0].you).toBe('—');
  });
  it('projeto sem requisitos: lista vazia e ok', () => {
    expect(
      checkRequirements(thiago, { requisitos: { semestreMin: 1, coeficienteMin: 0, horarios: [] } }),
    ).toEqual({ ok: true, items: [] });
    expect(checkRequirements(thiago, {})).toEqual({ ok: true, items: [] });
  });
  it('coeficiente com casas decimais no rótulo', () => {
    expect(checkRequirements(thiago, { requisitos: { coeficienteMin: 6.5 } }).items[0].label).toBe(
      'Coeficiente ≥ 6,5',
    );
  });
});
