import { describe, it, expect, beforeEach } from 'vitest';
import { createMockAdapter } from '../../src/api/mock-adapter.js';
import { all, save } from '../../src/api/mock/db.js';
import { useSeeds } from './setup-mock.js';

let token = 'mock.u-ricardo';
const api = createMockAdapter({ getToken: () => token, latency: [0, 0] });
const call = (m, p, b) => api.request(m, p, b);
const as = (who) => (token = `mock.${who}`);
const roboticaEnrollment = (userId) =>
  all('enrollments').find((e) => e.projectId === 'p-robotica' && e.userId === userId);

beforeEach(async () => {
  as('u-ricardo');
  await useSeeds();
});

describe('meus projetos e proposta (RF16)', () => {
  it('lista só os projetos do docente, com contadores', async () => {
    const list = await call('GET', '/me/projects');
    expect(list.map((p) => p.id)).toEqual(['p-robotica']);
    expect(list[0].stats).toEqual({ inscritos: 11, emAnalise: 6, aprovados: 4 });
    as('u-thiago');
    await expect(call('GET', '/me/projects')).rejects.toMatchObject({ status: 403 });
  });
  it('proposta válida vira projeto em aprovação, fora do catálogo', async () => {
    const p = await call('POST', '/proposals', {
      titulo: 'Robótica Avançada nas Escolas',
      modalidade: 'EXTENSAO',
      periodo: '2027/2',
      unidade: 'Instituto de Computação',
      descricao: 'Continuação da Robótica nas Escolas, com competições entre escolas.',
      objetivos: [' Competição ', ''],
      vagas: 6,
      cargaHoraria: 80,
      inscricoesInicio: '2027-07-01',
      inscricoesFim: '2027-07-20',
      requisitos: { semestreMin: 3, coeficienteMin: 6, horarios: [] },
      plano: [
        { etapa: 'Preparação', periodo: 'ago' },
        { etapa: '  ', periodo: '' },
      ],
    });
    expect(p).toMatchObject({
      situacao: 'EM_APROVACAO',
      docenteId: 'u-ricardo',
      objetivos: ['Competição'],
      plano: [{ etapa: 'Preparação', periodo: 'ago' }],
    });
    expect((await call('GET', '/me/projects')).map((x) => x.situacao)).toEqual([
      'INSCRICOES_ABERTAS',
      'EM_APROVACAO',
    ]);
    as('u-thiago');
    expect((await call('GET', '/projects?q=avancada')).total).toBe(0);
  });
  it('proposta inválida devolve erros por campo; discente não propõe', async () => {
    await expect(call('POST', '/proposals', { titulo: 'x' })).rejects.toMatchObject({
      status: 422,
      fields: expect.objectContaining({ titulo: expect.any(String) }),
    });
    as('u-thiago');
    await expect(call('POST', '/proposals', {})).rejects.toMatchObject({ status: 403 });
  });
});

