import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setSeedLoader, resetDemoData } from '../../src/api/mock/db.js';

/** Seeds lidos do disco, sem rede. */
export async function useSeeds() {
  setSeedLoader(async (name) =>
    JSON.parse(readFileSync(resolve(process.cwd(), `public/mock/${name}.json`), 'utf8')),
  );
  localStorage.clear();
  sessionStorage.clear();
  await resetDemoData();
}
