// @ts-check
/** Máscara de celular ao digitar: (65) 9 9999-0000. @param {string} value */
export function formatPhone(value) {
  const d = String(value ?? '')
    .replace(/\D/g, '')
    .slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 3) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
}

/** @param {string} value */
export const isValidPhone = (value) => /^\(\d{2}\) \d \d{4}-\d{4}$/.test(value);
