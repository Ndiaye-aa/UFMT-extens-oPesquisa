// @ts-check
import { listMyProjects } from './docente.service.js';
import { listNotifications } from './acompanhamento.service.js';
import { getDashboard as getAdminDashboard } from './coordenacao.service.js';

/**
 * Contadores do menu ({ caminho: número }) e do sino do cabeçalho.
 * Falha silenciosa: o menu funciona sem eles.
 * @param {import('../state/session.js').Role} role
 * @returns {Promise<{ menu: Record<string, number>, avisos: number }>}
 */
export async function navCounts(role) {
  try {
    if (role === 'DOCENTE') {
      const projects = await listMyProjects();
      const emAnalise = projects.reduce(
        (/** @type {number} */ n, /** @type {any} */ p) => n + p.stats.emAnalise,
        0,
      );
      return { menu: emAnalise ? { '/docente/selecao': emAnalise } : {}, avisos: 0 };
    }
    if (role === 'COORDENACAO') {
      const { stats } = await getAdminDashboard();
      return {
        menu: stats.propostasAguardando ? { '/coordenacao/propostas': stats.propostasAguardando } : {},
        avisos: 0,
      };
    }
    if (role === 'DISCENTE') {
      const { naoLidos } = await listNotifications();
      return { menu: naoLidos ? { '/discente/avisos': naoLidos } : {}, avisos: naoLidos };
    }
  } catch {
    // sem contadores
  }
  return { menu: {}, avisos: 0 };
}
