// @ts-check
import { ApiError } from '../../errors.js';
import { all, save, newId } from '../db.js';
import { toDto } from './projects.js';
import { enrollmentDto } from './enrollments.js';
import { notify, ownProject, enrollmentsOf } from './docente.js';
import { motivoValido, MOTIVO_MIN } from '../../../services/selection.rules.js';
import {
  attendanceRate,
  hoursFrom,
  certificateEligible,
  grantActive,
  reportStatus,
  nextDeadline,
  verifierCode,
  daysBetween,
  FREQUENCIA_MINIMA,
} from '../../../services/progress.rules.js';
import { MODALIDADE_BOLSA, TIPO_BOLSA } from '../../../services/labels.js';
import { formatMeeting, localDate, formatDayMonth } from '../../../utils/format.js';
import { today } from '../../../utils/clock.js';

const nomeDe = (/** @type {string} */ id) =>
  all('users').find((/** @type {any} */ u) => u.id === id)?.nome ?? '—';
const tituloDe = (/** @type {string} */ id) =>
  all('projects').find((/** @type {any} */ p) => p.id === id)?.titulo ?? '—';

/** @param {any} r */
const reportDto = (r) => ({ ...r, statusExibido: reportStatus(r, today()) });

/** Presenças do discente nas reuniões homologadas do projeto. @param {string} projectId @param {string} userId */
function myAttendance(projectId, userId) {
  const meetings = all('meetings').filter(
    (/** @type {any} */ m) => m.projectId === projectId && m.homologadaEm,
  );
  const rows = all('attendance');
  return meetings
    .map((/** @type {any} */ m) => {
      const a = rows.find((/** @type {any} */ x) => x.meetingId === m.id && x.userId === userId);
      return a
        ? {
            meetingId: m.id,
            inicio: m.inicio,
            pauta: m.pauta,
            presente: a.presente,
            horas: a.horas,
            observacao: a.observacao,
          }
        : null;
    })
    .filter(Boolean)
    .sort((/** @type {any} */ a, /** @type {any} */ b) => b.inicio.localeCompare(a.inicio));
}

/** Gera um código verificador ainda não usado. */
function newCode() {
  const used = new Set(all('certificates').map((/** @type {any} */ c) => c.codigoVerificador));
  for (;;) {
    const code = verifierCode(crypto.getRandomValues(new Uint8Array(6)));
    if (!used.has(code)) return code;
  }
}

/** @param {any} c */
function certificateDto(c) {
  const p = all('projects').find((/** @type {any} */ x) => x.id === c.projectId);
  const rec = all('academic-records').find((/** @type {any} */ r) => r.userId === c.userId);
  return {
    ...c,
    nome: nomeDe(c.userId),
    rga: rec?.rga ?? null,
    project: {
      id: p.id,
      titulo: p.titulo,
      modalidade: p.modalidade,
      periodo: p.periodo,
      docente: nomeDe(p.docenteId),
    },
  };
}

/** Avisos guardados + lembretes calculados (reunião em até 7 dias, relatório em até 30 dias). @param {any} user */
function notificationsOf(user) {
  const on = today();
  const avisos = all('notifications')
    .filter((/** @type {any} */ n) => n.userId === user.id)
    .sort((/** @type {any} */ a, /** @type {any} */ b) => b.criadoEm.localeCompare(a.criadoEm));
  /** @type {any[]} */
  const prazos = [];
  const projetos = all('enrollments')
    .filter((/** @type {any} */ e) => e.userId === user.id && e.status === 'APROVADA')
    .map((/** @type {any} */ e) => e.projectId);
  for (const pid of projetos) {
    const titulo = tituloDe(pid);
    for (const m of all('meetings').filter(
      (/** @type {any} */ x) => x.projectId === pid && !x.homologadaEm,
    )) {
      const dias = daysBetween(on, localDate(m.inicio));
      if (dias >= 0 && dias <= 7) {
        prazos.push({
          tipo: 'REUNIAO',
          data: localDate(m.inicio),
          texto: `Reunião ${dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`} — ${m.pauta}, ${formatMeeting(m.inicio)}, ${m.local}.`,
          projeto: titulo,
          link: `#/discente/meus-projetos/${pid}`,
        });
      }
    }
    for (const r of all('reports').filter(
      (/** @type {any} */ x) => x.projectId === pid && x.status === 'PENDENTE',
    )) {
      const dias = daysBetween(on, r.prazo);
      if (dias >= 0 && dias <= 30) {
        prazos.push({
          tipo: 'PRAZO',
          data: r.prazo,
          texto: `Prazo do relatório ${r.titulo.split(' ·')[0].toLowerCase()}: ${formatDayMonth(r.prazo)}.`,
          projeto: titulo,
          link: `#/discente/meus-projetos/${pid}`,
        });
      }
    }
  }
  prazos.sort((a, b) => a.data.localeCompare(b.data));
  return { naoLidos: avisos.filter((/** @type {any} */ n) => !n.lido).length, avisos, prazos };
}

