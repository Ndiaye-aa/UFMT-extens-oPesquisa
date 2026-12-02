// @ts-check
/**
 * Único ponto que sabe de onde vêm os dados. Trocar VITE_API_MODE=mock por http
 * não muda nenhuma tela nem service.
 * @typedef {{ request: (method: string, path: string, body?: unknown) => Promise<any> }} Adapter
 */
import { createMockAdapter } from './mock-adapter.js';
import { createHttpAdapter } from './http-adapter.js';
import { getSession } from '../state/session.js';

const mode = import.meta.env.VITE_API_MODE ?? 'mock';

/** @type {Adapter} */
const adapter =
  mode === 'http'
    ? createHttpAdapter({ baseUrl: import.meta.env.VITE_API_URL, getToken: () => getSession()?.token })
    : createMockAdapter({
        getToken: () => getSession()?.token,
        failRate: import.meta.env.VITE_MOCK_ERRORS === 'true' ? 0.02 : 0,
      });

export const api = {
  /** @param {string} path */
  get: (path) => adapter.request('GET', path),
  /** @param {string} path @param {unknown} [body] */
  post: (path, body) => adapter.request('POST', path, body),
  /** @param {string} path @param {unknown} [body] */
  patch: (path, body) => adapter.request('PATCH', path, body),
  /** @param {string} path @param {unknown} [body] */
  put: (path, body) => adapter.request('PUT', path, body),
  /** @param {string} path */
  del: (path) => adapter.request('DELETE', path),
};

export { resetDemoData } from './mock/db.js';
