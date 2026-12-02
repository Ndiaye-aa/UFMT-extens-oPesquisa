// @ts-check
import { formatCoef, ordinal } from '../utils/format.js';
import { formatHorario, turnoDe } from './labels.js';

/**
 * @typedef {{ semestre: number, coeficiente: number, disponibilidade: string[] }} AcademicRecord
 * @typedef {{ requisitos: { semestreMin: number, coeficienteMin: number, horarios: import('./labels.js').Horario[] } }} ProjectReqs
 * @typedef {{ key: string, label: string, ok: boolean, you?: string }} ReqItem
 */

/**
 * Confere os requisitos mínimos do projeto contra o registro acadêmico (RF12).
 * O servidor recalcula na inscrição; aqui é para o discente ver antes de se inscrever.
 * @param {AcademicRecord | null | undefined} record
 * @param {ProjectReqs} project
 * @returns {{ ok: boolean, items: ReqItem[] }}
 */
export function checkRequirements(record, project) {
  const { semestreMin = 1, coeficienteMin = 0, horarios = [] } = project.requisitos ?? {};
  /** @type {ReqItem[]} */
  const items = [];
  if (semestreMin > 1) {
    items.push({
      key: 'semestre',
      label: `Semestre ≥ ${ordinal(semestreMin)}`,
      ok: !!record && record.semestre >= semestreMin,
      you: record ? ordinal(record.semestre) : '—',
    });
  }
  if (coeficienteMin > 0) {
    items.push({
      key: 'coeficiente',
      label: `Coeficiente ≥ ${formatCoef(coeficienteMin).replace(/0$/, '')}`,
      ok: !!record && record.coeficiente >= coeficienteMin,
      you: record ? formatCoef(record.coeficiente) : '—',
    });
  }
  for (const h of horarios) {
    items.push({
      key: `horario-${turnoDe(h)}`,
      label: `Disponível ${formatHorario(h)}`,
      ok: !!record && record.disponibilidade.includes(turnoDe(h)),
    });
  }
  return { ok: items.every((i) => i.ok), items };
}
