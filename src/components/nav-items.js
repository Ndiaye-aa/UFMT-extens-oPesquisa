// @ts-check
import { navFor } from '../router/routes.js';

/** Rótulo do perfil no topo do menu. */
export const ROLE_LABEL = { DISCENTE: 'Discente', DOCENTE: 'Docente', COORDENACAO: 'Coordenação' };

/**
 * Itens do menu do perfil, vindos da mesma tabela que os guards usam.
 * @param {import('../state/session.js').Role} role
 */
export const menuItems = (role) =>
  navFor(role).map((r) => ({
    href: `#${r.path}`,
    path: r.path,
    .../** @type {NonNullable<typeof r.nav>} */ (r.nav),
  }));

/** Item ativo: o de prefixo mais longo do caminho atual. @param {{ path: string }[]} items @param {string} current */
export function activePath(items, current) {
  return items
    .map((i) => i.path)
    .filter((p) => current === p || current.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0];
}
