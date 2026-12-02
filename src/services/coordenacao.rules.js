// @ts-check
/** Regras puras da coordenação. */

/** Período letivo de uma data: março–julho = /1, agosto–dezembro = /2 (jan–fev ainda contam como /1 do ano). @param {string} on AAAA-MM-DD */
export function periodoAtual(on) {
  const m = Number(on.slice(5, 7));
  return `${on.slice(0, 4)}/${m >= 8 ? 2 : 1}`;
}

/**
 * Relatórios que a coordenação exige ao aprovar um projeto, com prazo pelo período.
 * @param {string} periodo AAAA/S
 */
export function prazosRelatorio(periodo) {
  const [ano, sem] = periodo.split('/');
  return sem === '1'
    ? [
        { tipo: 'PARCIAL', titulo: 'Parcial · prestação de contas', prazo: `${ano}-04-30` },
        { tipo: 'FINAL', titulo: 'Final de atividades', prazo: `${ano}-07-31` },
      ]
    : [
        { tipo: 'PARCIAL', titulo: 'Parcial · prestação de contas', prazo: `${ano}-10-31` },
        { tipo: 'FINAL', titulo: 'Final de atividades', prazo: `${ano}-12-15` },
      ];
}

/**
 * CSV com separador ";" (abre direto no Excel em pt-BR) e aspas onde precisa.
 * @param {string[]} header
 * @param {(string | number | null)[][]} rows
 */
export function toCsv(header, rows) {
  const cell = (/** @type {unknown} */ v) => {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}