/** @type {import('../router.js').Route[]} */
export default [
  // ---------- Docente: relatórios (RF21) ----------
  {
    method: 'GET',
    path: '/projects/:id/reports',
    async handle({ params, user }) {
      const p = ownProject(user, params.id);
      return all('reports')
        .filter((/** @type {any} */ r) => r.projectId === p.id)
        .sort((/** @type {any} */ a, /** @type {any} */ b) => a.prazo.localeCompare(b.prazo))
        .map(reportDto);
    },
  },
  {
    method: 'POST',
    path: '/reports/:id/submit',
    async handle({ params, user, body }) {
      const reports = all('reports');
      const r = reports.find((/** @type {any} */ x) => x.id === params.id);
      if (!r) throw new ApiError(404, 'NOT_FOUND', 'Relatório não encontrado.');
      ownProject(user, r.projectId, { write: true });
      if (r.status !== 'PENDENTE')
        throw new ApiError(409, 'ALREADY_SUBMITTED', 'Este relatório já foi enviado.');
      const resumo = String(body?.resumo ?? '').trim();
      if (resumo.length < 20)
        throw new ApiError(422, 'VALIDATION', 'Descreva o relatório.', {
          resumo: 'Escreva um resumo com pelo menos 20 caracteres.',
        });
      r.status = 'ENVIADO';
      r.resumo = resumo.slice(0, 2000);
      r.arquivoNome = body?.arquivoNome ? String(body.arquivoNome).slice(0, 120) : null;
      r.enviadoEm = new Date().toISOString();
      save('reports', reports);
      return reportDto(r);
    },
  },
  // ---------- Docente: desligamento (RF22) ----------
  {
    method: 'POST',
    path: '/enrollments/:id/termination',
    async handle({ params, user, body }) {
      const enrollments = all('enrollments');
      const e = enrollments.find((/** @type {any} */ x) => x.id === params.id);
      if (!e) throw new ApiError(404, 'NOT_FOUND', 'Inscrição não encontrada.');
      const p = ownProject(user, e.projectId, { write: true });
      if (e.status !== 'APROVADA')
        throw new ApiError(409, 'NOT_ACTIVE', 'Só é possível desligar quem está participando do projeto.');
      if (!motivoValido(body?.motivo)) {
        throw new ApiError(422, 'VALIDATION', 'Justifique o desligamento.', {
          motivo: `Escreva a justificativa em pelo menos ${MOTIVO_MIN} caracteres.`,
        });
      }
      e.status = 'DESLIGADA';
      e.motivo = String(body.motivo).trim();
      e.desligadoEm = new Date().toISOString();
      save('enrollments', enrollments);
      // Bolsa do projeto acaba junto.
      const grants = all('grants');
      grants
        .filter((/** @type {any} */ g) => g.projectId === p.id && g.userId === e.userId && grantActive(g))
        .forEach((/** @type {any} */ g) => (g.fim = today()));
      save('grants', grants);
      notify(
        e.userId,
        'INSCRICAO',
        `Seu vínculo com ${p.titulo} foi encerrado pelo docente. Veja a justificativa em Minhas inscrições.`,
        '#/discente/inscricoes',
      );
      return enrollmentDto(e);
    },
  },
  // ---------- Docente: bolsas (RF23) ----------
  {
    method: 'GET',
    path: '/projects/:id/grants',
    async handle({ params, user }) {
      const p = ownProject(user, params.id);
      const grants = all('grants');
      const ativas = grants.filter((/** @type {any} */ g) => g.projectId === p.id && grantActive(g));
      const cotas = p.cotasBolsa ?? { CNPQ: 0, PROEC: 0 };
      return {
        cotas: Object.fromEntries(
          Object.keys(TIPO_BOLSA).map((t) => [
            t,
            { total: cotas[t] ?? 0, usadas: ativas.filter((/** @type {any} */ g) => g.tipo === t).length },
          ]),
        ),
        grants: grants
          .filter((/** @type {any} */ g) => g.projectId === p.id)
          .map((/** @type {any} */ g) => ({ ...g, nome: nomeDe(g.userId), ativa: grantActive(g) }))
          .sort(
            (/** @type {any} */ a, /** @type {any} */ b) =>
              Number(b.ativa) - Number(a.ativa) || a.nome.localeCompare(b.nome),
          ),
        elegiveis: enrollmentsOf(p.id)
          .filter(
            (/** @type {any} */ e) =>
              e.status === 'APROVADA' && !ativas.some((/** @type {any} */ g) => g.userId === e.userId),
          )
          .map((/** @type {any} */ e) => ({
            userId: e.userId,
            nome: nomeDe(e.userId),
            bolsaEm: grants
              .filter(
                (/** @type {any} */ g) => g.userId === e.userId && g.projectId !== p.id && grantActive(g),
              )
              .map((/** @type {any} */ g) => tituloDe(g.projectId)),
          }))
          .sort((a, b) => a.nome.localeCompare(b.nome)),
      };
    },
  },
  {
    method: 'POST',
    path: '/projects/:id/grants',
    async handle({ params, user, body }) {
      const p = ownProject(user, params.id, { write: true });
      const tipo = String(body?.tipo ?? '');
      if (!(tipo in TIPO_BOLSA))
        throw new ApiError(422, 'VALIDATION', 'Escolha a fonte da bolsa.', { tipo: 'Use CNPq ou PROEC.' });
      const e = enrollmentsOf(p.id).find(
        (/** @type {any} */ x) => x.userId === body?.userId && x.status === 'APROVADA',
      );
      if (!e)
        throw new ApiError(422, 'VALIDATION', 'Escolha um discente aprovado.', {
          userId: 'Só participantes do projeto recebem bolsa.',
        });
      const grants = all('grants');
      const ativas = grants.filter((/** @type {any} */ g) => grantActive(g));
      const outra = ativas.find((/** @type {any} */ g) => g.userId === e.userId);
      if (outra) {
        throw new ApiError(
          409,
          'GRANT_ACCUMULATION',
          `${nomeDe(e.userId)} já recebe bolsa ${TIPO_BOLSA[outra.tipo]} em ${tituloDe(outra.projectId)}. Acúmulo de bolsas não é permitido.`,
        );
      }
      const usadas = ativas.filter((/** @type {any} */ g) => g.projectId === p.id && g.tipo === tipo).length;
      if (usadas >= (p.cotasBolsa?.[tipo] ?? 0)) {
        throw new ApiError(
          409,
          'NO_GRANT_QUOTA',
          `Não há cota ${TIPO_BOLSA[tipo]} disponível neste projeto.`,
        );
      }
      const g = {
        id: newId('g'),
        projectId: p.id,
        userId: e.userId,
        tipo,
        modalidade: MODALIDADE_BOLSA[tipo],
        inicio: today(),
        fim: null,
      };
      save('grants', [...grants, g]);
      notify(
        e.userId,
        'BOLSA',
        `Você recebeu uma bolsa ${TIPO_BOLSA[tipo]} (${g.modalidade}) em ${p.titulo}.`,
        `#/discente/meus-projetos/${p.id}`,
      );
      return { ...g, nome: nomeDe(g.userId), ativa: true };
    },
  },
  {
    method: 'DELETE',
    path: '/grants/:id',
    async handle({ params, user }) {
      const grants = all('grants');
      const g = grants.find((/** @type {any} */ x) => x.id === params.id);
      if (!g) throw new ApiError(404, 'NOT_FOUND', 'Bolsa não encontrada.');
      ownProject(user, g.projectId, { write: true });
      if (!grantActive(g)) throw new ApiError(409, 'NOT_ACTIVE', 'Esta bolsa já foi encerrada.');
      g.fim = today();
      save('grants', grants);
      return { ...g, nome: nomeDe(g.userId), ativa: grantActive(g) };
    },
  },
  // ---------- Docente: conclusão e certificados (RF14) ----------
  {
    method: 'POST',
    path: '/projects/:id/conclusion',
    async handle({ params, user }) {
      const p = ownProject(user, params.id, { write: true });
      if (!['INSCRICOES_ABERTAS', 'EM_ANDAMENTO'].includes(p.situacao))
        throw new ApiError(409, 'NOT_RUNNING', 'Este projeto não está em andamento.');
      const final = all('reports').find((/** @type {any} */ r) => r.projectId === p.id && r.tipo === 'FINAL');
      if (!final || !['ENVIADO', 'ACEITO'].includes(final.status)) {
        throw new ApiError(
          409,
          'FINAL_REPORT_MISSING',
          'Envie o relatório final antes de concluir o projeto.',
        );
      }
      const on = today();
      const enrollments = all('enrollments');
      const certificates = all('certificates');
      /** @type {string[]} */
      const emitidos = [];
      /** @type {string[]} */
      const semCertificado = [];
      for (const e of enrollments.filter((/** @type {any} */ x) => x.projectId === p.id)) {
        if (e.status === 'EM_ANALISE') {
          e.status = 'INDEFERIDA';
          e.motivo = 'O projeto foi concluído antes da avaliação da sua inscrição.';
          continue;
        }
        if (e.status !== 'APROVADA') continue;
        e.status = 'CONCLUIDA';
        const rate = attendanceRate(myAttendance(p.id, e.userId));
        if (certificateEligible(rate)) {
          const c = {
            id: newId('c'),
            userId: e.userId,
            projectId: p.id,
            enrollmentId: e.id,
            horas: p.cargaHoraria,
            codigoVerificador: newCode(),
            emitidoEm: new Date().toISOString(),
          };
          certificates.push(c);
          emitidos.push(e.userId);
          notify(
            e.userId,
            'CERTIFICADO',
            `Certificado emitido: ${p.titulo}, ${p.cargaHoraria} h. Baixe o PDF em Certificados.`,
            '#/discente/certificados',
          );
        } else {
          semCertificado.push(nomeDe(e.userId));
          notify(
            e.userId,
            'CERTIFICADO',
            `${p.titulo} foi concluído, mas sua frequência ficou abaixo de ${FREQUENCIA_MINIMA * 100}% e não gera certificado.`,
            '#/discente/certificados',
          );
        }
      }
      save('enrollments', enrollments);
      save('certificates', certificates);
      const grants = all('grants');
      grants
        .filter((/** @type {any} */ g) => g.projectId === p.id && grantActive(g))
        .forEach((/** @type {any} */ g) => (g.fim = on));
      save('grants', grants);
      const projects = all('projects');
      const proj = projects.find((/** @type {any} */ x) => x.id === p.id);
      proj.situacao = 'ENCERRADO';
      proj.encerradoEm = on;
      save('projects', projects);
      return { project: toDto(proj), certificadosEmitidos: emitidos.length, semCertificado };
    },
  },
  // ---------- Discente: painel do projeto (RF13) ----------
  {
    method: 'GET',
    path: '/me/projects/:id/dashboard',
    async handle({ params, user }) {
      const e = all('enrollments').find(
        (/** @type {any} */ x) =>
          x.projectId === params.id &&
          x.userId === user.id &&
          ['APROVADA', 'CONCLUIDA', 'DESLIGADA'].includes(x.status),
      );
      if (!e) throw new ApiError(404, 'NOT_FOUND', 'Você não participa deste projeto.');
      const p = toDto(all('projects').find((/** @type {any} */ x) => x.id === params.id));
      const historico = myAttendance(p.id, user.id);
      const rate = attendanceRate(historico);
      const on = today();
      const reports = all('reports')
        .filter((/** @type {any} */ r) => r.projectId === p.id)
        .sort((/** @type {any} */ a, /** @type {any} */ b) => a.prazo.localeCompare(b.prazo));
      const proximas = all('meetings')
        .filter(
          (/** @type {any} */ m) => m.projectId === p.id && !m.homologadaEm && localDate(m.inicio) >= on,
        )
        .sort((/** @type {any} */ a, /** @type {any} */ b) => a.inicio.localeCompare(b.inicio));
      const bolsa = all('grants').find(
        (/** @type {any} */ g) => g.projectId === p.id && g.userId === user.id && grantActive(g),
      );
      const { prazos } = notificationsOf(user);
      return {
        project: {
          id: p.id,
          titulo: p.titulo,
          modalidade: p.modalidade,
          situacao: p.situacao,
          docente: p.docente,
          periodo: p.periodo,
          unidade: p.unidade,
          bloco: p.bloco,
          cargaHoraria: p.cargaHoraria,
          plano: p.plano,
        },
        inscricao: { id: e.id, status: e.status, motivo: e.motivo },
        bolsa: bolsa ? { tipo: bolsa.tipo, modalidade: bolsa.modalidade, inicio: bolsa.inicio } : null,
        frequencia: rate,
        horasCumpridas: hoursFrom(historico),
        reunioes: {
          presentes: historico.filter((/** @type {any} */ h) => h.presente).length,
          homologadas: historico.length,
        },
        proximaEntrega: nextDeadline(reports),
        proximasReunioes: proximas.map((/** @type {any} */ m) => ({
          id: m.id,
          pauta: m.pauta,
          inicio: m.inicio,
          local: m.local,
        })),
        historico,
        relatorios: reports.map((/** @type {any} */ r) => ({
          id: r.id,
          titulo: r.titulo,
          prazo: r.prazo,
          statusExibido: reportStatus(r, on),
        })),
        alertas: e.status === 'APROVADA' ? prazos.filter((x) => x.link.endsWith(`/${p.id}`)) : [],
      };
    },
  },
  // ---------- Discente: avisos e prazos (RF15) ----------
  {
    method: 'GET',
    path: '/me/notifications',
    async handle({ user }) {
      return notificationsOf(user);
    },
  },
  {
    method: 'POST',
    path: '/me/notifications/read',
    async handle({ user, body }) {
      const ids = Array.isArray(body?.ids) ? body.ids.map(String) : null;
      const list = all('notifications');
      list
        .filter((/** @type {any} */ n) => n.userId === user.id && (!ids || ids.includes(n.id)))
        .forEach((/** @type {any} */ n) => (n.lido = true));
      save('notifications', list);
      return notificationsOf(user);
    },
  },
  // ---------- Discente: certificados (RF14, RNF07) ----------
  {
    method: 'GET',
    path: '/me/certificates',
    async handle({ user }) {
      const certificados = all('certificates')
        .filter((/** @type {any} */ c) => c.userId === user.id)
        .map(certificateDto)
        .sort((/** @type {any} */ a, /** @type {any} */ b) => b.emitidoEm.localeCompare(a.emitidoEm));
      const emCurso = all('enrollments')
        .filter((/** @type {any} */ e) => e.userId === user.id && e.status === 'APROVADA')
        .map((/** @type {any} */ e) => ({ projectId: e.projectId, titulo: tituloDe(e.projectId) }));
      return {
        totalHoras: certificados.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + c.horas, 0),
        certificados,
        emCurso,
      };
    },
  },
  {
    // Público: qualquer pessoa confere a autenticidade. Mostra o mínimo (RNF03).
    method: 'GET',
    path: '/certificates/:code/verify',
    public: true,
    async handle({ params }) {
      const c = all('certificates').find((/** @type {any} */ x) => x.codigoVerificador === params.code);
      if (!c) throw new ApiError(404, 'NOT_FOUND', 'Nenhum certificado com este código.');
      const d = certificateDto(c);
      return {
        codigoVerificador: d.codigoVerificador,
        nome: d.nome,
        rgaMascarado: d.rga ? `${d.rga.slice(0, 4)}******${d.rga.slice(-2)}` : null,
        horas: d.horas,
        emitidoEm: d.emitidoEm,
        project: d.project,
      };
    },
  },
];
