// @ts-check
/** Regras puras de acompanhamento (frequência, horas, bolsas, relatórios, certificados). Tela e mock usam as mesmas. */
import { today } from '../utils/clock.js';

/** Frequência mínima para receber certificado. */
export const FREQUENCIA_MINIMA = 0.75;

/** @typedef {{ presente: boolean | null, horas: number }} Presenca */

/**
 * Frequência sobre reuniões homologadas. Sem nenhuma homologada ainda, é null (não 0%).
 * @param {Presenca[]} rows
 */
export function attendanceRate(rows) {
  const marcadas = rows.filter((r) => r.presente !== null);
  if (!marcadas.length) return null;
  return marcadas.filter((r) => r.presente).length / marcadas.length;
}

/** @param {Presenca[]} rows */
export const hoursFrom = (rows) => rows.reduce((n, r) => n + (r.presente ? r.horas : 0), 0);

/**
 * Tem direito a certificado: aprovado e com frequência mínima (projetos sem reunião homologada também contam).
 * @param {number | null} rate
 */
export const certificateEligible = (rate) => rate === null || rate >= FREQUENCIA_MINIMA;

/**
 * Acúmulo indevido: o mesmo discente com bolsa ativa em mais de um projeto (RF23).
 * @param {{ userId: string, projectId: string, fim: string | null }[]} grants
 * @param {string} [on]
 * @returns {Map<string, string[]>} discente → projetos com bolsa ativa
 */
export function grantAccumulation(grants, on = today()) {
  /** @type {Map<string, Set<string>>} */
  const byUser = new Map();
  for (const g of grants) {
    if (!grantActive(g, on)) continue;
    if (!byUser.has(g.userId)) byUser.set(g.userId, new Set());
    byUser.get(g.userId)?.add(g.projectId);
  }
  return new Map([...byUser].filter(([, s]) => s.size > 1).map(([u, s]) => [u, [...s]]));
}

/** Bolsa encerrada hoje (fim = hoje) já não conta como ativa. @param {{ fim: string | null }} g @param {string} [on] */
export function grantActive(g, on = today()) {
  return !g.fim || g.fim > on;
}

/**
 * Situação exibida do relatório: pendente vira atrasado depois do prazo.
 * @param {{ status: string, prazo: string }} r
 * @param {string} [on]
 */
export const reportStatus = (r, on = today()) =>
  r.status === 'PENDENTE' && r.prazo < on ? 'ATRASADO' : r.status;

/**
 * Próximo prazo de relatório ainda não entregue.
 * @param {{ status: string, prazo: string }[]} reports
 */
export const nextDeadline = (reports) =>
  reports
    .filter((r) => r.status === 'PENDENTE')
    .map((r) => r.prazo)
    .sort()[0] ?? null;

/** Código verificador no formato UFMT-EXT-XXXX-XXXX-XXXX (RNF07). @param {Uint8Array} bytes 6 bytes aleatórios */
export function verifierCode(bytes) {
  const hex = [...bytes]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `UFMT-EXT-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

export const VERIFIER_PATTERN = /^UFMT-EXT-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/;

/** Normaliza o que a pessoa digitou na validação: espaços, minúsculas, sem hífens. @param {string} raw */
export function normalizeCode(raw) {
  const s = String(raw ?? '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '');
  const body = s.startsWith('UFMTEXT') ? s.slice(7) : s;
  if (body.length !== 12) return null;
  const code = `UFMT-EXT-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
  return VERIFIER_PATTERN.test(code) ? code : null;
}

/** Dias entre duas datas ISO (AAAA-MM-DD). @param {string} from @param {string} to */
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400e3);
