import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as svc from '../../src/services/acompanhamento.service.js';
import { listProjects, getProject } from '../../src/services/projects.service.js';
import { buildCertificate, fileName, validationUrl } from '../../src/services/certificate-pdf.js';
import { setSession } from '../../src/state/session.js';
import { useSeeds } from './setup-mock.js';

const as = (id, role) => setSession({ user: { id, nome: id, email: 'x@x', role }, token: `mock.${id}` });

beforeEach(async () => {
  await useSeeds();
});

describe('acompanhamento.service pelo client', () => {
  it('docente: relatório, bolsa, desligamento e conclusão', async () => {
    as('u-ricardo', 'DOCENTE');
    expect((await svc.listReports('p-robotica')).length).toBe(3);
    expect(
      (await svc.submitReport('r-rob-3', { resumo: 'Mostra final realizada nas escolas.' })).status,
    ).toBe('ENVIADO');
    expect((await svc.listGrants('p-robotica')).elegiveis[0].userId).toBe('u-d03');
    expect((await svc.addGrant('p-robotica', { userId: 'u-d03', tipo: 'CNPQ' })).ativa).toBe(true);
    expect((await svc.endGrant('g-002')).ativa).toBe(false);
    const joao = (await svc.listGrants('p-robotica')).grants.find((g) => g.userId === 'u-joao');
    expect(joao).toBeTruthy();
    const { candidates } = await (
      await import('../../src/services/docente.service.js')
    ).getCandidates('p-robotica');
    const e = candidates.find((c) => c.nome === 'João Teodoro');
    expect((await svc.terminate(e.enrollmentId, 'Faltas sem justificativa.')).status).toBe('DESLIGADA');
    expect((await svc.concludeProject('p-robotica')).certificadosEmitidos).toBe(3);
  });
  it('discente: painel, avisos, certificados e validação pública', async () => {
    as('u-thiago', 'DISCENTE');
    expect((await svc.getDashboard('p-blockchain')).bolsa.tipo).toBe('CNPQ');
    expect((await svc.listNotifications()).naoLidos).toBe(2);
    expect((await svc.markRead(['n-002'])).naoLidos).toBe(1);
    expect((await svc.markRead()).naoLidos).toBe(0);
    const { certificados } = await svc.listCertificates();
    expect((await svc.verifyCertificate(certificados[0].codigoVerificador)).nome).toBe(
      'Thiago Moreira Teles',
    );
  });
  it('projects.service: listagem e detalhe', async () => {
    as('u-thiago', 'DISCENTE');
    expect((await listProjects({ q: 'robotica' })).total).toBe(1);
    expect((await listProjects()).total).toBe(14);
    expect((await getProject('p-robotica')).id).toBe('p-robotica');
  });
});

describe('certificado em PDF (RF14)', () => {
  it('nome do arquivo e link de validação', () => {
    expect(fileName('Robótica nas Escolas Públicas de Cuiabá')).toBe(
      'certificado-robotica-nas-escolas-publicas-de-cuiaba.pdf',
    );
    expect(validationUrl('UFMT-EXT-7F3A-92C1-B04D')).toMatch(/#\/validar\/UFMT-EXT-7F3A-92C1-B04D$/);
  });
  it('gera o PDF com nome, RGA, horas e código', async () => {
    URL.createObjectURL ??= () => 'blob:x';
    URL.revokeObjectURL ??= () => {};
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('offline'));
    // buildCertificate não baixa: fora do navegador o jsPDF gravaria o arquivo em disco.
    const doc = await buildCertificate({
      nome: 'Thiago Moreira Teles',
      rga: '202511310001',
      horas: 120,
      codigoVerificador: 'UFMT-EXT-7F3A-92C1-B04D',
      emitidoEm: '2027-07-31T12:00:00Z',
      project: {
        titulo: 'Robótica nas Escolas Públicas de Cuiabá',
        modalidade: 'EXTENSAO',
        periodo: '2027/1',
        docente: 'Prof. Dr. Ricardo Lima',
      },
    });
    // Junta o texto de todas as linhas do PDF (operadores "(...) Tj"), sem depender de onde a linha quebra.
    const text = [...doc.output().matchAll(/\((.*?)\) Tj/g)].map((m) => m[1]).join(' ');
    for (const s of [
      'CERTIFICADO',
      'Thiago Moreira Teles',
      'RGA 202511310001',
      '120 horas',
      'UFMT-EXT-7F3A-92C1-B04D',
      'Prof. Dr. Ricardo Lima',
    ]) {
      expect(text).toContain(s);
    }
    expect(doc.getNumberOfPages()).toBe(1);
  });
});
