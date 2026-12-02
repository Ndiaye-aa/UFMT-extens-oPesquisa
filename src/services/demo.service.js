// @ts-check
import { resetDemoData as reset } from '../api/client.js';
import { clearSession } from '../state/session.js';

/** Volta os seeds ao estado inicial e encerra a sessão (antes de cada apresentação). */
export async function resetDemoData() {
  clearSession();
  await reset();
}
