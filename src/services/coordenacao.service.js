// @ts-check
import { api } from '../api/client.js';

const id = (/** @type {string} */ s) => encodeURIComponent(s);
const qs = (/** @type {Record<string, string | boolean | undefined>} */ o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

/** Painel geral: indicadores, novidades, acúmulos, propostas e alunos. */
export const getDashboard = () => api.get('/admin/dashboard');

/** Propostas aguardando decisão. */
export const listProposals = () => api.get('/admin/proposals');

/** @param {string} projectId */
export const approveProposal = (projectId) =>
  api.patch(`/proposals/${id(projectId)}/decision`, { decisao: 'APROVAR' });

/** @param {string} projectId @param {string} motivo */
export const rejectProposal = (projectId, motivo) =>
  api.patch(`/proposals/${id(projectId)}/decision`, { decisao: 'INDEFERIR', motivo });

/** Alunos em projetos (RF24). @param {{ q?: string, inProject?: boolean }} [f] */
export const listStudents = (f = {}) =>
  api.get(`/admin/students${qs({ q: f.q, inProject: f.inProject || undefined })}`);

/** Horas de extensão por aluno (RF25). @param {{ q?: string }} [f] */
export const listHours = (f = {}) => api.get(`/admin/extension-hours${qs({ q: f.q })}`);

/** Acúmulos e cotas por projeto. */
export const listGrantsOverview = () => api.get('/admin/grants');

/** Encerra a bolsa excedente de um acúmulo. @param {string} grantId */
export const endGrantAsCoord = (grantId) => api.del(`/admin/grants/${id(grantId)}`);

/** Relatórios exigidos de todos os projetos. */
export const listAllReports = () => api.get('/admin/reports');

/** @param {string} reportId */
export const acceptReport = (reportId) =>
  api.patch(`/reports/${id(reportId)}/review`, { decisao: 'ACEITAR' });

/** @param {string} reportId @param {string} comentario */
export const returnReport = (reportId, comentario) =>
  api.patch(`/reports/${id(reportId)}/review`, { decisao: 'DEVOLVER', comentario });
