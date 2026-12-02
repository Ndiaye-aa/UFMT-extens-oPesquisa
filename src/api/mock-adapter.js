// @ts-check
import { ApiError } from './errors.js';
import { all, ensureSeeded } from './mock/db.js';
import { matchPath } from './mock/router.js';
import authRoutes from './mock/handlers/auth.js';
import projectRoutes from './mock/handlers/projects.js';
import meRoutes from './mock/handlers/me.js';
import enrollmentRoutes from './mock/handlers/enrollments.js';
import docenteRoutes from './mock/handlers/docente.js';
import acompanhamentoRoutes from './mock/handlers/acompanhamento.js';
import coordenacaoRoutes from './mock/handlers/coordenacao.js';

/** @type {import('./mock/router.js').Route[]} */
const routes = [
  ...authRoutes,
  ...meRoutes,
  ...projectRoutes,
  ...enrollmentRoutes,
  ...docenteRoutes,
  ...acompanhamentoRoutes,
  ...coordenacaoRoutes,
];

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** Cópia profunda: a tela nunca altera o "banco" por referência. */
const clone = (/** @type {any} */ v) => (v === undefined ? v : structuredClone(v));

/**
 * Implementa os mesmos endpoints da API REST sobre localStorage.
 * @param {{ getToken: () => string | undefined, failRate?: number, latency?: [number, number] }} opts
 */
export function createMockAdapter({ getToken, failRate = 0, latency = [150, 400] }) {
  return {
    /** @param {string} method @param {string} url @param {unknown} [body] */
    async request(method, url, body) {
      await ensureSeeded();
      const [min, max] = latency;
      if (max > 0) await sleep(min + Math.random() * (max - min));
      if (failRate && Math.random() < failRate)
        throw new ApiError(503, 'MOCK_FAILURE', 'Serviço indisponível. Tente de novo.');

      const [path, qs = ''] = url.split('?');
      for (const route of routes) {
        if (route.method !== method) continue;
        const params = matchPath(route.path, path);
        if (!params) continue;
        const token = getToken();
        const user = token?.startsWith('mock.')
          ? all('users').find((/** @type {any} */ u) => `mock.${u.id}` === token)
          : null;
        if (!route.public && !user)
          throw new ApiError(401, 'UNAUTHENTICATED', 'Sua sessão expirou. Entre de novo.');
        return clone(await route.handle({ params, query: new URLSearchParams(qs), body: clone(body), user }));
      }
      throw new ApiError(404, 'NOT_FOUND', `Endpoint ${method} ${path} não existe no mock.`);
    },
  };
}
