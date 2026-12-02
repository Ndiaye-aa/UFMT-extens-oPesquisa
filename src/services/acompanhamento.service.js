// @ts-check
import { api } from '../api/client.js';

const id = (/** @type {string} */ s) => encodeURIComponent(s);

// ---------- Docente ----------
/** Relatórios do projeto (RF21). @param {string} projectId */
export const listReports = (projectId) => api.get(`/projects/${id(projectId)}/reports`);

/** @param {string} reportId @param {{ resumo: string, arquivoNome?: string | null }} input */
export const submitReport = (reportId, input) => api.post(`/reports/${id(reportId)}/submit`, input);

/** Desliga o discente com justificativa (RF22). @param {string} enrollmentId @param {string} motivo */
export const terminate = (enrollmentId, motivo) =>
  api.post(`/enrollments/${id(enrollmentId)}/termination`, { motivo });

/** Bolsas e cotas do projeto (RF23). @param {string} projectId */
export const listGrants = (projectId) => api.get(`/projects/${id(projectId)}/grants`);

/** @param {string} projectId @param {{ userId: string, tipo: string }} input */
export const addGrant = (projectId, input) => api.post(`/projects/${id(projectId)}/grants`, input);

/** @param {string} grantId */
export const endGrant = (grantId) => api.del(`/grants/${id(grantId)}`);

/** Conclui o projeto e emite os certificados (RF14). @param {string} projectId */
export const concludeProject = (projectId) => api.post(`/projects/${id(projectId)}/conclusion`, {});

// ---------- Discente ----------
/** Painel do projeto (RF13). @param {string} projectId */
export const getDashboard = (projectId) => api.get(`/me/projects/${id(projectId)}/dashboard`);

/** Avisos e prazos (RF15). */
export const listNotifications = () => api.get('/me/notifications');

/** Marca avisos como lidos; sem ids, marca todos. @param {string[]} [ids] */
export const markRead = (ids) => api.post('/me/notifications/read', ids ? { ids } : {});

/** Certificados (RF14). */
export const listCertificates = () => api.get('/me/certificates');

/** Validação pública do código (RNF07). @param {string} code */
export const verifyCertificate = (code) => api.get(`/certificates/${id(code)}/verify`);
