// @ts-check
import { ApiError } from '../../errors.js';
import { all, save, newId } from '../db.js';
import { toDto } from './projects.js';
import { enrollmentDto } from './enrollments.js';
import { checkRequirements } from '../../../services/requirements.js';
import {
  vagasRestantes,
  motivoValido,
  validateProposal,
  attendanceSummary,
  MOTIVO_MIN,
} from '../../../services/selection.rules.js';
import { formatMeeting, localDate } from '../../../utils/format.js';
import { today } from '../../../utils/clock.js';

/** Projeto que o usuário pode gerir: o docente dono (escrita) ou a coordenação (leitura). @param {any} user @param {string} id @param {{ write?: boolean }} [opts] */
export function ownProject(user, id, { write = false } = {}) {
  const p = all('projects').find((/** @type {any} */ x) => x.id === id);
  if (!p) throw new ApiError(404, 'NOT_FOUND', 'Projeto não encontrado.');
  const isOwner = user.role === 'DOCENTE' && p.docenteId === user.id;
  if (!isOwner && !(user.role === 'COORDENACAO' && !write)) {
    throw new ApiError(403, 'FORBIDDEN', 'Só o docente responsável pode gerir este projeto.');
  }
  return p;
}

/** Aviso no painel do discente (RF15); o e-mail real é do back-end. @param {string} userId @param {string} tipo @param {string} texto @param {string} link */
export function notify(userId, tipo, texto, link) {
  const list = all('notifications');
  list.push({ id: newId('n'), userId, tipo, texto, link, criadoEm: new Date().toISOString(), lido: false });
  save('notifications', list);
}

/** @param {string} projectId */
export const enrollmentsOf = (projectId) =>
  all('enrollments').filter((/** @type {any} */ e) => e.projectId === projectId && e.status !== 'CANCELADA');

/** Seleção ativa: inscrições abertas ou alguém ainda em análise (RNF03). @param {any} p */
const selecaoAtiva = (p) =>
  p.situacao === 'INSCRICOES_ABERTAS' ||
  enrollmentsOf(p.id).some((/** @type {any} */ e) => e.status === 'EM_ANALISE');

/** @param {any} m */
function meetingDto(m) {
  const rows = all('attendance').filter((/** @type {any} */ a) => a.meetingId === m.id);
  return { ...m, resumo: m.homologadaEm ? attendanceSummary(rows) : null };
}

