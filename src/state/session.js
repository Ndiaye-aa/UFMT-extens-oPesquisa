// @ts-check
import { emit } from './store.js';

/** @typedef {'DISCENTE' | 'DOCENTE' | 'COORDENACAO'} Role */
/** @typedef {{ id: string, nome: string, email: string, role: Role }} SessionUser */
/** @typedef {{ user: SessionUser, token: string }} Session */

const KEY = 'ufmt:v2:session';

/** @returns {Session | null} */
export function getSession() {
  const raw = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    clearSession();
    return null;
  }
}

/**
 * Guarda só usuário e token; nunca a senha (RNF01).
 * @param {Session} session
 * @param {{ remember?: boolean }} [opts]
 */
export function setSession(session, { remember = false } = {}) {
  const { id, nome, email, role } = session.user;
  const value = JSON.stringify({ user: { id, nome, email, role }, token: session.token });
  (remember ? localStorage : sessionStorage).setItem(KEY, value);
  emit('session:changed', getSession());
}

export function clearSession() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
  emit('session:changed', null);
}

/** Caminho do painel inicial de cada perfil. @param {Role} role */
export function homeFor(role) {
  return { DISCENTE: '/discente/inicio', DOCENTE: '/docente/projetos', COORDENACAO: '/coordenacao/painel' }[
    role
  ];
}
