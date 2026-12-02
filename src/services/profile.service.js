// @ts-check
import { api } from '../api/client.js';

/**
 * Salva só o que o discente pode mudar (RF04, RF05). RGA, curso, semestre e coeficiente
 * nunca entram no payload (RNF10): mudam só pela coordenação.
 * @param {{ emailAvisos: string, telefone?: string | null }} contato
 */
export const updateContact = ({ emailAvisos, telefone }) =>
  api.patch('/me/contact', { emailAvisos: emailAvisos.trim(), telefone: telefone?.trim() || null });

/** @param {string[]} disponibilidade códigos "QUI-TARDE" */
export const updateAvailability = (disponibilidade) => api.patch('/me/availability', { disponibilidade });

/**
 * Salva contato e disponibilidade, chamando só o que mudou.
 * @param {{ contato: { emailAvisos: string, telefone: string | null }, disponibilidade: string[] }} before
 * @param {{ contato: { emailAvisos: string, telefone: string | null }, disponibilidade: string[] }} after
 * @returns {Promise<{ changed: boolean, me?: any }>}
 */
export async function saveProfile(before, after) {
  const contactChanged =
    before.contato.emailAvisos !== after.contato.emailAvisos ||
    (before.contato.telefone ?? '') !== (after.contato.telefone ?? '');
  const slots = (/** @type {string[]} */ s) => [...s].sort().join(',');
  const availabilityChanged = slots(before.disponibilidade) !== slots(after.disponibilidade);
  let me;
  if (contactChanged) me = await updateContact(after.contato);
  if (availabilityChanged) me = await updateAvailability(after.disponibilidade);
  return { changed: contactChanged || availabilityChanged, me };
}
