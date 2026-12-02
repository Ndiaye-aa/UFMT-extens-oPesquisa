import { describe, it, expect, beforeEach } from 'vitest';
import { createMockAdapter } from '../../src/api/mock-adapter.js';
import { all } from '../../src/api/mock/db.js';
import { periodoAtual, prazosRelatorio, toCsv } from '../../src/services/coordenacao.rules.js';
import * as svc from '../../src/services/coordenacao.service.js';
import { setSession } from '../../src/state/session.js';
import { useSeeds } from './setup-mock.js';

let token = 'mock.u-coord';
const api = createMockAdapter({ getToken: () => token, latency: [0, 0] });
const call = (m, p, b) => api.request(m, p, b);
const as = (who) => (token = `mock.${who}`);

beforeEach(async () => {
  as('u-coord');
  await useSeeds();
});

describe('regras da coordenação', () => {
  it('período letivo e prazos dos relatórios', () => {
    expect(periodoAtual('2027-03-02')).toBe('2027/1');
    expect(periodoAtual('2027-08-01')).toBe('2027/2');
    expect(periodoAtual('2027-01-15')).toBe('2027/1');
    expect(prazosRelatorio('2027/1').map((r) => r.prazo)).toEqual(['2027-04-30', '2027-07-31']);
    expect(prazosRelatorio('2027/2').map((r) => [r.tipo, r.prazo])).toEqual([
      ['PARCIAL', '2027-10-31'],
      ['FINAL', '2027-12-15'],
    ]);
  });
  it('CSV com ; e aspas quando preciso', () => {
    expect(
      toCsv(
        ['Nome', 'Horas'],
        [
          ['Ana; Clara', 26],
          ['João "Jota"', null],
        ],
      ),
    ).toBe('Nome;Horas\r\n"Ana; Clara";26\r\n"João ""Jota""";');
  });
});

