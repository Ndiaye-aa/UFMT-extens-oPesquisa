import { describe, it, expect } from 'vitest';
import { normalize, matchesQuery, plural } from '../../src/utils/text.js';
import { formatHorario, turnoDe, cargaLabel } from '../../src/services/labels.js';
import { today } from '../../src/utils/clock.js';

describe('texto', () => {
  it('normaliza acento e caixa', () => expect(normalize('  Computação ')).toBe('computacao'));
  it('busca exige todas as palavras, em qualquer campo', () => {
    const hay = ['Robótica nas Escolas', ['arduino', 'educação'], 'Prof. Ricardo'];
    expect(matchesQuery('robotica', hay)).toBe(true);
    expect(matchesQuery('ROBÓTICA educacao', hay)).toBe(true);
    expect(matchesQuery('robotica pantanal', hay)).toBe(false);
    expect(matchesQuery('   ', hay)).toBe(true);
  });
  it('plural', () => {
    expect(plural(1, 'projeto', 'projetos')).toBe('1 projeto');
    expect(plural(0, 'projeto', 'projetos')).toBe('0 projetos');
  });
});

describe('rótulos', () => {
  it('horário e turno', () => {
    expect(formatHorario({ dia: 'QUI', inicio: '14:00', fim: '16:00' })).toBe('qui 14h–16h');
    expect(formatHorario({ dia: 'SEG', inicio: '18:30', fim: '20:30' })).toBe('seg 18h30–20h30');
    expect(formatHorario({ dia: 'DOM', inicio: '09:00', fim: '10:00' })).toBe('dom 9h–10h');
    expect(turnoDe({ dia: 'TER', inicio: '08:00', fim: '11:00' })).toBe('TER-MANHA');
    expect(turnoDe({ dia: 'QUI', inicio: '14:00', fim: '16:00' })).toBe('QUI-TARDE');
    expect(turnoDe({ dia: 'SEX', inicio: '19:00', fim: '21:00' })).toBe('SEX-NOITE');
  });
  it('carga horária', () => {
    expect(cargaLabel({ cargaHoraria: 120 })).toBe('120 h');
    expect(cargaLabel({ cargaHoraria: 400, cargaSemanal: 20 })).toBe('20 h/sem');
  });
  it('hoje da demonstração', () => expect(today()).toBe('2027-03-02'));
});
