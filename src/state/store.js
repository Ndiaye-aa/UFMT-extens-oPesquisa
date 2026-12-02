// @ts-check
/** Pub/sub simples para avisos, contadores e mudanças de status. */
/** @type {Map<string, Set<(payload: any) => void>>} */
const listeners = new Map();

/**
 * @param {string} event
 * @param {(payload: any) => void} fn
 * @returns {() => void} cancela a inscrição
 */
export function on(event, fn) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event)?.add(fn);
  return () => listeners.get(event)?.delete(fn);
}

/** @param {string} event @param {any} [payload] */
export function emit(event, payload) {
  listeners.get(event)?.forEach((fn) => fn(payload));
}
