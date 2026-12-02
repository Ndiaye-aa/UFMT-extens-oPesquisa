import { describe, it, expect } from 'vitest';
import * as r from '../../src/services/progress.rules.js';

describe('regras de acompanhamento', () => {
  it('frequência e horas', () => {
    const rows = [
      { presente: true, horas: 4 },
      { presente: false, horas: 0 },
      { presente: true, horas: 4 },
      { presente: true, horas: 4 },
    ];
    expect(r.attendanceRate(rows)).toBe(0.75);
    expect(r.hoursFrom(rows)).toBe(12);
    expect(r.attendanceRate([])).toBeNull();
    expect(r.attendanceRate([{ presente: null, horas: 0 }])).toBeNull();
  });
  it('certificado exige 75% (sem reunião homologada também vale)', () => {
    expect(r.certificateEligible(0.75)).toBe(true);
    expect(r.certificateEligible(0.74)).toBe(false);
    expect(r.certificateEligible(null)).toBe(true);
  });
  it('acúmulo: mesma pessoa com bolsa ativa em dois projetos; bolsa encerrada não conta', () => {
    const g = [
      { userId: 'a', projectId: 'p1', fim: null },
      { userId: 'a', projectId: 'p2', fim: null },
      { userId: 'b', projectId: 'p1', fim: null },
      { userId: 'b', projectId: 'p2', fim: '2027-01-01' },
      { userId: 'c', projectId: 'p3', fim: '2027-03-02' },
      { userId: 'c', projectId: 'p1', fim: null },
    ];
    expect([...r.grantAccumulation(g, '2027-03-02')]).toEqual([['a', ['p1', 'p2']]]);
    expect(r.grantActive({ fim: '2027-03-03' }, '2027-03-02')).toBe(true);
    expect(r.grantActive({ fim: '2027-03-02' }, '2027-03-02')).toBe(false);
    expect(r.grantActive({ fim: '2027-03-01' }, '2027-03-02')).toBe(false);
  });
  it('relatório atrasado e próximo prazo', () => {
    expect(r.reportStatus({ status: 'PENDENTE', prazo: '2027-03-01' }, '2027-03-02')).toBe('ATRASADO');
    expect(r.reportStatus({ status: 'PENDENTE', prazo: '2027-03-02' }, '2027-03-02')).toBe('PENDENTE');
    expect(r.reportStatus({ status: 'ENVIADO', prazo: '2027-01-01' }, '2027-03-02')).toBe('ENVIADO');
    expect(
      r.nextDeadline([
        { status: 'ACEITO', prazo: '2027-01-01' },
        { status: 'PENDENTE', prazo: '2027-07-31' },
        { status: 'PENDENTE', prazo: '2027-03-31' },
      ]),
    ).toBe('2027-03-31');
    expect(r.nextDeadline([])).toBeNull();
  });
  it('código verificador: formato e normalização do que foi digitado', () => {
    const code = r.verifierCode(new Uint8Array([0x7f, 0x3a, 0x92, 0xc1, 0xb0, 0x4d]));
    expect(code).toBe('UFMT-EXT-7F3A-92C1-B04D');
    expect(r.VERIFIER_PATTERN.test(code)).toBe(true);
    expect(r.normalizeCode(' ufmt-ext-7f3a 92c1 b04d ')).toBe(code);
    expect(r.normalizeCode('7F3A92C1B04D')).toBe(code);
    expect(r.normalizeCode('UFMT-EXT-7F3A')).toBeNull();
    expect(r.normalizeCode('UFMT-EXT-ZZZZ-ZZZZ-ZZZZ')).toBeNull();
    expect(r.normalizeCode(null)).toBeNull();
  });
  it('dias entre datas', () => expect(r.daysBetween('2027-03-02', '2027-03-04')).toBe(2));
});
