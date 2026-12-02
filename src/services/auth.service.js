// @ts-check
import { api } from '../api/client.js';
import { setSession, clearSession, getSession } from '../state/session.js';
import { onlyDigits } from '../utils/cpf.js';

/**
 * @param {{ cpf: string, senha: string, remember?: boolean }} input
 * @returns {Promise<import('../state/session.js').SessionUser>}
 */
export async function login({ cpf, senha, remember = false }) {
  const res = await api.post('/auth/login', { cpf: onlyDigits(cpf), senha });
  setSession(res, { remember });
  return res.user;
}

/** @param {{ cpf: string, nome: string, email: string, senha: string }} input */
export async function register(input) {
  const res = await api.post('/auth/register', { ...input, cpf: onlyDigits(input.cpf) });
  setSession(res);
  return res.user;
}

/** @param {string} cpf @returns {Promise<{ emailMasked: string | null }>} */
export const requestPasswordReset = (cpf) => api.post('/auth/password-reset', { cpf: onlyDigits(cpf) });

/** @param {{ cpf: string, codigo: string, novaSenha: string }} input */
export const confirmPasswordReset = (input) =>
  api.post('/auth/password-reset/confirm', { ...input, cpf: onlyDigits(input.cpf) });

export function logout() {
  clearSession();
}

export const currentUser = () => getSession()?.user ?? null;

/** Usuário logado + registro acadêmico. */
export const getMe = () => api.get('/me');
