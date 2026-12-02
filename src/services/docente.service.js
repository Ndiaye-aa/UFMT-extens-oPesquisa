// @ts-check
import { api } from '../api/client.js';
import { cuiabaToIso } from '../utils/format.js';

const id = (/** @type {string} */ s) => encodeURIComponent(s);

/** Projetos do docente com contadores de inscrição. */
export const listMyProjects = () => api.get('/me/projects');

/** Envia a proposta para a coordenação (RF16). @param {import('./selection.rules.js').ProposalInput} input */
export const submitProposal = (input) => api.post('/proposals', input);

/** Candidatos lado a lado (RF17). @param {string} projectId */
export const getCandidates = (projectId) => api.get(`/projects/${id(projectId)}/candidates`);

/** @param {string} enrollmentId */
export const approve = (enrollmentId) =>
  api.patch(`/enrollments/${id(enrollmentId)}/decision`, { decisao: 'APROVAR' });

/** @param {string} enrollmentId @param {string} motivo */
export const reject = (enrollmentId, motivo) =>
  api.patch(`/enrollments/${id(enrollmentId)}/decision`, { decisao: 'INDEFERIR', motivo });

/**
 * Aprova vários em sequência e para no limite de vagas (RF18).
 * @param {string[]} enrollmentIds
 * @returns {Promise<{ approved: string[], stoppedAt: string | null, error: any }>}
 */
export async function approveMany(enrollmentIds) {
  /** @type {string[]} */
  const approved = [];
  for (const eid of enrollmentIds) {
    try {
      await approve(eid);
      approved.push(eid);
    } catch (err) {
      return { approved, stoppedAt: eid, error: err };
    }
  }
  return { approved, stoppedAt: null, error: null };
}

/** @param {string} projectId */
export const listMeetings = (projectId) => api.get(`/projects/${id(projectId)}/meetings`);

/**
 * Agenda reunião (RF19). Data e hora são as de Cuiabá.
 * @param {string} projectId
 * @param {{ pauta: string, data: string, hora: string, local: string, duracaoHoras: number, avisarPorEmail: boolean }} input
 */
export const scheduleMeeting = (projectId, { data, hora, ...rest }) =>
  api.post(`/projects/${id(projectId)}/meetings`, {
    ...rest,
    inicio: data && hora ? cuiabaToIso(data, hora) : '',
  });

/** @param {string} meetingId */
export const getAttendance = (meetingId) => api.get(`/meetings/${id(meetingId)}/attendance`);

/**
 * Homologa a frequência (RF20).
 * @param {string} meetingId
 * @param {{ userId: string, presente: boolean, observacao?: string | null }[]} presencas
 */
export const homologate = (meetingId, presencas) =>
  api.put(`/meetings/${id(meetingId)}/attendance`, { presencas });
