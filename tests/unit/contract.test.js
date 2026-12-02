import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import yaml from 'js-yaml';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { createMockAdapter } from '../../src/api/mock-adapter.js';
import { useSeeds } from './setup-mock.js';

/** Risco nº 1 do plano: o mock divergir da API real. Toda resposta do mock passa pelo schema do OpenAPI. */
const doc = yaml.load(readFileSync(resolve(process.cwd(), 'docs/openapi.yaml'), 'utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema({ ...doc, $id: 'openapi' });

const esc = (s) => s.replace(/~/g, '~0').replace(/\//g, '~1');
/** Valida `data` contra a resposta `code` de `method template` no OpenAPI. */
function expectContract(method, template, code, data) {
  const op = doc.paths[template]?.[method.toLowerCase()];
  expect(op, `${method} ${template} não está no OpenAPI`).toBeTruthy();
  let resp = op.responses[code];
  let pointer = `/paths/${esc(template)}/${method.toLowerCase()}/responses/${code}`;
  if (resp.$ref) {
    pointer = resp.$ref.slice(1);
    resp = resp.$ref
      .split('/')
      .slice(1)
      .reduce((o, k) => o[k], doc);
  }
  expect(resp.content?.['application/json']?.schema, `${method} ${template} ${code} sem schema`).toBeTruthy();
  const validate = ajv.getSchema(`openapi#${pointer}/content/application~1json/schema`);
  const ok = validate(data);
  expect(ok, `${method} ${template}: ${ajv.errorsText(validate.errors)}`).toBe(true);
}

let token;
const api = createMockAdapter({ getToken: () => token, latency: [0, 0] });
const call = async (method, path, body) => api.request(method, path, body);

beforeAll(() => expect(doc.openapi).toBe('3.1.0'));
beforeEach(async () => {
  token = undefined;
  await useSeeds();
});

describe('contrato OpenAPI × mock', () => {
  it('auth', async () => {
    expectContract(
      'POST',
      '/auth/login',
      '200',
      await call('POST', '/auth/login', { cpf: '05234179850', senha: 'demo1234' }),
    );
    expectContract(
      'POST',
      '/auth/register',
      '200',
      await call('POST', '/auth/register', {
        cpf: '52998224725',
        nome: 'N',
        email: 'n@x.br',
        senha: 'segura123',
      }),
    );
    expectContract(
      'POST',
      '/auth/password-reset',
      '200',
      await call('POST', '/auth/password-reset', { cpf: '05234179850' }),
    );
    expectContract(
      'POST',
      '/auth/password-reset/confirm',
      '200',
      await call('POST', '/auth/password-reset/confirm', {
        cpf: '05234179850',
        codigo: '123456',
        novaSenha: 'novasenha1',
      }),
    );
  });
  it('perfil', async () => {
    token = 'mock.u-thiago';
    expectContract('GET', '/me', '200', await call('GET', '/me'));
    expectContract(
      'PATCH',
      '/me/contact',
      '200',
      await call('PATCH', '/me/contact', { emailAvisos: 'a@b.br', telefone: '(65) 9 9999-0000' }),
    );
    expectContract(
      'PATCH',
      '/me/availability',
      '200',
      await call('PATCH', '/me/availability', { disponibilidade: ['SEG-MANHA'] }),
    );
    token = 'mock.u-ricardo';
    expectContract('GET', '/me', '200', await call('GET', '/me'));
  });
  it('projetos: todas as páginas e todos os detalhes', async () => {
    token = 'mock.u-thiago';
    for (const page of [1, 2]) {
      const res = await call('GET', `/projects?page=${page}`);
      expectContract('GET', '/projects', '200', res);
      for (const p of res.items)
        expectContract('GET', '/projects/{id}', '200', await call('GET', `/projects/${p.id}`));
    }
  });
  it('inscrições', async () => {
    token = 'mock.u-thiago';
    const created = await call('POST', '/projects/p-robotica/enrollments', {
      interesse: 'Gosto de robótica',
    });
    expectContract('POST', '/projects/{id}/enrollments', '200', created);
    expectContract('GET', '/me/enrollments', '200', await call('GET', '/me/enrollments'));
    expectContract(
      'DELETE',
      '/me/enrollments/{id}',
      '200',
      await call('DELETE', `/me/enrollments/${created.id}`),
    );
  });
  it('docente: projetos, proposta, seleção, reuniões e frequência', async () => {
    token = 'mock.u-ricardo';
    expectContract('GET', '/me/projects', '200', await call('GET', '/me/projects'));
    expectContract(
      'POST',
      '/proposals',
      '200',
      await call('POST', '/proposals', {
        titulo: 'Robótica Avançada nas Escolas',
        modalidade: 'PESQUISA',
        periodo: '2027/2',
        unidade: 'IC',
        descricao: 'Continuação da Robótica nas Escolas, com competições.',
        vagas: 4,
        cargaHoraria: 60,
        inscricoesInicio: '2027-07-01',
        inscricoesFim: '2027-07-10',
        requisitos: {
          semestreMin: 2,
          coeficienteMin: 0,
          horarios: [{ dia: 'SEX', inicio: '08:00', fim: '10:00' }],
        },
        plano: [{ etapa: 'A', periodo: 'ago' }],
      }),
    );
    const cand = await call('GET', '/projects/p-robotica/candidates');
    expectContract('GET', '/projects/{id}/candidates', '200', cand);
    const lucas = cand.candidates.find((c) => c.nome === 'Lucas Pereira');
    expectContract(
      'PATCH',
      '/enrollments/{id}/decision',
      '200',
      await call('PATCH', `/enrollments/${lucas.enrollmentId}/decision`, { decisao: 'APROVAR' }),
    );
    expectContract(
      'GET',
      '/projects/{id}/meetings',
      '200',
      await call('GET', '/projects/p-robotica/meetings'),
    );
    expectContract(
      'POST',
      '/projects/{id}/meetings',
      '200',
      await call('POST', '/projects/p-robotica/meetings', {
        pauta: 'Planejamento',
        inicio: '2027-03-25T18:00:00Z',
        local: 'Sala 12',
      }),
    );
    const att = await call('GET', '/meetings/m-rob-02/attendance');
    expectContract('GET', '/meetings/{id}/attendance', '200', att);
    expectContract(
      'PUT',
      '/meetings/{id}/attendance',
      '200',
      await call('PUT', '/meetings/m-rob-02/attendance', {
        presencas: att.rows.map((r) => ({ userId: r.userId, presente: true })),
      }),
    );
    expectContract(
      'GET',
      '/meetings/{id}/attendance',
      '200',
      await call('GET', '/meetings/m-rob-02/attendance'),
    );
  });
  it('acompanhamento: relatórios, bolsas, desligamento, conclusão, painel, avisos e certificados', async () => {
    token = 'mock.u-ricardo';
    expectContract('GET', '/projects/{id}/reports', '200', await call('GET', '/projects/p-robotica/reports'));
    expectContract(
      'POST',
      '/reports/{id}/submit',
      '200',
      await call('POST', '/reports/r-rob-3/submit', {
        resumo: 'Relatório final das oficinas.',
        arquivoNome: null,
      }),
    );
    expectContract('GET', '/projects/{id}/grants', '200', await call('GET', '/projects/p-robotica/grants'));
    expectContract('DELETE', '/grants/{id}', '200', await call('DELETE', '/grants/g-001'));
    expectContract(
      'POST',
      '/projects/{id}/grants',
      '200',
      await call('POST', '/projects/p-robotica/grants', { userId: 'u-d03', tipo: 'CNPQ' }),
    );
    const joao = (await call('GET', '/projects/p-robotica/candidates')).candidates.find(
      (c) => c.nome === 'João Teodoro',
    );
    expectContract(
      'POST',
      '/enrollments/{id}/termination',
      '200',
      await call('POST', `/enrollments/${joao.enrollmentId}/termination`, {
        motivo: 'Faltas sem justificativa.',
      }),
    );
    const concl = await call('POST', '/projects/p-robotica/conclusion', {});
    expectContract('POST', '/projects/{id}/conclusion', '200', concl);
    token = 'mock.u-thiago';
    expectContract(
      'GET',
      '/me/projects/{id}/dashboard',
      '200',
      await call('GET', '/me/projects/p-blockchain/dashboard'),
    );
    expectContract('GET', '/me/notifications', '200', await call('GET', '/me/notifications'));
    expectContract('POST', '/me/notifications/read', '200', await call('POST', '/me/notifications/read', {}));
    const certs = await call('GET', '/me/certificates');
    expectContract('GET', '/me/certificates', '200', certs);
    token = undefined;
    expectContract(
      'GET',
      '/certificates/{code}/verify',
      '200',
      await call('GET', `/certificates/${certs.certificados[0].codigoVerificador}/verify`),
    );
    token = 'mock.u-maria';
    expectContract('GET', '/me', '200', await call('GET', '/me'));
    expectContract('GET', '/me/certificates', '200', await call('GET', '/me/certificates'));
  });
  it('coordenação: painel, propostas, alunos, horas, bolsas e relatórios', async () => {
    token = 'mock.u-ricardo';
    await call('POST', '/reports/r-rob-2/submit', { resumo: 'Oficinas realizadas em março.' });
    token = 'mock.u-coord';
    expectContract('GET', '/admin/dashboard', '200', await call('GET', '/admin/dashboard'));
    expectContract('GET', '/admin/proposals', '200', await call('GET', '/admin/proposals'));
    expectContract(
      'PATCH',
      '/proposals/{id}/decision',
      '200',
      await call('PATCH', '/proposals/p-ia-sus/decision', { decisao: 'APROVAR' }),
    );
    expectContract(
      'PATCH',
      '/proposals/{id}/decision',
      '200',
      await call('PATCH', '/proposals/p-cine/decision', {
        decisao: 'INDEFERIR',
        motivo: 'Sem orçamento neste semestre.',
      }),
    );
    expectContract('GET', '/admin/students', '200', await call('GET', '/admin/students'));
    expectContract('GET', '/admin/extension-hours', '200', await call('GET', '/admin/extension-hours'));
    const g = await call('GET', '/admin/grants');
    expectContract('GET', '/admin/grants', '200', g);
    expectContract(
      'DELETE',
      '/admin/grants/{id}',
      '200',
      await call('DELETE', `/admin/grants/${g.acumulos[0].bolsas[0].id}`),
    );
    expectContract('GET', '/admin/reports', '200', await call('GET', '/admin/reports'));
    expectContract(
      'PATCH',
      '/reports/{id}/review',
      '200',
      await call('PATCH', '/reports/r-rob-2/review', {
        decisao: 'DEVOLVER',
        comentario: 'Inclua a lista de presença.',
      }),
    );
    token = 'mock.u-ricardo';
    await call('POST', '/reports/r-rob-3/submit', { resumo: 'Projeto concluído com a mostra.' });
    await call('POST', '/projects/p-robotica/conclusion', {});
    token = 'mock.u-coord';
    expectContract('GET', '/admin/dashboard', '200', await call('GET', '/admin/dashboard'));
  });
  it('erros seguem { code, message, fields? }', async () => {
    const errors = [];
    for (const [m, p, b, t] of [
      ['POST', '/auth/login', { cpf: '1', senha: 'x' }],
      ['GET', '/me', undefined],
      ['GET', '/projects/nao-existe', undefined, 'mock.u-thiago'],
      ['POST', '/projects/p-queimadas/enrollments', {}, 'mock.u-thiago'],
    ]) {
      token = t;
      errors.push(
        await call(m, p, b).catch((e) => ({
          code: e.code,
          message: e.message,
          ...(e.fields ? { fields: e.fields } : {}),
        })),
      );
    }
    const validate = ajv.getSchema('openapi#/components/schemas/Error');
    for (const e of errors) expect(validate(e), ajv.errorsText(validate.errors)).toBe(true);
  });
  it('todo endpoint implementado no mock está documentado', async () => {
    const files = ['auth', 'me', 'projects', 'enrollments', 'docente', 'acompanhamento', 'coordenacao'];
    const routes = (
      await Promise.all(files.map((f) => import(`../../src/api/mock/handlers/${f}.js`)))
    ).flatMap((m) => m.default);
    for (const r of routes) {
      const template = r.path.replace(/:(\w+)/g, '{$1}');
      const op = doc.paths[template]?.[r.method.toLowerCase()];
      expect(op, `${r.method} ${template}`).toBeTruthy();
      expect(op['x-status']).toBe('implementado');
    }
  });
});
