// @ts-check
import { ApiError } from './errors.js';
import { clearSession } from '../state/session.js';

/**
 * Adaptador para a API REST futura. 401 → logout; 403 → página de acesso negado.
 * @param {{ baseUrl: string, getToken: () => string | undefined }} opts
 */
export function createHttpAdapter({ baseUrl, getToken }) {
  return {
    /** @param {string} method @param {string} path @param {unknown} [body] */
    async request(method, path, body) {
      const token = getToken();
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.status === 401) {
        clearSession();
        location.hash = '#/login';
      }
      if (res.status === 403) location.hash = '#/403';
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new ApiError(res.status, err.code ?? 'HTTP_ERROR', err.message ?? res.statusText, err.fields);
      }
      return res.status === 204 ? null : res.json();
    },
  };
}
