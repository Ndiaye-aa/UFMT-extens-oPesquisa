// @ts-check
import { ApiError } from '../../errors.js';
import { all, save, newId } from '../db.js';
import { toDto } from './projects.js';
import { notify } from './docente.js';
import { motivoValido, MOTIVO_MIN } from '../../../services/selection.rules.js';
import { grantAccumulation, grantActive, reportStatus, hoursFrom } from '../../../services/progress.rules.js';
import { matchesQuery } from '../../../utils/text.js';
import { periodoAtual, prazosRelatorio } from '../../../services/coordenacao.rules.js';
import { today } from '../../../utils/clock.js';
import { formatDayMonth } from '../../../utils/format.js';

const ATIVOS = ['INSCRICOES_ABERTAS', 'EM_ANDAMENTO'];

/** @param {any} user */
function requireCoord(user) {
  if (user.role !== 'COORDENACAO') throw new ApiError(403, 'FORBIDDEN', 'Acesso restrito à coordenação.');
}

const users = () => all('users');
const nomeDe = (/** @type {string} */ id) => users().find((/** @type {any} */ u) => u.id === id)?.nome ?? '—';
const projectById = (/** @type {string} */ id) => all('projects').find((/** @type {any} */ p) => p.id === id);

/** Horas por discente: certificadas (por modalidade) e em curso (presenças homologadas em projetos ativos). */
function hoursByStudent() {
  const certs = all('certificates');
  const enrollments = all('enrollments');
  const meetings = all('meetings');
  const attendance = all('attendance');
  /** @type {Map<string, { extensao: number, pesquisa: number, emCurso: number, certificados: number }>} */
  const map = new Map();
  const get = (/** @type {string} */ id) => {
    if (!map.has(id)) map.set(id, { extensao: 0, pesquisa: 0, emCurso: 0, certificados: 0 });
    return /** @type {{ extensao: number, pesquisa: number, emCurso: number, certificados: number }} */ (
      map.get(id)
    );
  };
  for (const c of certs) {
    const p = projectById(c.projectId);
    const h = get(c.userId);
    h.certificados++;
    if (p?.modalidade === 'PESQUISA') h.pesquisa += c.horas;
    else h.extensao += c.horas;
  }
  for (const e of enrollments.filter((/** @type {any} */ x) => x.status === 'APROVADA')) {
    const ids = new Set(
      meetings
        .filter((/** @type {any} */ m) => m.projectId === e.projectId && m.homologadaEm)
        .map((/** @type {any} */ m) => m.id),
    );
    const rows = attendance.filter((/** @type {any} */ a) => ids.has(a.meetingId) && a.userId === e.userId);
    get(e.userId).emCurso += hoursFrom(rows);
  }
  return map;
}

/** Linha de "Alunos em projetos" (RF24). Coordenação vê RGA (RNF03). */
function studentRows() {
  const records = all('academic-records');
  const enrollments = all('enrollments');
  const grants = all('grants');
  const acumulo = grantAccumulation(grants);
  const horas = hoursByStudent();
  const PARTICIPA = ['APROVADA', 'CONCLUIDA', 'DESLIGADA'];
  return users()
    .filter((/** @type {any} */ u) => u.role === 'DISCENTE')
    .map((/** @type {any} */ u) => {
      const r = records.find((/** @type {any} */ x) => x.userId === u.id);
      const mine = enrollments.filter(
        (/** @type {any} */ e) => e.userId === u.id && PARTICIPA.includes(e.status),
      );
      const h = horas.get(u.id) ?? { extensao: 0, pesquisa: 0, emCurso: 0, certificados: 0 };
      const bolsas = grants.filter((/** @type {any} */ g) => g.userId === u.id && grantActive(g));
      return {
        userId: u.id,
        nome: u.nome,
        rga: r?.rga ?? null,
        curso: r?.curso ?? null,
        projetosAtivos: mine.filter((/** @type {any} */ e) => e.status === 'APROVADA').length,
        projetos: mine.map((/** @type {any} */ e) => ({
          id: e.projectId,
          titulo: projectById(e.projectId)?.titulo ?? '—',
          status: e.status,
        })),
        horas: { ...h, total: h.extensao + h.pesquisa },
        bolsasAtivas: bolsas.length,
        acumulo: acumulo.has(u.id),
      };
    })
    .filter((s) => s.projetos.length || s.horas.total);
}

