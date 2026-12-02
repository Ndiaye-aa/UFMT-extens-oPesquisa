import { describe, it, expect, beforeEach } from 'vitest';
import { createMockAdapter } from '../../src/api/mock-adapter.js';
import { all, save } from '../../src/api/mock/db.js';
import { toQuery, fromQuery, vagasLabel, inscricoesAbertas } from '../../src/services/projects.service.js';
import { useSeeds } from './setup-mock.js';

let token = 'mock.u-thiago';
const api = createMockAdapter({ getToken: () => token, latency: [0, 0] });
const get = (path) => api.request('GET', path);

beforeEach(async () => {
  token = 'mock.u-thiago';
  await useSeeds();
});

describe('mock · GET /projects (RF06–RF08)', () => {
  it('lista só o que o discente pode ver, abertos primeiro, com vagas do protótipo', async () => {
    const res = await get('/projects');
    expect(res.total).toBe(14);
    expect(res.items).toHaveLength(12);
    expect(res.pages).toBe(2);
    expect(res.items.some((p) => p.situacao === 'EM_APROVACAO')).toBe(false);
    expect(res.items[0].situacao).toBe('INSCRICOES_ABERTAS');
    const byId = Object.fromEntries(
      (await get('/projects?page=2')).items.concat(res.items).map((p) => [p.id, p]),
    );
    expect(byId['p-robotica']).toMatchObject({
      vagas: 8,
      vagasRestantes: 4,
      docente: { nome: 'Prof. Dr. Ricardo Lima' },
    });
    expect(byId['p-blockchain'].vagasRestantes).toBe(2);
    expect(byId['p-horta'].vagasRestantes).toBe(10);
    expect(byId['p-queimadas'].vagasRestantes).toBe(1);
    expect(byId['p-inclusao'].vagasRestantes).toBe(0);
  });
  it('busca sem acento por título, palavra-chave, docente e unidade', async () => {
    expect((await get('/projects?q=robotica')).items.map((p) => p.id)).toEqual(['p-robotica']);
    expect((await get('/projects?q=computacao')).total).toBe(6);
    expect((await get('/projects?q=Helena')).items.map((p) => p.id).sort()).toEqual([
      'p-blockchain',
      'p-dados',
    ]);
    expect((await get('/projects?q=agronomia')).items.map((p) => p.id)).toEqual(['p-horta']);
    expect((await get('/projects?q=xyzzy')).total).toBe(0);
  });
  it('filtros combinados', async () => {
    const pesquisa = await get('/projects?modalidade=PESQUISA');
    expect(pesquisa.items.every((p) => p.modalidade === 'PESQUISA')).toBe(true);
    expect((await get('/projects?situacao=ENCERRADO')).items.map((p) => p.id).sort()).toEqual([
      'p-maratona',
      'p-webdesign',
    ]);
    expect((await get('/projects?docente=u-paulo&modalidade=EXTENSAO')).items.map((p) => p.id)).toEqual([
      'p-astronomia',
    ]);
    expect((await get(`/projects?unidade=${encodeURIComponent('instituto de fisica')}`)).total).toBe(3);
    expect((await get('/projects?q=computacao&situacao=INSCRICOES_ABERTAS')).total).toBe(4);
  });
  it('página fora do intervalo volta para a última', async () => {
    const res = await get('/projects?page=99');
    expect(res.page).toBe(2);
    expect(res.items).toHaveLength(2);
  });
  it('facetas: docentes e unidades dos projetos visíveis', async () => {
    const { facets } = await get('/projects');
    expect(facets.unidades).toContain('Instituto de Computação');
    expect(facets.docentes.map((d) => d.id)).toContain('u-ricardo');
    expect(facets.docentes.map((d) => d.id)).not.toContain('u-lia-inexistente');
  });
  it('vaga ocupada muda quando uma inscrição é aprovada', async () => {
    const enr = all('enrollments');
    enr.find((e) => e.projectId === 'p-robotica' && e.userId === 'u-lucas').status = 'APROVADA';
    save('enrollments', enr);
    expect((await get('/projects/p-robotica')).vagasRestantes).toBe(3);
  });
});

describe('mock · GET /projects/:id (RF09)', () => {
  it('detalhe com docente e vagas', async () => {
    const p = await get('/projects/p-robotica');
    expect(p.plano).toHaveLength(3);
    expect(p.requisitos.semestreMin).toBe(3);
  });
  it('proposta em aprovação: 404 para discente, visível ao dono e à coordenação', async () => {
    await expect(get('/projects/p-ia-sus')).rejects.toMatchObject({ status: 404 });
    await expect(get('/projects/nao-existe')).rejects.toMatchObject({ status: 404 });
    token = 'mock.u-ana';
    expect((await get('/projects/p-ia-sus')).situacao).toBe('EM_APROVACAO');
    token = 'mock.u-coord';
    expect((await get('/projects/p-ia-sus')).id).toBe('p-ia-sus');
  });
});

describe('projects.service', () => {
  it('filtros ↔ query string sem vazios', () => {
    const f = { q: ' computação ', modalidade: '', situacao: 'INSCRICOES_ABERTAS', page: 1 };
    expect(toQuery(f)).toBe('q=computa%C3%A7%C3%A3o&situacao=INSCRICOES_ABERTAS');
    expect(toQuery({ page: 3 })).toBe('page=3');
    expect(fromQuery(new URLSearchParams('q=x&docente=u-1&page=2&lixo=1'))).toEqual({
      q: 'x',
      docente: 'u-1',
      page: 2,
    });
    expect(fromQuery(new URLSearchParams('page=abc'))).toEqual({});
  });
  it('texto de vagas do cartão', () => {
    const base = { situacao: 'INSCRICOES_ABERTAS', vagas: 8, vagasRestantes: 4, inscricoesFim: '2027-03-15' };
    expect(vagasLabel(base)).toBe('4 de 8 vagas · até 15/03');
    expect(vagasLabel({ ...base, vagas: 1, vagasRestantes: 1 })).toBe('1 de 1 vaga · até 15/03');
    expect(vagasLabel({ ...base, vagasRestantes: 0 })).toBe('Vagas preenchidas');
    expect(vagasLabel({ ...base, situacao: 'EM_ANDAMENTO' })).toBe('Inscrições encerradas');
    expect(vagasLabel({ ...base, situacao: 'ENCERRADO', encerradoEm: '2026-06-30' })).toBe(
      'Encerrado em 30/06',
    );
    expect(vagasLabel({ ...base, situacao: 'ENCERRADO' })).toBe('Encerrado');
  });
  it('inscrições abertas: situação, prazo e vaga', () => {
    const p = {
      situacao: 'INSCRICOES_ABERTAS',
      vagasRestantes: 4,
      inscricoesInicio: '2027-02-01',
      inscricoesFim: '2027-03-15',
    };
    expect(inscricoesAbertas(p)).toBe(true);
    expect(inscricoesAbertas(p, '2027-03-15')).toBe(true);
    expect(inscricoesAbertas(p, '2027-03-16')).toBe(false);
    expect(inscricoesAbertas(p, '2027-01-31')).toBe(false);
    expect(inscricoesAbertas({ ...p, vagasRestantes: 0 })).toBe(false);
    expect(inscricoesAbertas({ ...p, situacao: 'EM_ANDAMENTO' })).toBe(false);
  });
});
