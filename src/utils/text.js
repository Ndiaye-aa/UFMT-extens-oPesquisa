// @ts-check
/** Minúsculas e sem acento, para busca: "Computação" → "computacao". @param {unknown} s */
export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Todas as palavras da busca aparecem em algum dos textos. @param {string} query @param {unknown[]} haystack */
export function matchesQuery(query, haystack) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const text = normalize(haystack.flat().join(' '));
  return terms.every((t) => text.includes(t));
}

/** 1 projeto / 2 projetos. @param {number} n @param {string} singular @param {string} plural */
export const plural = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;
