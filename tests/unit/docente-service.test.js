import { describe, it, expect, beforeEach } from 'vitest';
import * as svc from '../../src/services/docente.service.js';
import { navCounts } from '../../src/services/nav.service.js';
import { setSession, clearSession } from '../../src/state/session.js';
import { all } from '../../src/api/mock/db.js';
import { useSeeds } from './setup-mock.js';

beforeEach(async () => {
  await useSeeds();
  setSession({
    user: { id: 'u-ricardo', nome: 'Ricardo', email: 'r@x', role: 'DOCENTE' },
    token: 'mock.u-ricardo',
  });
});

describe('docente.service', () => {
  it('aprovação em lote para no limite e diz onde parou', async () => {
    const pend = (await svc.getCandidates('p-robotica')).candidates
      .filter((c) => c.status === 'EM_ANALISE')
      .map((c) => c.enrollmentId);
    expect(pend).toHaveLength(6);
    const res = await svc.approveMany(pend);
    expect(res.approved).toHaveLength(4);
    expect(res.stoppedAt).toBe(pend[4]);
    expect(res.error.code).toBe('NO_VACANCIES');
    expect((await svc.approveMany([])).error).toBeNull();
  });
  it('indeferir, agendar no horário de Cuiabá e homologar', async () => {
    const beatriz = (await svc.getCandidates('p-robotica')).candidates.find(
      (c) => c.nome === 'Beatriz Rocha',
    );
    expect((await svc.reject(beatriz.enrollmentId, 'Sem disponibilidade às quintas.')).status).toBe(
      'INDEFERIDA',
    );
    const m = await svc.scheduleMeeting('p-robotica', {
      pauta: 'Planejamento da oficina 3',
      data: '2027-03-25',
      hora: '14:00',
      local: 'Sala 12 · IC',
      duracaoHoras: 4,
      avisarPorEmail: true,
    });
    expect(m.inicio).toBe('2027-03-25T18:00:00.000Z');
    await expect(
      svc.scheduleMeeting('p-robotica', {
        pauta: 'X y z',
        data: '',
        hora: '',
        local: 'a',
        duracaoHoras: 4,
        avisarPorEmail: false,
      }),
    ).rejects.toMatchObject({ status: 422 });
    expect((await svc.listMeetings('p-robotica')).length).toBe(4);
    const att = await svc.getAttendance('m-rob-02');
    const res = await svc.homologate(
      'm-rob-02',
      att.rows.map((r) => ({ userId: r.userId, presente: true })),
    );
    expect(res.meeting.homologadaEm).not.toBeNull();
    expect(all('attendance').filter((a) => a.meetingId === 'm-rob-02')).toHaveLength(4);
  });
  it('proposta e meus projetos', async () => {
    await expect(svc.submitProposal({})).rejects.toMatchObject({ status: 422 });
    expect((await svc.listMyProjects())[0].stats.emAnalise).toBe(6);
  });
});

describe('contadores do menu', () => {
  it('docente vê candidatos em análise; outros perfis e erros não quebram o menu', async () => {
    expect(await navCounts('DOCENTE')).toEqual({ menu: { '/docente/selecao': 6 }, avisos: 0 });
    expect(await navCounts('COORDENACAO')).toEqual({ menu: {}, avisos: 0 });
    setSession({
      user: { id: 'u-thiago', nome: 'Thiago', email: 'a@x', role: 'DISCENTE' },
      token: 'mock.u-thiago',
    });
    expect(await navCounts('DISCENTE')).toEqual({ menu: { '/discente/avisos': 2 }, avisos: 2 });
    clearSession();
    expect(await navCounts('DOCENTE')).toEqual({ menu: {}, avisos: 0 });
  });
});
