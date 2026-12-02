// @ts-check
import { api } from '../api/client.js';
import { storageKey } from '../api/mock/db.js';
import { on } from '../state/store.js';

/** Inscreve o discente; o servidor recalcula os requisitos (RF10, RF12). @param {string} projectId @param {{ interesse?: string }} [input] */
export const enroll = (projectId, { interesse } = {}) =>
  api.post(`/projects/${encodeURIComponent(projectId)}/enrollments`, {
    interesse: interesse?.trim() || undefined,
  });

/** Minhas inscrições (RF11). */
export const listMyEnrollments = () => api.get('/me/enrollments');

/** Cancela uma inscrição em análise. @param {string} id */
export const cancelEnrollment = (id) => api.del(`/me/enrollments/${encodeURIComponent(id)}`);

const POLL_MS = 30_000;

/**
 * Avisa quando as inscrições mudam: na mesma aba (evento do mock), em outra aba
 * (evento 'storage', ex.: o docente avaliando) ou, no modo http, por consulta periódica.
 * @param {() => void} fn
 * @returns {() => void} para de ouvir
 */
export function onEnrollmentsChanged(fn) {
  const offLocal = on('data:enrollments', fn);
  const onStorage = (/** @type {StorageEvent} */ ev) => {
    if (ev.key === storageKey('enrollments')) fn();
  };
  window.addEventListener('storage', onStorage);
  const timer = import.meta.env?.VITE_API_MODE === 'http' ? setInterval(fn, POLL_MS) : undefined;
  return () => {
    offLocal();
    window.removeEventListener('storage', onStorage);
    clearInterval(timer);
  };
}
