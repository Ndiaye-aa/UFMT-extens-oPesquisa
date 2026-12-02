import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createMockAdapter } from '../../src/api/mock-adapter.js';
import { all, save } from '../../src/api/mock/db.js';
import { on } from '../../src/state/store.js';
import { useSeeds } from './setup-mock.js';

let token = 'mock.u-thiago';
const api = createMockAdapter({ getToken: () => token, latency: [0, 0] });
const call = (m, p, b) => api.request(m, p, b);

beforeEach(async () => {
  token = 'mock.u-thiago';
  await useSeeds();
});

describe('mock · inscrição (RF10, RF12)', () => {
  it('passo 6→7: Thiago se inscreve na Robótica e fica em análise', async () => {
    const e = await call('POST', '/projects/p-robotica/enrollments', { interesse: '  quero ensinar  ' });
    expect(e).toMatchObject({
      status: 'EM_ANALISE',
      projectId: 'p-robotica',
      userId: 'u-thiago',
      interesse: 'quero ensinar',
    });
    expect(e.criadoEm.startsWith('2027-03-02')).toBe(true);
    expect(e.project.docente.nome).toBe('Prof. Dr. Ricardo Lima');
    const robotica = all('enrollments').filter((x) => x.projectId === 'p-robotica');
    expect(robotica).toHaveLength(12); // 12 inscritos, como na seleção do passo 8
    expect((await call('GET', '/projects/p-robotica')).minhaInscricao).toMatchObject({
      status: 'EM_ANALISE',
    });
  });
  it('não deixa se inscrever duas vezes nem depois de indeferido', async () => {
    await call('POST', '/projects/p-robotica/enrollments', {});
    await expect(call('POST', '/projects/p-robotica/enrollments', {})).rejects.toMatchObject({
      status: 409,
      code: 'ALREADY_ENROLLED',
    });
    await expect(call('POST', '/projects/p-horta/enrollments', {})).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('indeferida'),
    });
  });
  it('o servidor recalcula os requisitos, mesmo que a tela seja burlada', async () => {
    await expect(call('POST', '/projects/p-queimadas/enrollments', {})).rejects.toMatchObject({
      status: 422,
      code: 'REQUIREMENTS_NOT_MET',
      message: expect.stringContaining('Semestre ≥ 4º'),
    });
  });
  it('fechado, encerrado, sem vaga ou oculto', async () => {
    await expect(call('POST', '/projects/p-maratona/enrollments', {})).rejects.toMatchObject({
      code: 'ENROLLMENT_CLOSED',
    });
    await expect(call('POST', '/projects/p-ia-sus/enrollments', {})).rejects.toMatchObject({ status: 404 });
    const projects = all('projects');
    const libras = projects.find((p) => p.id === 'p-libras');
    libras.vagas = 3; // 3 aprovados já ocupam tudo
    save('projects', projects);
    await expect(call('POST', '/projects/p-libras/enrollments', {})).rejects.toMatchObject({
      code: 'ENROLLMENT_CLOSED',
    });
  });
  it('só discente se inscreve', async () => {
    token = 'mock.u-ricardo';
    await expect(call('POST', '/projects/p-robotica/enrollments', {})).rejects.toMatchObject({ status: 403 });
  });
  it('interesse é cortado em 500 caracteres', async () => {
    const e = await call('POST', '/projects/p-robotica/enrollments', { interesse: 'x'.repeat(800) });
    expect(e.interesse).toHaveLength(500);
  });
});

