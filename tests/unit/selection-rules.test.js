import { describe, it, expect } from 'vitest';
import {
  vagasRestantes,
  motivoValido,
  periodosDisponiveis,
  validateProposal,
  attendanceSummary,
} from '../../src/services/selection.rules.js';
import { formatTime, formatMeeting, localDate, cuiabaToIso } from '../../src/utils/format.js';

const valid = {
  titulo: 'Robótica Avançada nas Escolas',
  modalidade: 'EXTENSAO',
  periodo: '2027/1',
  unidade: 'Instituto de Computação',
  descricao: 'Oficinas de robótica com kits Arduino em escolas públicas.',
  objetivos: ['Formar alunos'],
  vagas: 6,
  cargaHoraria: 80,
  inscricoesInicio: '2027-03-02',
  inscricoesFim: '2027-03-20',
  requisitos: {
    semestreMin: 2,
    coeficienteMin: 6,
    horarios: [{ dia: 'QUI', inicio: '14:00', fim: '16:00' }],
  },
  plano: [{ etapa: 'Capacitação', periodo: 'mar' }],
};

describe('regras do docente', () => {
  it('vagas restantes contam aprovadas e concluídas', () => {
    const e = [
      { status: 'APROVADA' },
      { status: 'CONCLUIDA' },
      { status: 'EM_ANALISE' },
      { status: 'INDEFERIDA' },
    ];
    expect(vagasRestantes({ vagas: 8 }, e)).toBe(6);
    expect(vagasRestantes({ vagas: 1 }, e)).toBe(0);
  });
  it('motivo precisa de 10 caracteres úteis', () => {
    expect(motivoValido('  curto  ')).toBe(false);
    expect(motivoValido(null)).toBe(false);
    expect(motivoValido('Sem disponibilidade às quintas')).toBe(true);
  });
  it('períodos: o atual e os dois seguintes', () => {
    expect(periodosDisponiveis('2027-03-02')).toEqual(['2027/1', '2027/2', '2028/1']);
    expect(periodosDisponiveis('2027-09-10')).toEqual(['2027/2', '2028/1', '2028/2']);
  });
  it('proposta válida não tem erros', () => expect(validateProposal(valid, '2027-03-02')).toEqual({}));
  it('aponta cada campo inválido', () => {
    const e = validateProposal(
      {
        titulo: 'Curto',
        modalidade: 'X',
        periodo: '2020/1',
        unidade: ' ',
        descricao: 'pouco',
        vagas: 0,
        cargaHoraria: 1.5,
        inscricoesInicio: '2027-03-01',
        inscricoesFim: '2027-02-01',
        requisitos: {
          semestreMin: 0,
          coeficienteMin: 11,
          horarios: [{ dia: 'QUI', inicio: '16:00', fim: '14:00' }],
        },
        plano: [{ etapa: '  ', periodo: '' }],
      },
      '2027-03-02',
    );
    expect(Object.keys(e).sort()).toEqual(
      [
        'titulo',
        'modalidade',
        'periodo',
        'unidade',
        'descricao',
        'vagas',
        'cargaHoraria',
        'inscricoesInicio',
        'inscricoesFim',
        'semestreMin',
        'coeficienteMin',
        'horarios',
        'plano',
      ].sort(),
    );
  });
  it('datas e plano: casos de borda', () => {
    expect(
      validateProposal({ ...valid, inscricoesInicio: '', inscricoesFim: 'x' }, '2027-03-02'),
    ).toMatchObject({
      inscricoesInicio: expect.any(String),
      inscricoesFim: expect.any(String),
    });
    expect(
      validateProposal({ ...valid, plano: [{ etapa: 'A', periodo: '' }] }, '2027-03-02').plano,
    ).toContain('período');
    expect(validateProposal({ ...valid, requisitos: {} }, '2027-03-02')).toHaveProperty('semestreMin');
    expect(validateProposal({}, '2027-03-02')).toHaveProperty('plano');
  });
  it('resumo da chamada', () =>
    expect(attendanceSummary([{ presente: true }, { presente: false }, { presente: null }])).toEqual({
      presentes: 1,
      total: 3,
    }));
});

describe('horário de Cuiabá', () => {
  it('converte e formata no fuso do campus', () => {
    const iso = cuiabaToIso('2027-03-25', '14:00');
    expect(iso).toBe('2027-03-25T18:00:00.000Z');
    expect(formatTime(iso)).toBe('14h');
    expect(formatTime(cuiabaToIso('2027-03-25', '18:30'))).toBe('18h30');
    expect(formatMeeting(iso)).toBe('qui, 25/03 às 14h');
    expect(localDate('2027-03-26T02:00:00Z')).toBe('2027-03-25');
  });
});
