// @ts-check
/** Marca um trecho de HTML já confiável para não ser escapado de novo. */
export class SafeHtml {
  /** @param {string} value */
  constructor(value) {
    this.value = value;
  }
  toString() {
    return this.value;
  }
}

const ESCAPES = /** @type {Record<string, string>} */ ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

/** @param {unknown} value */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** @param {unknown} value @returns {string} */
function toHtml(value) {
  if (value == null || value === false) return '';
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(toHtml).join('');
  return escapeHtml(value);
}

/**
 * Template tag: toda interpolação é escapada, exceto outros `html\`\``.
 * @param {TemplateStringsArray} strings
 * @param {...unknown} values
 */
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    out += toHtml(v) + strings[i + 1];
  });
  return new SafeHtml(out);
}

/** Insere HTML confiável (ex.: ícones fixos). Nunca use com dados. @param {string} s */
export const raw = (s) => new SafeHtml(s);

/**
 * @template {Element} T
 * @param {string} sel
 * @param {ParentNode} [root]
 * @returns {T}
 */
export const qs = (sel, root = document) => /** @type {T} */ (root.querySelector(sel));

/**
 * Delegação de eventos: um listener no root, filtra pelo seletor.
 * @param {Element} root
 * @param {string} type
 * @param {string} selector
 * @param {(ev: Event, el: HTMLElement) => void} handler
 * @returns {() => void} remove o listener
 */
export function delegate(root, type, selector, handler) {
  /** @param {Event} ev */
  const fn = (ev) => {
    const el = /** @type {HTMLElement | null} */ (/** @type {Element} */ (ev.target).closest(selector));
    if (el && root.contains(el)) handler(ev, el);
  };
  root.addEventListener(type, fn);
  return () => root.removeEventListener(type, fn);
}
