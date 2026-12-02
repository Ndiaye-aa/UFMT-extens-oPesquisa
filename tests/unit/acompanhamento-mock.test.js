import { describe, it, expect, beforeEach } from 'vitest';
import { createMockAdapter } from '../../src/api/mock-adapter.js';
import { all } from '../../src/api/mock/db.js';
import { useSeeds } from './setup-mock.js';

let token;
const api = createMockAdapter({ getToken: () => token, latency: [0, 0] });
const call = (m, p, b) => api.request(m, p, b);
const as = (who) => (token = who ? `mock.${who}` : undefined);
const enr = (projectId, userId) =>
  all('enrollments').find((e) => e.projectId === projectId && e.userId === userId);

beforeEach(async () => {
  as('u-ricardo');
  await useSeeds();
});

describe('relatórios (RF21)', () => {
  it('lista com atraso calculado e envia', async () => {
    const list = await call('GET', '/projects/p-robotica/reports');
    expect(list.map((r) => [r.titulo, r.statusExibido])).toEqual([
      ['Plano de atividades', 'ACEITO'],
      ['Parcial · prestação de contas', 'PENDENTE'],
      ['Final de atividades', 'PENDENTE'],
    ]);
    await expect(call('POST', '/reports/r-rob-2/submit', { resumo: 'curto' })).rejects.toMatchObject({
      status: 422,
    });
    const r = await call('POST', '/reports/r-rob-2/submit', {
      resumo: 'Oficinas realizadas em três escolas.',
      arquivoNome: 'parcial.pdf',
    });
    expect(r).toMatchObject({ status: 'ENVIADO', arquivoNome: 'parcial.pdf' });
    await expect(call('POST', '/reports/r-rob-2/submit', { resumo: 'x'.repeat(30) })).rejects.toMatchObject({
      code: 'ALREADY_SUBMITTED',
    });
    await expect(call('POST', '/reports/nada/submit', {})).rejects.toMatchObject({ status: 404 });
    as('u-helena');
    await expect(call('POST', '/reports/r-rob-3/submit', { resumo: 'x'.repeat(30) })).rejects.toMatchObject({
      status: 403,
    });
  });
  it('relatórios atrasados de outros projetos (para a coordenação)', async () => {
    as('u-coord');
    expect((await call('GET', '/projects/p-inclusao/reports'))[0].statusExibido).toBe('ATRASADO');
  });
});

describe('desligamento (RF22)', () => {
  it('desliga com justificativa, encerra a bolsa e avisa', async () => {
    const joao = enr('p-robotica', 'u-joao');
    await expect(
      call('POST', `/enrollments/${joao.id}/termination`, { motivo: 'faltas' }),
    ).rejects.toMatchObject({ status: 422 });
    const e = await call('POST', `/enrollments/${joao.id}/termination`, {
      motivo: 'Quatro faltas consecutivas sem justificativa.',
    });
    expect(e).toMatchObject({ status: 'DESLIGADA', motivo: 'Quatro faltas consecutivas sem justificativa.' });
    expect(all('grants').find((g) => g.id === 'g-003').fim).toBe('2027-03-02');
    expect(all('notifications').some((n) => n.userId === 'u-joao' && n.texto.includes('vínculo'))).toBe(true);
    await expect(
      call('POST', `/enrollments/${joao.id}/termination`, { motivo: 'x'.repeat(20) }),
    ).rejects.toMatchObject({ code: 'NOT_ACTIVE' });
    // Sai da chamada das próximas reuniões.
    expect((await call('GET', '/meetings/m-rob-02/attendance')).rows.some((r) => r.userId === 'u-joao')).toBe(
      false,
    );
  });
});

