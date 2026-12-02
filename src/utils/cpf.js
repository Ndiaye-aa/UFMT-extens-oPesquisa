// @ts-check
/** @param {string} value */
export const onlyDigits = (value) => String(value ?? '').replace(/\D/g, '');

/**
 * Valida CPF pelos dígitos verificadores (RNF04).
 * @param {string} value
 */
export function isValidCpf(value) {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digit = (/** @type {number} */ len) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(d[9]) && digit(10) === Number(d[10]);
}

/**
 * Máscara enquanto o usuário digita: 000.000.000-00.
 * @param {string} value
 */
export function formatCpf(value) {
  const d = onlyDigits(value).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

/**
 * CPF mascarado para exibição fora do perfil do titular (RNF03): 052.***.***-18.
 * @param {string} value
 */
export function maskCpf(value) {
  const d = onlyDigits(value);
  if (d.length !== 11) return '***.***.***-**';
  return `${d.slice(0, 3)}.***.***-${d.slice(9)}`;
}
