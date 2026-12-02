// @ts-check
/**
 * Hash SHA-256 de DEMONSTRAÇÃO. Não é armazenamento seguro de senha (sem sal, sem custo):
 * o hash real (bcrypt/argon2) é responsabilidade do back-end (RNF01).
 * @param {string} text
 */
export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