describe('mock · minhas inscrições (RF11)', () => {
  it('lista as do protótipo, mais recentes primeiro', async () => {
    await call('POST', '/projects/p-robotica/enrollments', {});
    const list = await call('GET', '/me/enrollments');
    expect(list.map((e) => [e.project.titulo, e.status])).toEqual([
      ['Robótica nas Escolas Públicas de Cuiabá', 'EM_ANALISE'],
      ['Blockchain para rastreabilidade do agronegócio', 'APROVADA'],
      ['Horta Comunitária Universitária', 'INDEFERIDA'],
      ['Curso de Web Design', 'CONCLUIDA'],
    ]);
    expect(list[2].motivo).toContain('terças pela manhã');
  });
  it('cancela só em análise, some da lista e permite nova inscrição', async () => {
    const e = await call('POST', '/projects/p-robotica/enrollments', {});
    const blockchain = (await call('GET', '/me/enrollments')).find((x) => x.status === 'APROVADA');
    await expect(call('DELETE', `/me/enrollments/${blockchain.id}`)).rejects.toMatchObject({
      code: 'NOT_CANCELLABLE',
    });
    expect((await call('DELETE', `/me/enrollments/${e.id}`)).status).toBe('CANCELADA');
    expect((await call('GET', '/me/enrollments')).some((x) => x.id === e.id)).toBe(false);
    expect((await call('GET', '/projects/p-robotica')).minhaInscricao).toBeNull();
    await expect(call('POST', '/projects/p-robotica/enrollments', {})).resolves.toMatchObject({
      status: 'EM_ANALISE',
    });
  });
  it('não cancela inscrição de outra pessoa', async () => {
    const maria = all('enrollments').find((e) => e.userId === 'u-lucas' && e.status === 'EM_ANALISE');
    await expect(call('DELETE', `/me/enrollments/${maria.id}`)).rejects.toMatchObject({ status: 404 });
  });
  it('gravar inscrições avisa quem está ouvindo (status em tempo real)', async () => {
    const fn = vi.fn();
    const off = on('data:enrollments', fn);
    await call('POST', '/projects/p-robotica/enrollments', {});
    off();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('mock · perfil (RF04, RF05, RNF10)', () => {
  it('contato: valida e salva; dados acadêmicos não mudam por aqui', async () => {
    await expect(call('PATCH', '/me/contact', { emailAvisos: 'x', telefone: '123' })).rejects.toMatchObject({
      fields: { emailAvisos: expect.any(String), telefone: expect.any(String) },
    });
    const me = await call('PATCH', '/me/contact', {
      emailAvisos: 'thiago@email.com',
      telefone: '(65) 9 9999-0000',
      rga: '1',
      coeficiente: 10,
    });
    expect(me.contato).toEqual({ emailAvisos: 'thiago@email.com', telefone: '(65) 9 9999-0000' });
    expect(me.academicRecord).toMatchObject({ rga: '202511310001', coeficiente: 6.62 });
    expect(
      (await call('PATCH', '/me/contact', { emailAvisos: 'a@b.br', telefone: '' })).contato.telefone,
    ).toBeNull();
  });
  it('disponibilidade: só códigos válidos, sem repetição, em ordem', async () => {
    await expect(call('PATCH', '/me/availability', { disponibilidade: ['DOM-MANHA'] })).rejects.toMatchObject(
      { status: 422 },
    );
    await expect(call('PATCH', '/me/availability', {})).rejects.toMatchObject({ status: 422 });
    const me = await call('PATCH', '/me/availability', {
      disponibilidade: ['SEX-NOITE', 'SEG-MANHA', 'SEG-MANHA'],
    });
    expect(me.academicRecord.disponibilidade).toEqual(['SEG-MANHA', 'SEX-NOITE']);
  });
  it('mudar a disponibilidade muda o resultado dos requisitos', async () => {
    await call('PATCH', '/me/availability', { disponibilidade: ['SEG-MANHA'] });
    await expect(call('POST', '/projects/p-robotica/enrollments', {})).rejects.toMatchObject({
      message: expect.stringContaining('qui 14h–16h'),
    });
  });
  it('docente não tem grade; discente sem registro recebe 409', async () => {
    token = 'mock.u-ricardo';
    await expect(call('PATCH', '/me/availability', { disponibilidade: [] })).rejects.toMatchObject({
      status: 403,
    });
    token = undefined;
    const { token: t } = await call('POST', '/auth/register', {
      cpf: '52998224725',
      nome: 'N',
      email: 'n@x.br',
      senha: 'segura123',
    });
    token = t;
    await expect(call('PATCH', '/me/availability', { disponibilidade: [] })).rejects.toMatchObject({
      status: 409,
    });
  });
});
