// @ts-check
import { api } from '../api/client.js';
export { vagasLabel, inscricoesAbertas } from './projects.rules.js';

/**
 * @typedef {{ q?: string, modalidade?: string, situacao?: string, docente?: string, unidade?: string, page?: number }} CatalogFilters
 */

/** Chaves de filtro na ordem em que viram chips. */
export const FILTER_KEYS = /** @type {const} */ (['q', 'modalidade', 'situacao', 'docente', 'unidade']);

/** Filtros → query string, sem campos vazios e sem page=1. @param {CatalogFilters} f */
export function toQuery(f) {
  const qs = new URLSearchParams();
  for (const k of FILTER_KEYS) {
    const v = String(f[k] ?? '').trim();
    if (v) qs.set(k, v);
  }
  if (f.page && f.page > 1) qs.set('page', String(f.page));
  return qs.toString();
}

/** Query string → filtros. @param {URLSearchParams} qs @returns {CatalogFilters} */
export function fromQuery(qs) {
  /** @type {CatalogFilters} */
  const f = {};
  for (const k of FILTER_KEYS) {
    const v = qs.get(k);
    if (v) f[k] = v;
  }
  const page = Number(qs.get('page'));
  if (page > 1) f.page = page;
  return f;
}

/** Catálogo com busca, filtros e paginação (RF06–RF08). @param {CatalogFilters} filters */
export function listProjects(filters = {}) {
  const qs = toQuery(filters);
  return api.get(`/projects${qs ? `?${qs}` : ''}`);
}

/** Detalhe do projeto (RF09). @param {string} id */
export const getProject = (id) => api.get(`/projects/${encodeURIComponent(id)}`);
