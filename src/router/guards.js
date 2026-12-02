// @ts-check
/**
 * Decide se a rota pode abrir. Não substitui o controle de acesso do servidor (RNF02).
 * @param {import('./routes.js').RouteDef} route
 * @param {import('../state/session.js').Session | null} session
 * @param {string} fullPath caminho pedido, para voltar depois do login
 * @returns {{ ok: true } | { redirect: string }}
 */
export function checkAccess(route, session, fullPath) {
  if (!route.roles) return { ok: true };
  if (!session) return { redirect: `/login?next=${encodeURIComponent(fullPath)}` };
  if (!route.roles.includes(session.user.role)) return { redirect: '/403' };
  return { ok: true };
}
