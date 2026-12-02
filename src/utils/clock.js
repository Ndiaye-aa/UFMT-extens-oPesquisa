// @ts-check
/**
 * "Hoje" da demonstração. A jornada do protótipo acontece em março de 2027,
 * então o mock usa uma data fixa (VITE_DEMO_TODAY) para prazos e situações.
 */
const DEFAULT = '2027-03-02';

/** @returns {string} data ISO (AAAA-MM-DD) */
export const today = () => import.meta.env?.VITE_DEMO_TODAY || DEFAULT;