describe('bolsas (RF23)', () => {
  it('painel de cotas e elegíveis', async () => {
    const g = await call('GET', '/projects/p-robotica/grants');
    expect(g.cotas).toEqual({ CNPQ: { total: 3, usadas: 2 }, PROEC: { total: 2, usadas: 1 } });
    expect(g.grants.map((x) => x.nome).sort()).toEqual(
      ['Bruno Henrique Lopes', 'João Teodoro', 'Maria Souza'].sort(),
    );
    expect(g.elegiveis).toEqual([{ userId: 'u-d03', nome: 'Camila Duarte', bolsaEm: [] }]);
  });
  it('vincula, recusa acúmulo e falta de cota, encerra', async () => {
    const lucas = enr('p-robotica', 'u-lucas');
    await call('PATCH', `/enrollments/${lucas.id}/decision`, { decisao: 'APROVAR' });
    await expect(
      call('POST', '/projects/p-robotica/grants', { userId: 'u-lucas', tipo: 'XYZ' }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      call('POST', '/projects/p-robotica/grants', { userId: 'u-beatriz', tipo: 'CNPQ' }),
    ).rejects.toMatchObject({ status: 422 });
    const g = await call('POST', '/projects/p-robotica/grants', { userId: 'u-lucas', tipo: 'PROEC' });
    expect(g).toMatchObject({ tipo: 'PROEC', modalidade: 'PIBEX', inicio: '2027-03-02', ativa: true });
    expect(all('notifications').some((n) => n.userId === 'u-lucas' && n.tipo === 'BOLSA')).toBe(true);
    // Sem cota PROEC (2/2) agora.
    const outro = enr('p-robotica', 'u-d03');
    await expect(
      call('POST', '/projects/p-robotica/grants', { userId: 'u-d03', tipo: 'PROEC' }),
    ).rejects.toMatchObject({ code: 'NO_GRANT_QUOTA' });
    expect(outro.status).toBe('APROVADA');
    expect((await call('DELETE', '/grants/g-001')).ativa).toBe(false);
    // Acúmulo: Maria ainda tem bolsa em Dados Abertos.
    await expect(call('DELETE', '/grants/g-001')).rejects.toMatchObject({ code: 'NOT_ACTIVE' });
    await expect(
      call('POST', '/projects/p-robotica/grants', { userId: 'u-maria', tipo: 'CNPQ' }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'GRANT_ACCUMULATION',
      message: expect.stringContaining('Dados Abertos'),
    });
    await expect(call('DELETE', '/grants/nada')).rejects.toMatchObject({ status: 404 });
  });
});

describe('conclusão e certificados (RF14, RNF07)', () => {
  it('exige relatório final, emite certificado só com 75% e encerra tudo', async () => {
    await expect(call('POST', '/projects/p-robotica/conclusion', {})).rejects.toMatchObject({
      code: 'FINAL_REPORT_MISSING',
    });
    await call('POST', '/reports/r-rob-3/submit', { resumo: 'Projeto concluído com a mostra final.' });
    // João falta na única reunião homologada que participou → abaixo de 75%.
    const res = await call('POST', '/projects/p-robotica/conclusion', {});
    expect(res.project).toMatchObject({ situacao: 'ENCERRADO', encerradoEm: '2027-03-02' });
    expect(res.certificadosEmitidos).toBe(3);
    expect(res.semCertificado).toEqual(['João Teodoro']);
    expect(enr('p-robotica', 'u-lucas').status).toBe('INDEFERIDA');
    expect(
      all('grants')
        .filter((g) => g.projectId === 'p-robotica')
        .every((g) => g.fim),
    ).toBe(true);
    const cert = all('certificates').find((c) => c.userId === 'u-maria' && c.projectId === 'p-robotica');
    expect(cert).toMatchObject({
      horas: 120,
      codigoVerificador: expect.stringMatching(/^UFMT-EXT-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/),
    });
    await expect(call('POST', '/projects/p-robotica/conclusion', {})).rejects.toMatchObject({
      code: 'NOT_RUNNING',
    });

    as(undefined);
    const v = await call('GET', `/certificates/${cert.codigoVerificador}/verify`);
    expect(v).toMatchObject({
      nome: 'Maria Souza',
      rgaMascarado: '2023******14',
      horas: 120,
      project: { titulo: 'Robótica nas Escolas Públicas de Cuiabá' },
    });
    expect(v).not.toHaveProperty('userId');
    await expect(call('GET', '/certificates/UFMT-EXT-0000-0000-0000/verify')).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('discente: painel, avisos e certificados (RF13–RF15)', () => {
  it('painel do Blockchain (Tela06): frequência, horas, bolsa, próximas reuniões e prazo', async () => {
    as('u-thiago');
    const d = await call('GET', '/me/projects/p-blockchain/dashboard');
    expect(d.frequencia).toBeCloseTo(2 / 3);
    expect(d.horasCumpridas).toBe(8);
    expect(d.reunioes).toEqual({ presentes: 2, homologadas: 3 });
    expect(d.bolsa).toMatchObject({ tipo: 'CNPQ', modalidade: 'PIBIC' });
    expect(d.proximaEntrega).toBe('2027-03-31');
    expect(d.proximasReunioes.map((m) => m.pauta)).toEqual([
      'Revisão do contrato Soroban',
      'Apresentação parcial',
      'Integração com o front-end',
    ]);
    expect(d.historico[0].pauta).toBe('Modelagem de lotes');
    expect(d.alertas.map((a) => a.tipo)).toEqual(['REUNIAO', 'PRAZO']);
    expect(d.alertas[0].texto).toBe(
      'Reunião em 2 dias — Revisão do contrato Soroban, qui, 04/03 às 14h, Lab. LABTEC.',
    );
    await expect(call('GET', '/me/projects/p-robotica/dashboard')).rejects.toMatchObject({ status: 404 });
  });
  it('avisos: 2 não lidos, lembretes e marcar como lido', async () => {
    as('u-thiago');
    const n = await call('GET', '/me/notifications');
    expect(n.naoLidos).toBe(2);
    expect(n.prazos.map((p) => p.tipo)).toEqual(['REUNIAO', 'PRAZO']);
    expect((await call('POST', '/me/notifications/read', { ids: ['n-001'] })).naoLidos).toBe(1);
    expect((await call('POST', '/me/notifications/read', {})).naoLidos).toBe(0);
  });
  it('certificados: total de horas e projetos em curso', async () => {
    as('u-thiago');
    const c = await call('GET', '/me/certificates');
    expect(c.totalHoras).toBe(26);
    expect(c.certificados[0]).toMatchObject({
      codigoVerificador: 'UFMT-EXT-1B77-04AE-5C10',
      rga: '202511310001',
      project: { titulo: 'Curso de Web Design', docente: 'Profa. Dra. Júlia Prado' },
    });
    expect(c.emCurso.map((e) => e.titulo)).toEqual(['Blockchain para rastreabilidade do agronegócio']);
  });
  it('perfil mostra o histórico de bolsas', async () => {
    as('u-maria');
    const me = await call('GET', '/me');
    expect(me.bolsas.map((b) => [b.tipo, b.projeto, b.ativa])).toEqual([
      ['CNPQ', 'Robótica nas Escolas Públicas de Cuiabá', true],
      ['PROEC', 'Dados Abertos da Prefeitura de Cuiabá', true],
    ]);
  });
});
