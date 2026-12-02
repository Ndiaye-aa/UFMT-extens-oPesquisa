// @ts-check
import { ApiError } from '../../errors.js';
import { all, save, newId } from '../db.js';
import { toDto } from './projects.js';
import { checkRequirements } from '../../../services/requirements.js';
import { inscricoesAbertas } from '../../../services/projects.rules.js';
import { SITUACOES_CATALOGO } from '../../../services/labels.js';
import { today } from '../../../utils/clock.js';

const MAX_INTERESSE = 500;

/** Inscrição com o resumo do projeto, como "Minhas inscrições" mostra. @param {any} e */
export function enrollmentDto(e) {
  const p = toDto(all('projects').find((/** @type {any} */ x) => x.id === e.projectId));
  return {
    ...e,
    project: {
      id: p.id,
      titulo: p.titulo,
      modalidade: p.modalidade,
      situacao: p.situacao,
      docente: p.docente,
    },
  };
}

/** @param {any} user */
function requireDiscente(user) {
  if (user.role !== 'DISCENTE')
    throw new ApiError(403, 'FORBIDDEN', 'Apenas discentes se inscrevem em projetos.');
}

/** @type {import('../router.js').Route[]} */
export default [
  {
    // RF10 + RF12: o servidor confere tudo de novo, mesmo que a tela já tenha conferido.
    method: 'POST',
    path: '/projects/:id/enrollments',
    async handle({ params, user, body }) {
      requireDiscente(user);
      const raw = all('projects').find((/** @type {any} */ p) => p.id === params.id);
      if (!raw || !SITUACOES_CATALOGO.includes(raw.situacao))
        throw new ApiError(404, 'NOT_FOUND', 'Projeto não encontrado.');
      const project = toDto(raw);
      const enrollments = all('enrollments');
      const previous = enrollments.find(
        (/** @type {any} */ e) =>
          e.projectId === project.id && e.userId === user.id && e.status !== 'CANCELADA',
      );
      if (previous) {
        throw new ApiError(
          409,
          'ALREADY_ENROLLED',
          previous.status === 'INDEFERIDA'
            ? 'Sua inscrição neste projeto já foi avaliada e indeferida.'
            : 'Você já está inscrito neste projeto.',
        );
      }
      if (!inscricoesAbertas(project, today())) {
        throw new ApiError(409, 'ENROLLMENT_CLOSED', 'As inscrições deste projeto não estão abertas.');
      }
      const record = all('academic-records').find((/** @type {any} */ r) => r.userId === user.id);
      const reqs = checkRequirements(record, project);
      if (!reqs.ok) {
        const faltam = reqs.items
          .filter((i) => !i.ok)
          .map((i) => i.label)
          .join('; ');
        throw new ApiError(422, 'REQUIREMENTS_NOT_MET', `Você não atende: ${faltam}.`);
      }
      const interesse = body?.interesse ? String(body.interesse).trim().slice(0, MAX_INTERESSE) : null;
      const enrollment = {
        id: newId('e'),
        projectId: project.id,
        userId: user.id,
        status: 'EM_ANALISE',
        motivo: null,
        criadoEm: `${today()}T${new Date().toISOString().slice(11)}`,
        interesse: interesse || null,
      };
      save('enrollments', [...enrollments, enrollment]);
      return enrollmentDto(enrollment);
    },
  },
  {
    // RF11
    method: 'GET',
    path: '/me/enrollments',
    async handle({ user }) {
      return all('enrollments')
        .filter((/** @type {any} */ e) => e.userId === user.id && e.status !== 'CANCELADA')
        .sort((/** @type {any} */ a, /** @type {any} */ b) => b.criadoEm.localeCompare(a.criadoEm))
        .map(enrollmentDto);
    },
  },
  {
    // Cancelar só enquanto está em análise.
    method: 'DELETE',
    path: '/me/enrollments/:id',
    async handle({ params, user }) {
      const enrollments = all('enrollments');
      const e = enrollments.find((/** @type {any} */ x) => x.id === params.id && x.userId === user.id);
      if (!e) throw new ApiError(404, 'NOT_FOUND', 'Inscrição não encontrada.');
      if (e.status !== 'EM_ANALISE')
        throw new ApiError(409, 'NOT_CANCELLABLE', 'Só é possível cancelar inscrições em análise.');
      e.status = 'CANCELADA';
      save('enrollments', enrollments);
      return enrollmentDto(e);
    },
  },
];