describe('mock · coordenação', () => {
  it('só a coordenação acessa', async () => {
    as('u-ricardo');
    for (const path of [
      '/admin/dashboard',
      '/admin/proposals',
      '/admin/students',
      '/admin/extension-hours',
      '/admin/grants',
      '/admin/reports',
    ]) {
      await expect(call('GET', path)).rejects.toMatchObject({ status: 403 });
    }
  });
  it('painel: indicadores dos dados, acúmulos e propostas', async () => {
    const d = await call('GET', '/admin/dashboard');
    expect(d.periodo).toBe('2027/1');
    expect(d.stats).toMatchObject({ propostasAguardando: 3, relatoriosAtrasados: 3 });
    expect(d.stats.projetosAtivos).toBe(
      all('projects').filter((p) => ['INSCRICOES_ABERTAS', 'EM_ANDAMENTO'].includes(p.situacao)).length,
    );
    expect(d.acumulos.map((a) => a.nome).sort()).toEqual(['Heitor Campos', 'Maria Souza']);
    expect(d.acumulos.find((a) => a.nome === 'Maria Souza').projetos).toHaveLength(2);
    expect(d.propostas.map((p) => p.titulo)).toEqual(
      expect.arrayContaining(['IA para triagem no SUS', 'Cine Debate Universitário']),
    );
    expect(d.novidades).toEqual([]);
  });
  it('passos 2→3: proposta nova aparece como novidade e a aprovação abre as inscrições', async () => {
    as('u-ricardo');
    const p = await call('POST', '/proposals', {
      titulo: 'Robótica Avançada nas Escolas',
      modalidade: 'EXTENSAO',
      periodo: '2027/1',
      unidade: 'Instituto de Computação',
      descricao: 'Continuação da Robótica nas Escolas, com competições.',
      vagas: 6,
      cargaHoraria: 80,
      inscricoesInicio: '2027-03-02',
      inscricoesFim: '2027-03-30',
      requisitos: { semestreMin: 1, coeficienteMin: 0, horarios: [] },
      plano: [{ etapa: 'A', periodo: 'mar' }],
    });
    as('u-coord');
    const d = await call('GET', '/admin/dashboard');
    expect(d.stats.propostasAguardando).toBe(4);
    expect(d.novidades[0].texto).toBe(
      'Nova proposta recebida: Robótica Avançada nas Escolas, de Prof. Dr. Ricardo Lima, aguarda aprovação.',
    );
    expect((await call('GET', '/admin/proposals'))[0].id).toBe(p.id);

    const aprovado = await call('PATCH', `/proposals/${p.id}/decision`, { decisao: 'APROVAR' });
    expect(aprovado.situacao).toBe('INSCRICOES_ABERTAS');
    expect(
      all('reports')
        .filter((r) => r.projectId === p.id)
        .map((r) => r.prazo),
    ).toEqual(['2027-04-30', '2027-07-31']);
    expect(
      all('notifications').some((n) => n.userId === 'u-ricardo' && n.texto.includes('foi aprovada')),
    ).toBe(true);
    await expect(call('PATCH', `/proposals/${p.id}/decision`, { decisao: 'APROVAR' })).rejects.toMatchObject({
      code: 'ALREADY_DECIDED',
    });
    as('u-thiago');
    expect((await call('GET', '/projects?q=avancada')).total).toBe(1);
  });
  it('recusar exige motivo', async () => {
    await expect(
      call('PATCH', '/proposals/p-cine/decision', { decisao: 'INDEFERIR', motivo: 'não' }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(call('PATCH', '/proposals/p-cine/decision', { decisao: 'X' })).rejects.toMatchObject({
      status: 422,
    });
    await expect(call('PATCH', '/proposals/nada/decision', { decisao: 'APROVAR' })).rejects.toMatchObject({
      status: 404,
    });
    const r = await call('PATCH', '/proposals/p-cine/decision', {
      decisao: 'INDEFERIR',
      motivo: 'Falta orçamento para os ingressos.',
    });
    expect(r.situacao).toBe('REPROVADA');
  });
  it('RF24: alunos com projetos, horas e bolsas; busca e só ativos', async () => {
    const list = await call('GET', '/admin/students');
    expect(list[0].acumulo).toBe(true);
    const thiago = list.find((s) => s.nome === 'Thiago Moreira Teles');
    expect(thiago).toMatchObject({ rga: '202511310001', projetosAtivos: 1, bolsasAtivas: 1, acumulo: false });
    expect(thiago.horas).toMatchObject({ extensao: 26, pesquisa: 0, emCurso: 8, total: 26 });
    expect(thiago.projetos.map((p) => p.status).sort()).toEqual(['APROVADA', 'CONCLUIDA']);
    expect((await call('GET', '/admin/students?q=202511310001')).map((s) => s.nome)).toEqual([
      'Thiago Moreira Teles',
    ]);
    expect((await call('GET', '/admin/students?inProject=true')).every((s) => s.projetosAtivos > 0)).toBe(
      true,
    );
  });
  it('RF25: horas por modalidade, totais e ordem', async () => {
    const h = await call('GET', '/admin/extension-hours');
    expect(h.alunos[0]).toMatchObject({ nome: 'Lucas Pereira', extensao: 60, total: 60 });
    expect(h.totais.extensao).toBe(86);
    expect((await call('GET', '/admin/extension-hours?q=thiago')).alunos).toHaveLength(1);
  });
  it('bolsas: acúmulos, cotas e encerrar a excedente', async () => {
    const g = await call('GET', '/admin/grants');
    const maria = g.acumulos.find((a) => a.nome === 'Maria Souza');
    expect(maria.bolsas.map((b) => b.projeto).sort()).toEqual([
      'Dados Abertos da Prefeitura de Cuiabá',
      'Robótica nas Escolas Públicas de Cuiabá',
    ]);
    expect(g.projetos.find((p) => p.id === 'p-robotica')).toMatchObject({
      CNPQ: { total: 3, usadas: 2 },
      PROEC: { total: 2, usadas: 1 },
    });
    const ended = await call(
      'DELETE',
      `/admin/grants/${maria.bolsas.find((b) => b.projeto.startsWith('Dados')).id}`,
    );
    expect(ended.ativa).toBe(false);
    expect(
      all('notifications')
        .filter((n) => n.tipo === 'BOLSA')
        .map((n) => n.userId)
        .sort(),
    ).toEqual(['u-helena', 'u-maria']);
    expect((await call('GET', '/admin/grants')).acumulos.map((a) => a.nome)).not.toContain('Maria Souza');
    await expect(call('DELETE', `/admin/grants/${ended.id}`)).rejects.toMatchObject({ code: 'NOT_ACTIVE' });
    await expect(call('DELETE', '/admin/grants/nada')).rejects.toMatchObject({ status: 404 });
  });
  it('relatórios: atrasados primeiro; aceitar e devolver com comentário', async () => {
    const list = await call('GET', '/admin/reports');
    expect(list.slice(0, 3).every((r) => r.statusExibido === 'ATRASADO')).toBe(true);
    await expect(call('PATCH', '/reports/r-rob-2/review', { decisao: 'ACEITAR' })).rejects.toMatchObject({
      code: 'NOT_SUBMITTED',
    });
    as('u-ricardo');
    await call('POST', '/reports/r-rob-2/submit', { resumo: 'Oficinas realizadas em março.' });
    as('u-coord');
    await expect(
      call('PATCH', '/reports/r-rob-2/review', { decisao: 'DEVOLVER', comentario: 'curto' }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(call('PATCH', '/reports/r-rob-2/review', { decisao: 'X' })).rejects.toMatchObject({
      status: 422,
    });
    const back = await call('PATCH', '/reports/r-rob-2/review', {
      decisao: 'DEVOLVER',
      comentario: 'Inclua a lista de presença das oficinas.',
    });
    expect(back).toMatchObject({
      status: 'PENDENTE',
      comentario: 'Inclua a lista de presença das oficinas.',
    });
    as('u-ricardo');
    await call('POST', '/reports/r-rob-2/submit', { resumo: 'Oficinas realizadas em março, com presença.' });
    as('u-coord');
    expect((await call('PATCH', '/reports/r-rob-2/review', { decisao: 'ACEITAR' })).status).toBe('ACEITO');
    await expect(call('PATCH', '/reports/nada/review', {})).rejects.toMatchObject({ status: 404 });
  });
  it('passo 12: certificado emitido vira novidade e as horas entram no painel', async () => {
    as('u-ricardo');
    await call('POST', '/reports/r-rob-3/submit', { resumo: 'Mostra final realizada nas escolas.' });
    await call('POST', '/projects/p-robotica/conclusion', {});
    as('u-coord');
    const d = await call('GET', '/admin/dashboard');
    expect(d.novidades[0]).toMatchObject({
      tipo: 'CERTIFICADO',
      texto: expect.stringContaining('+120 h de extensão e mais'),
    });
    const maria = (await call('GET', '/admin/students?q=maria')).find((s) => s.nome === 'Maria Souza');
    expect(maria.horas.total).toBe(120);
  });
});

describe('coordenacao.service', () => {
  it('chama os endpoints pelo client', async () => {
    setSession({
      user: { id: 'u-coord', nome: 'C', email: 'c@x', role: 'COORDENACAO' },
      token: 'mock.u-coord',
    });
    expect((await svc.getDashboard()).stats.relatoriosAtrasados).toBe(3);
    expect((await svc.listProposals()).length).toBe(3);
    expect((await svc.approveProposal('p-ia-sus')).situacao).toBe('INSCRICOES_ABERTAS');
    expect((await svc.rejectProposal('p-cine', 'Sem orçamento neste semestre.')).situacao).toBe('REPROVADA');
    expect((await svc.listStudents({ q: 'thiago', inProject: true })).length).toBe(1);
    expect((await svc.listStudents()).length).toBeGreaterThan(10);
    expect((await svc.listHours({ q: 'lucas' })).alunos[0].total).toBe(60);
    expect((await svc.listHours()).alunos.length).toBeGreaterThan(1);
    const g = await svc.listGrantsOverview();
    expect((await svc.endGrantAsCoord(g.acumulos[0].bolsas[0].id)).ativa).toBe(false);
    const reports = await svc.listAllReports();
    expect(reports.length).toBeGreaterThan(5);
    expect((await svc.acceptReport('r-rob-1').catch((e) => e)).code).toBe('NOT_SUBMITTED');
    expect((await svc.returnReport('r-rob-1', 'xxxxxxxxxxxx').catch((e) => e)).code).toBe('NOT_SUBMITTED');
  });
});