/** @param {any} p */
const proposalDto = (p) => ({ ...toDto(p), docente: { id: p.docenteId, nome: nomeDe(p.docenteId) } });

/** @param {any} r */
function reportRow(r) {
  const p = projectById(r.projectId);
  return {
    ...r,
    statusExibido: reportStatus(r, today()),
    project: { id: p.id, titulo: p.titulo, docente: nomeDe(p.docenteId) },
  };
}

/** @type {import('../router.js').Route[]} */
export default [
  {
    method: 'GET',
    path: '/admin/dashboard',
    async handle({ user }) {
      requireCoord(user);
      const on = today();
      const projects = all('projects');
      const enrollments = all('enrollments');
      // Mais recentes primeiro: a proposta que acabou de chegar aparece no topo do painel.
      const propostas = projects
        .filter((/** @type {any} */ p) => p.situacao === 'EM_APROVACAO')
        .sort((/** @type {any} */ a, /** @type {any} */ b) =>
          (b.enviadoEm ?? '').localeCompare(a.enviadoEm ?? ''),
        );
      const acumulos = [...grantAccumulation(all('grants'))].map(([userId, pids]) => ({
        userId,
        nome: nomeDe(userId),
        projetos: pids.map((id) => projectById(id)?.titulo ?? '—'),
      }));
      /** @type {{ tipo: string, texto: string, link: string, quando: string }[]} */
      const novidades = [];
      const ultimaProposta = propostas
        .filter((/** @type {any} */ p) => p.enviadoEm)
        .sort((/** @type {any} */ a, /** @type {any} */ b) => b.enviadoEm.localeCompare(a.enviadoEm))[0];
      if (ultimaProposta) {
        novidades.push({
          tipo: 'PROPOSTA',
          texto: `Nova proposta recebida: ${ultimaProposta.titulo}, de ${nomeDe(ultimaProposta.docenteId)}, aguarda aprovação.`,
          link: `#/coordenacao/propostas?id=${ultimaProposta.id}`,
          quando: ultimaProposta.enviadoEm,
        });
      }
      // Certificados das últimas 24 h (emitidoEm é o horário real da emissão, não o "hoje" da demonstração).
      const desde = new Date(Date.now() - 864e5).toISOString();
      const certHoje = all('certificates')
        .filter((/** @type {any} */ c) => c.emitidoEm >= desde)
        .sort((/** @type {any} */ a, /** @type {any} */ b) => b.emitidoEm.localeCompare(a.emitidoEm));
      if (certHoje.length) {
        const c = certHoje[0];
        const extra = certHoje.length > 1 ? ` e mais ${certHoje.length - 1}` : '';
        novidades.push({
          tipo: 'CERTIFICADO',
          texto: `Certificado emitido: ${nomeDe(c.userId)}, +${c.horas} h de extensão${extra}. As horas entraram no painel automaticamente.`,
          link: '#/coordenacao/horas',
          quando: c.emitidoEm,
        });
      }
      return {
        periodo: periodoAtual(on),
        stats: {
          projetosAtivos: projects.filter((/** @type {any} */ p) => ATIVOS.includes(p.situacao)).length,
          alunosEmProjetos: new Set(
            enrollments
              .filter((/** @type {any} */ e) => e.status === 'APROVADA')
              .map((/** @type {any} */ e) => e.userId),
          ).size,
          propostasAguardando: propostas.length,
          relatoriosAtrasados: all('reports').filter(
            (/** @type {any} */ r) => reportStatus(r, on) === 'ATRASADO',
          ).length,
        },
        novidades: novidades.sort((a, b) => b.quando.localeCompare(a.quando)),
        acumulos,
        propostas: propostas.slice(0, 3).map(proposalDto),
        // Acúmulos primeiro (pedem ação), depois quem tem mais horas.
        alunos: studentRows()
          .sort(
            (a, b) =>
              Number(b.acumulo) - Number(a.acumulo) ||
              b.horas.total - a.horas.total ||
              a.nome.localeCompare(b.nome),
          )
          .slice(0, 6),
      };
    },
  },
  {
    method: 'GET',
    path: '/admin/proposals',
    async handle({ user }) {
      requireCoord(user);
      return all('projects')
        .filter((/** @type {any} */ p) => p.situacao === 'EM_APROVACAO')
        .sort((/** @type {any} */ a, /** @type {any} */ b) =>
          (b.enviadoEm ?? '').localeCompare(a.enviadoEm ?? ''),
        )
        .map(proposalDto);
    },
  },
  {
    // Aprovar abre as inscrições e cria os relatórios exigidos; recusar exige motivo.
    method: 'PATCH',
    path: '/proposals/:id/decision',
    async handle({ params, user, body }) {
      requireCoord(user);
      const projects = all('projects');
      const p = projects.find((/** @type {any} */ x) => x.id === params.id);
      if (!p) throw new ApiError(404, 'NOT_FOUND', 'Proposta não encontrada.');
      if (p.situacao !== 'EM_APROVACAO')
        throw new ApiError(409, 'ALREADY_DECIDED', 'Esta proposta já foi decidida.');
      if (body?.decisao === 'APROVAR') {
        p.situacao = 'INSCRICOES_ABERTAS';
        p.aprovadoEm = new Date().toISOString();
        const reports = all('reports');
        for (const r of prazosRelatorio(p.periodo)) {
          reports.push({
            id: newId('r'),
            projectId: p.id,
            ...r,
            status: 'PENDENTE',
            enviadoEm: null,
            resumo: null,
            arquivoNome: null,
          });
        }
        save('reports', reports);
        notify(
          p.docenteId,
          'PROPOSTA',
          `Sua proposta ${p.titulo} foi aprovada. As inscrições já estão abertas no catálogo.`,
          `#/docente/projetos`,
        );
      } else if (body?.decisao === 'INDEFERIR') {
        if (!motivoValido(body.motivo)) {
          throw new ApiError(422, 'VALIDATION', 'Explique o motivo.', {
            motivo: `Escreva o motivo em pelo menos ${MOTIVO_MIN} caracteres.`,
          });
        }
        p.situacao = 'REPROVADA';
        p.motivoReprovacao = String(body.motivo).trim();
        notify(
          p.docenteId,
          'PROPOSTA',
          `Sua proposta ${p.titulo} não foi aprovada. Motivo: ${p.motivoReprovacao}`,
          `#/docente/projetos`,
        );
      } else {
        throw new ApiError(422, 'VALIDATION', 'Decisão inválida.', { decisao: 'Use APROVAR ou INDEFERIR.' });
      }
      save('projects', projects);
      return { ...toDto(p), minhaInscricao: null };
    },
  },
  {
    // RF24
    method: 'GET',
    path: '/admin/students',
    async handle({ user, query }) {
      requireCoord(user);
      const q = query.get('q') ?? '';
      const inProject = query.get('inProject') === 'true';
      return studentRows()
        .filter((s) => (!inProject || s.projetosAtivos > 0) && matchesQuery(q, [s.nome, s.rga, s.curso]))
        .sort((a, b) => Number(b.acumulo) - Number(a.acumulo) || a.nome.localeCompare(b.nome));
    },
  },
  {
    // RF25
    method: 'GET',
    path: '/admin/extension-hours',
    async handle({ user, query }) {
      requireCoord(user);
      const q = query.get('q') ?? '';
      const rows = studentRows()
        .filter((s) => matchesQuery(q, [s.nome, s.rga]))
        .map((s) => ({ userId: s.userId, nome: s.nome, rga: s.rga, curso: s.curso, ...s.horas }))
        .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
      return {
        totais: {
          extensao: rows.reduce((n, r) => n + r.extensao, 0),
          pesquisa: rows.reduce((n, r) => n + r.pesquisa, 0),
          emCurso: rows.reduce((n, r) => n + r.emCurso, 0),
        },
        alunos: rows,
      };
    },
  },
  {
    method: 'GET',
    path: '/admin/grants',
    async handle({ user }) {
      requireCoord(user);
      const grants = all('grants');
      const acumulo = grantAccumulation(grants);
      return {
        acumulos: [...acumulo].map(([userId]) => ({
          userId,
          nome: nomeDe(userId),
          bolsas: grants
            .filter((/** @type {any} */ g) => g.userId === userId && grantActive(g))
            .map((/** @type {any} */ g) => ({
              id: g.id,
              tipo: g.tipo,
              modalidade: g.modalidade,
              inicio: g.inicio,
              projeto: projectById(g.projectId)?.titulo ?? '—',
              docente: nomeDe(projectById(g.projectId)?.docenteId),
            })),
        })),
        projetos: all('projects')
          .filter(
            (/** @type {any} */ p) =>
              ATIVOS.includes(p.situacao) && (p.cotasBolsa?.CNPQ ?? 0) + (p.cotasBolsa?.PROEC ?? 0) > 0,
          )
          .map((/** @type {any} */ p) => {
            const ativas = grants.filter((/** @type {any} */ g) => g.projectId === p.id && grantActive(g));
            return {
              id: p.id,
              titulo: p.titulo,
              docente: nomeDe(p.docenteId),
              CNPQ: {
                total: p.cotasBolsa?.CNPQ ?? 0,
                usadas: ativas.filter((/** @type {any} */ g) => g.tipo === 'CNPQ').length,
              },
              PROEC: {
                total: p.cotasBolsa?.PROEC ?? 0,
                usadas: ativas.filter((/** @type {any} */ g) => g.tipo === 'PROEC').length,
              },
            };
          })
          .sort((/** @type {any} */ a, /** @type {any} */ b) => a.titulo.localeCompare(b.titulo)),
      };
    },
  },
  {
    // A coordenação encerra a bolsa excedente de um acúmulo indevido.
    method: 'DELETE',
    path: '/admin/grants/:id',
    async handle({ params, user }) {
      requireCoord(user);
      const grants = all('grants');
      const g = grants.find((/** @type {any} */ x) => x.id === params.id);
      if (!g) throw new ApiError(404, 'NOT_FOUND', 'Bolsa não encontrada.');
      if (!grantActive(g)) throw new ApiError(409, 'NOT_ACTIVE', 'Esta bolsa já foi encerrada.');
      g.fim = today();
      save('grants', grants);
      const p = projectById(g.projectId);
      notify(
        g.userId,
        'BOLSA',
        `Sua bolsa em ${p.titulo} foi encerrada pela coordenação por acúmulo com outra bolsa.`,
        '#/discente/perfil',
      );
      notify(
        p.docenteId,
        'BOLSA',
        `A coordenação encerrou a bolsa de ${nomeDe(g.userId)} em ${p.titulo} (acúmulo indevido).`,
        `#/docente/projetos/${p.id}/bolsas`,
      );
      return { ...g, nome: nomeDe(g.userId), ativa: false };
    },
  },
  {
    method: 'GET',
    path: '/admin/reports',
    async handle({ user }) {
      requireCoord(user);
      const ORDER = ['ATRASADO', 'ENVIADO', 'PENDENTE', 'ACEITO'];
      return all('reports')
        .map(reportRow)
        .sort(
          (a, b) =>
            ORDER.indexOf(a.statusExibido) - ORDER.indexOf(b.statusExibido) || a.prazo.localeCompare(b.prazo),
        );
    },
  },
  {
    method: 'PATCH',
    path: '/reports/:id/review',
    async handle({ params, user, body }) {
      requireCoord(user);
      const reports = all('reports');
      const r = reports.find((/** @type {any} */ x) => x.id === params.id);
      if (!r) throw new ApiError(404, 'NOT_FOUND', 'Relatório não encontrado.');
      if (r.status !== 'ENVIADO')
        throw new ApiError(409, 'NOT_SUBMITTED', 'Só relatórios enviados podem ser analisados.');
      const p = projectById(r.projectId);
      if (body?.decisao === 'ACEITAR') {
        r.status = 'ACEITO';
        r.comentario = null;
        notify(
          p.docenteId,
          'PRAZO',
          `Relatório "${r.titulo}" de ${p.titulo} foi aceito pela coordenação.`,
          `#/docente/projetos/${p.id}/relatorios`,
        );
      } else if (body?.decisao === 'DEVOLVER') {
        if (!motivoValido(body.comentario)) {
          throw new ApiError(422, 'VALIDATION', 'Explique o que corrigir.', {
            comentario: `Escreva em pelo menos ${MOTIVO_MIN} caracteres.`,
          });
        }
        r.status = 'PENDENTE';
        r.comentario = String(body.comentario).trim();
        notify(
          p.docenteId,
          'PRAZO',
          `Relatório "${r.titulo}" de ${p.titulo} foi devolvido para ajustes até ${formatDayMonth(r.prazo)}: ${r.comentario}`,
          `#/docente/projetos/${p.id}/relatorios`,
        );
      } else {
        throw new ApiError(422, 'VALIDATION', 'Decisão inválida.', { decisao: 'Use ACEITAR ou DEVOLVER.' });
      }
      save('reports', reports);
      return reportRow(r);
    },
  },
];
