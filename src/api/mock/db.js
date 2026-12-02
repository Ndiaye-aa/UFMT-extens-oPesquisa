// @ts-check
import { emit } from '../../state/store.js';

/**
 * "Banco" do mock: cada coleção vive no localStorage em ufmt:v2:<coleção>,
 * semeada a partir de public/mock/<coleção>.json na primeira visita.
 */
export const COLLECTIONS = /** @type {const} */ ([
  'users',
  'academic-records',
  'projects',
  'enrollments',
  'meetings',
  'attendance',
  'notifications',
  'reports',
  'grants',
  'certificates',
]);
const PREFIX = 'ufmt:v2:';
const SEEDED = `${PREFIX}seeded`;

/** @typedef {(name: string) => Promise<any[]>} SeedLoader */

/** @type {SeedLoader} */
let loadSeed = async (name) => {
  const res = await fetch(`${import.meta.env.BASE_URL}mock/${name}.json`);
  if (!res.ok) throw new Error(`Seed ${name} não encontrado`);
  return res.json();
};

/** Permite aos testes injetar seeds sem rede. @param {SeedLoader} loader */
export function setSeedLoader(loader) {
  loadSeed = loader;
}

/** @type {Promise<void> | null} */
let ready = null;

/**
 * Garante que as coleções existem no localStorage. Coleção nova (de uma versão mais recente
 * do front) é semeada sem apagar o que o usuário já fez nas outras.
 */
export function ensureSeeded() {
  const missing = COLLECTIONS.filter((name) => localStorage.getItem(PREFIX + name) === null);
  if (localStorage.getItem(SEEDED) && !missing.length) return Promise.resolve();
  ready ??= Promise.all(
    missing.map(async (name) => localStorage.setItem(PREFIX + name, JSON.stringify(await loadSeed(name)))),
  ).then(() => {
    localStorage.setItem(SEEDED, new Date().toISOString());
    ready = null;
  });
  return ready;
}

/** Recarrega os dados de demonstração (botão do rodapé e beforeEach dos testes). */
export async function resetDemoData() {
  COLLECTIONS.forEach((name) => localStorage.removeItem(PREFIX + name));
  localStorage.removeItem(SEEDED);
  ready = null;
  await ensureSeeded();
}

/**
 * @template T
 * @param {string} name
 * @returns {T[]}
 */
export function all(name) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name) ?? '[]');
  } catch {
    return [];
  }
}

/** @template T @param {string} name @param {T[]} rows */
export function save(name, rows) {
  localStorage.setItem(PREFIX + name, JSON.stringify(rows));
  // Mesma aba: avisa quem acompanha a coleção. Outras abas recebem o evento 'storage'.
  emit(`data:${name}`);
}

/** Chave da coleção no localStorage (para ouvir o evento 'storage'). @param {string} name */
export const storageKey = (name) => PREFIX + name;

/** @param {string} prefix */
export const newId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