describe('seleção (RF17, RF18, RNF03)', () => {
  it('candidatos do passo 8, com requisitos e dados da seleção', async () => {
    const { project, candidates, dadosVisiveis } = await call('GET', '/projects/p-robotica/candidates');
    expect(project).toMatchObject({ vagas: 8, vagasRestantes: 4 });
    expect(dadosVisiveis).toBe(true);
    const by = Object.fromEntries(candidates.map((c) => [c.nome, c]));
    expect(by['Maria Souza']).toMatchObject({
      status: 'APROVADA',
      rga: '202311310014',
      coeficiente: 8.42,
      requisitos: { atendidos: 3, total: 3 },
    });
    expect(by['Beatriz Rocha'].requisitos).toMatchObject({ atendidos: 2, total: 3 });
    expect(by['Gabriel Martins'].status).toBe('INDEFERIDA');
  });
  it('RGA e coeficiente somem quando a seleção acaba (coordenação continua vendo)', async () => {
    const projects = all('projects');
    projects.find((p) => p.id === 'p-robotica').situacao = 'EM_ANDAMENTO';
    save('projects', projects);
    save(
      'enrollments',
      all('enrollments').map((e) => (e.status === 'EM_ANALISE' ? { ...e, status: 'INDEFERIDA' } : e)),
    );
    const res = await call('GET', '/projects/p-robotica/candidates');
    expect(res.dadosVisiveis).toBe(false);
    expect(res.candidates.every((c) => c.rga === null && c.coeficiente === null)).toBe(true);
    as('u-coord');
    expect((await call('GET', '/projects/p-robotica/candidates')).candidates[0].rga).not.toBeNull();
  });
  it('só o docente responsável vê e decide', async () => {
    as('u-helena');
    await expect(call('GET', '/projects/p-robotica/candidates')).rejects.toMatchObject({ status: 403 });
    await expect(
      call('PATCH', `/enrollments/${roboticaEnrollment('u-lucas').id}/decision`, { decisao: 'APROVAR' }),
    ).rejects.toMatchObject({ status: 403 });
    as('u-coord');
    await expect(
      call('PATCH', `/enrollments/${roboticaEnrollment('u-lucas').id}/decision`, { decisao: 'APROVAR' }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('aprovar avisa o discente e para no limite de vagas', async () => {
    const e = await call('PATCH', `/enrollments/${roboticaEnrollment('u-lucas').id}/decision`, {
      decisao: 'APROVAR',
    });
    expect(e.status).toBe('APROVADA');
    expect(all('notifications').find((n) => n.userId === 'u-lucas').texto).toContain('aprovada');
    const pendentes = all('enrollments').filter(
      (x) => x.projectId === 'p-robotica' && x.status === 'EM_ANALISE',
    );
    for (const x of pendentes.slice(0, 3))
      await call('PATCH', `/enrollments/${x.id}/decision`, { decisao: 'APROVAR' });
    expect((await call('GET', '/projects/p-robotica')).vagasRestantes).toBe(0);
    await expect(
      call('PATCH', `/enrollments/${pendentes[3].id}/decision`, { decisao: 'APROVAR' }),
    ).rejects.toMatchObject({ status: 409, code: 'NO_VACANCIES', message: 'Limite de 8 vagas atingido.' });
    await expect(
      call('PATCH', `/enrollments/${e.id}/decision`, { decisao: 'INDEFERIR', motivo: 'x'.repeat(20) }),
    ).rejects.toMatchObject({ code: 'ALREADY_DECIDED' });
  });
  it('indeferir exige motivo e o discente lê o texto', async () => {
    const id = roboticaEnrollment('u-beatriz').id;
    await expect(
      call('PATCH', `/enrollments/${id}/decision`, { decisao: 'INDEFERIR', motivo: 'curto' }),
    ).rejects.toMatchObject({ status: 422, fields: { motivo: expect.any(String) } });
    await expect(call('PATCH', `/enrollments/${id}/decision`, { decisao: 'TALVEZ' })).rejects.toMatchObject({
      status: 422,
    });
    await call('PATCH', `/enrollments/${id}/decision`, {
      decisao: 'INDEFERIR',
      motivo: ' Sem disponibilidade às quintas à tarde. ',
    });
    as('u-beatriz');
    const mine = await call('GET', '/me/enrollments');
    expect(mine.find((x) => x.projectId === 'p-robotica')).toMatchObject({
      status: 'INDEFERIDA',
      motivo: 'Sem disponibilidade às quintas à tarde.',
    });
  });
  it('inscrição inexistente', async () => {
    await expect(call('PATCH', '/enrollments/nada/decision', { decisao: 'APROVAR' })).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('reuniões e frequência (RF19, RF20)', () => {
  it('lista em ordem; agenda e avisa os aprovados', async () => {
    expect((await call('GET', '/projects/p-robotica/meetings')).map((m) => [m.pauta, m.resumo])).toEqual([
      ['Planejamento', { presentes: 3, total: 4 }],
      ['Oficina 1 — sensores', null],
      ['Oficina 2 — sensores', null],
    ]);
    const m = await call('POST', '/projects/p-robotica/meetings', {
      pauta: 'Planejamento da oficina 3',
      inicio: '2027-03-25T18:00:00.000Z',
      local: 'Sala 12 · IC',
      duracaoHoras: 4,
    });
    expect(m).toMatchObject({ homologadaEm: null, avisarPorEmail: true });
    const avisos = all('notifications').filter((n) => n.tipo === 'REUNIAO');
    expect(avisos.map((n) => n.userId).sort()).toEqual(['u-d02', 'u-d03', 'u-joao', 'u-maria']);
    expect(avisos[0].texto).toContain('qui, 25/03 às 14h, Sala 12 · IC');
  });
  it('valida pauta, data no passado, local e duração', async () => {
    await expect(
      call('POST', '/projects/p-robotica/meetings', {
        pauta: 'x',
        inicio: '2027-02-01T18:00:00Z',
        local: '',
        duracaoHoras: 20,
      }),
    ).rejects.toMatchObject({
      fields: {
        pauta: expect.any(String),
        data: expect.any(String),
        local: expect.any(String),
        duracaoHoras: expect.any(String),
      },
    });
    await expect(
      call('POST', '/projects/p-robotica/meetings', { pauta: 'Ok ok', inicio: 'lixo', local: 'X' }),
    ).rejects.toMatchObject({ fields: { data: expect.any(String) } });
    as('u-helena');
    await expect(call('POST', '/projects/p-robotica/meetings', {})).rejects.toMatchObject({ status: 403 });
  });
  it('chamada: aprovados entram (inclusive quem acabou de ser aprovado); homologar trava', async () => {
    await call('PATCH', `/enrollments/${roboticaEnrollment('u-lucas').id}/decision`, { decisao: 'APROVAR' });
    const { rows } = await call('GET', '/meetings/m-rob-02/attendance');
    expect(rows.map((r) => r.nome)).toContain('Lucas Pereira');
    expect(rows.every((r) => r.presente === null)).toBe(true);

    await expect(
      call('PUT', '/meetings/m-rob-02/attendance', {
        presencas: rows.slice(1).map((r) => ({ userId: r.userId, presente: true })),
      }),
    ).rejects.toMatchObject({ status: 422 });
    const res = await call('PUT', '/meetings/m-rob-02/attendance', {
      presencas: rows.map((r) => ({
        userId: r.userId,
        presente: r.nome !== 'João Teodoro',
        observacao: r.nome === 'João Teodoro' ? ' Atestado ' : '',
      })),
    });
    expect(res.meeting.resumo).toEqual({ presentes: 4, total: 5 });
    const joao = res.rows.find((r) => r.nome === 'João Teodoro');
    expect(joao).toMatchObject({ presente: false, horas: 0, observacao: 'Atestado' });
    expect(res.rows.find((r) => r.nome === 'Maria Souza').horas).toBe(4);
    await expect(call('PUT', '/meetings/m-rob-02/attendance', { presencas: [] })).rejects.toMatchObject({
      status: 409,
    });
    await expect(call('GET', '/meetings/nada/attendance')).rejects.toMatchObject({ status: 404 });
    await expect(call('PUT', '/meetings/nada/attendance', {})).rejects.toMatchObject({ status: 404 });
  });
});