/** Participantes de uma reunião: aprovados do projeto (ou quem foi homologado, se já fechada). @param {any} m */
function attendanceRows(m) {
  const users = all('users');
  const nome = (/** @type {string} */ id) => users.find((/** @type {any} */ u) => u.id === id)?.nome ?? '—';
  if (m.homologadaEm) {
    return all('attendance')
      .filter((/** @type {any} */ a) => a.meetingId === m.id)
      .map((/** @type {any} */ a) => ({
        userId: a.userId,
        nome: nome(a.userId),
        presente: a.presente,
        horas: a.horas,
        observacao: a.observacao,
      }));
  }
  return enrollmentsOf(m.projectId)
    .filter((/** @type {any} */ e) => e.status === 'APROVADA')
    .map((/** @type {any} */ e) => ({
      userId: e.userId,
      nome: nome(e.userId),
      presente: null,
      horas: 0,
      observacao: null,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

/** @param {string} id */
function findMeeting(id) {
  const m = all('meetings').find((/** @type {any} */ x) => x.id === id);
  if (!m) throw new ApiError(404, 'NOT_FOUND', 'Reunião não encontrada.');
  return m;
}

/** @type {import('../router.js').Route[]} */
export default [
  {
    method: 'GET',
    path: '/me/projects',
    async handle({ user }) {
      if (user.role !== 'DOCENTE')
        throw new ApiError(403, 'FORBIDDEN', 'Apenas docentes têm projetos próprios.');
      const ORDER = [
        'INSCRICOES_ABERTAS',
        'EM_ANDAMENTO',
        'EM_APROVACAO',
        'RASCUNHO',
        'REPROVADA',
        'ENCERRADO',
      ];
      return all('projects')
        .filter((/** @type {any} */ p) => p.docenteId === user.id)
        .map((/** @type {any} */ p) => {
          const list = enrollmentsOf(p.id);
          const count = (/** @type {string} */ s) =>
            list.filter((/** @type {any} */ e) => e.status === s).length;
          return {
            ...toDto(p),
            stats: {
              inscritos: list.length,
              emAnalise: count('EM_ANALISE'),
              aprovados: count('APROVADA') + count('CONCLUIDA'),
            },
          };
        })
        .sort(
          (a, b) => ORDER.indexOf(a.situacao) - ORDER.indexOf(b.situacao) || a.titulo.localeCompare(b.titulo),
        );
    },
  },
  {
    // RF16: proposta vai para a coordenação aprovar.
    method: 'POST',
    path: '/proposals',
    async handle({ user, body }) {
      if (user.role !== 'DOCENTE') throw new ApiError(403, 'FORBIDDEN', 'Apenas docentes enviam propostas.');
      const fields = validateProposal(body ?? {}, today());
      if (Object.keys(fields).length)
        throw new ApiError(422, 'VALIDATION', 'Confira os campos da proposta.', fields);
      const projects = all('projects');
      const project = {
        id: newId('p'),
        titulo: body.titulo.trim(),
        modalidade: body.modalidade,
        situacao: 'EM_APROVACAO',
        docenteId: user.id,
        unidade: body.unidade.trim(),
        bloco: body.bloco?.trim() || null,
        periodo: body.periodo,
        periodoDescricao: '',
        cargaHoraria: body.cargaHoraria,
        cargaSemanal: null,
        vagas: body.vagas,
        inscricoesInicio: body.inscricoesInicio,
        inscricoesFim: body.inscricoesFim,
        palavrasChave: [],
        descricao: body.descricao.trim(),
        objetivos: (body.objetivos ?? []).map((/** @type {string} */ o) => o.trim()).filter(Boolean),
        plano: body.plano
          .filter((/** @type {any} */ s) => s.etapa?.trim())
          .map((/** @type {any} */ s) => ({ etapa: s.etapa.trim(), periodo: s.periodo.trim() })),
        requisitos: {
          semestreMin: body.requisitos.semestreMin,
          coeficienteMin: body.requisitos.coeficienteMin,
          horarios: body.requisitos.horarios ?? [],
        },
        enviadoEm: new Date().toISOString(),
      };
      save('projects', [...projects, project]);
      return { ...toDto(project), minhaInscricao: null };
    },
  },
  {
    // RF17: comparação lado a lado. RGA e coeficiente só durante a seleção (RNF03).
    method: 'GET',
    path: '/projects/:id/candidates',
    async handle({ params, user }) {
      const p = ownProject(user, params.id);
      const project = toDto(p);
      const showSensitive = user.role === 'COORDENACAO' || selecaoAtiva(p);
      const users = all('users');
      const records = all('academic-records');
      return {
        project: {
          id: project.id,
          titulo: project.titulo,
          vagas: project.vagas,
          vagasRestantes: project.vagasRestantes,
          situacao: project.situacao,
          requisitos: project.requisitos,
        },
        dadosVisiveis: showSensitive,
        candidates: enrollmentsOf(p.id).map((/** @type {any} */ e) => {
          const u = users.find((/** @type {any} */ x) => x.id === e.userId);
          const r = records.find((/** @type {any} */ x) => x.userId === e.userId);
          const reqs = checkRequirements(r, p);
          return {
            enrollmentId: e.id,
            userId: e.userId,
            nome: u?.nome ?? '—',
            status: e.status,
            motivo: e.motivo,
            interesse: e.interesse,
            criadoEm: e.criadoEm,
            rga: showSensitive ? (r?.rga ?? null) : null,
            semestre: r?.semestre ?? null,
            coeficiente: showSensitive ? (r?.coeficiente ?? null) : null,
            requisitos: {
              atendidos: reqs.items.filter((i) => i.ok).length,
              total: reqs.items.length,
              items: reqs.items,
            },
          };
        }),
      };
    },
  },
  {
    // RF18: aprovar respeita o limite de vagas; indeferir exige motivo.
    method: 'PATCH',
    path: '/enrollments/:id/decision',
    async handle({ params, user, body }) {
      const enrollments = all('enrollments');
      const e = enrollments.find((/** @type {any} */ x) => x.id === params.id);
      if (!e) throw new ApiError(404, 'NOT_FOUND', 'Inscrição não encontrada.');
      const p = ownProject(user, e.projectId, { write: true });
      if (e.status !== 'EM_ANALISE')
        throw new ApiError(409, 'ALREADY_DECIDED', 'Esta inscrição já foi avaliada.');
      if (body?.decisao === 'APROVAR') {
        if (
          vagasRestantes(
            p,
            enrollments.filter((/** @type {any} */ x) => x.projectId === p.id),
          ) === 0
        ) {
          throw new ApiError(409, 'NO_VACANCIES', `Limite de ${p.vagas} vagas atingido.`);
        }
        e.status = 'APROVADA';
        e.motivo = null;
      } else if (body?.decisao === 'INDEFERIR') {
        if (!motivoValido(body.motivo)) {
          throw new ApiError(422, 'VALIDATION', 'Explique o motivo.', {
            motivo: `Escreva o motivo em pelo menos ${MOTIVO_MIN} caracteres.`,
          });
        }
        e.status = 'INDEFERIDA';
        e.motivo = String(body.motivo).trim();
      } else {
        throw new ApiError(422, 'VALIDATION', 'Decisão inválida.', { decisao: 'Use APROVAR ou INDEFERIR.' });
      }
      e.decididoEm = new Date().toISOString();
      save('enrollments', enrollments);
      notify(
        e.userId,
        'INSCRICAO',
        e.status === 'APROVADA'
          ? `Sua inscrição em ${p.titulo} foi aprovada. Você já está na lista de presença.`
          : `Sua inscrição em ${p.titulo} foi indeferida. Veja o motivo em Minhas inscrições.`,
        e.status === 'APROVADA' ? `#/discente/meus-projetos/${p.id}` : '#/discente/inscricoes',
      );
      return enrollmentDto(e);
    },
  },
  {
    method: 'GET',
    path: '/projects/:id/meetings',
    async handle({ params, user }) {
      const p = ownProject(user, params.id);
      return all('meetings')
        .filter((/** @type {any} */ m) => m.projectId === p.id)
        .sort((/** @type {any} */ a, /** @type {any} */ b) => a.inicio.localeCompare(b.inicio))
        .map(meetingDto);
    },
  },
  {
    // RF19: agenda e avisa os aprovados.
    method: 'POST',
    path: '/projects/:id/meetings',
    async handle({ params, user, body }) {
      const p = ownProject(user, params.id, { write: true });
      /** @type {Record<string, string>} */
      const fields = {};
      const pauta = String(body?.pauta ?? '').trim();
      const local = String(body?.local ?? '').trim();
      const inicio = new Date(String(body?.inicio ?? ''));
      const duracao = Number(body?.duracaoHoras ?? 4);
      if (pauta.length < 3) fields.pauta = 'Informe a pauta.';
      if (Number.isNaN(inicio.getTime())) fields.data = 'Informe data e horário.';
      else if (localDate(inicio) < today()) fields.data = 'A reunião não pode ser no passado.';
      if (!local) fields.local = 'Informe o local ou o link.';
      if (!Number.isInteger(duracao) || duracao < 1 || duracao > 12)
        fields.duracaoHoras = 'Duração entre 1 e 12 horas.';
      if (Object.keys(fields).length)
        throw new ApiError(422, 'VALIDATION', 'Confira os campos da reunião.', fields);
      const meeting = {
        id: newId('m'),
        projectId: p.id,
        pauta,
        inicio: inicio.toISOString(),
        local,
        duracaoHoras: duracao,
        avisarPorEmail: body?.avisarPorEmail !== false,
        homologadaEm: null,
      };
      save('meetings', [...all('meetings'), meeting]);
      for (const e of enrollmentsOf(p.id).filter((/** @type {any} */ x) => x.status === 'APROVADA')) {
        notify(
          e.userId,
          'REUNIAO',
          `Reunião agendada em ${p.titulo}: ${pauta} — ${formatMeeting(meeting.inicio)}, ${local}.`,
          `#/discente/meus-projetos/${p.id}`,
        );
      }
      return meetingDto(meeting);
    },
  },
  {
    method: 'GET',
    path: '/meetings/:id/attendance',
    async handle({ params, user }) {
      const m = findMeeting(params.id);
      ownProject(user, m.projectId);
      return { meeting: meetingDto(m), rows: attendanceRows(m) };
    },
  },
  {
    // RF20: homologar fecha a chamada; depois disso não muda mais.
    method: 'PUT',
    path: '/meetings/:id/attendance',
    async handle({ params, user, body }) {
      const meetings = all('meetings');
      const m = meetings.find((/** @type {any} */ x) => x.id === params.id);
      if (!m) throw new ApiError(404, 'NOT_FOUND', 'Reunião não encontrada.');
      ownProject(user, m.projectId, { write: true });
      if (m.homologadaEm)
        throw new ApiError(409, 'ALREADY_HOMOLOGATED', 'A frequência desta reunião já foi homologada.');
      const expected = attendanceRows(m)
        .map((r) => r.userId)
        .sort();
      const sent = Array.isArray(body?.presencas) ? body.presencas : [];
      const ids = sent.map((/** @type {any} */ r) => r.userId).sort();
      if (
        JSON.stringify(ids) !== JSON.stringify(expected) ||
        sent.some((/** @type {any} */ r) => typeof r.presente !== 'boolean')
      ) {
        throw new ApiError(422, 'VALIDATION', 'Marque presença ou falta para todos os participantes.', {
          presencas: 'Marque todos os participantes.',
        });
      }
      const when = new Date().toISOString();
      const rows = sent.map((/** @type {any} */ r) => ({
        meetingId: m.id,
        userId: r.userId,
        presente: r.presente,
        horas: r.presente ? m.duracaoHoras : 0,
        observacao: r.observacao ? String(r.observacao).trim().slice(0, 200) || null : null,
        homologadoEm: when,
      }));
      save('attendance', [
        ...all('attendance').filter((/** @type {any} */ a) => a.meetingId !== m.id),
        ...rows,
      ]);
      m.homologadaEm = when;
      save('meetings', meetings);
      return { meeting: meetingDto(m), rows: attendanceRows(m) };
    },
  },
];
