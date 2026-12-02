// @ts-check
import { html } from '../utils/dom.js';

/**
 * @typedef {{
 *   key: string,
 *   label: string,
 *   num?: boolean,
 *   render?: (row: any) => unknown,
 *   mobile?: 'title' | 'status' | 'hide',
 * }} Column
 * @typedef {{
 *   columns: Column[],
 *   rows: any[],
 *   caption?: string,
 *   empty?: string,
 *   highlight?: (row: any) => boolean,
 *   rowKey?: (row: any) => string,
 * }} TableSpec
 */

/** @param {Column} c @param {any} row */
const cell = (c, row) => (c.render ? c.render(row) : row[c.key]);

/**
 * Tabela no desktop e lista de cartões no celular (u-mlist/u-mitem), a partir das mesmas colunas.
 * @param {TableSpec} spec
 */
export function dataTable({ columns, rows, caption, empty = 'Nada para mostrar.', highlight, rowKey }) {
  if (!rows.length) return html`<p class="u-muted app-empty">${empty}</p>`;
  const title = columns.find((c) => c.mobile === 'title') ?? columns[0];
  const status = columns.find((c) => c.mobile === 'status');
  const rest = columns.filter((c) => c !== title && c !== status && c.mobile !== 'hide');
  return html`<div class="app-table">
    <table class="u-table u-hide-m">
      ${
        caption
          ? html`<caption class="app-sr-only">
              ${caption}
            </caption>`
          : ''
      }
      <thead>
        <tr>
          ${columns.map((c) => html`<th scope="col" class="${c.num ? 'u-num' : ''}">${c.label}</th>`)}
        </tr>
      </thead>
      <tbody>
        ${rows.map(
          (r) =>
            html`<tr class="${highlight?.(r) ? 'is-hl' : ''}" data-key="${rowKey?.(r) ?? ''}">
              ${columns.map((c) => html`<td class="${c.num ? 'u-num' : ''}">${cell(c, r)}</td>`)}
            </tr>`,
        )}
      </tbody>
    </table>
    <ul class="u-mlist app-show-m" aria-label="${caption ?? ''}">
      ${rows.map(
        (r) =>
          html`<li class="u-mitem ${highlight?.(r) ? 'is-hl' : ''}" data-key="${rowKey?.(r) ?? ''}">
            <div class="u-mitem__row">
              <p class="u-mitem__title">${cell(title, r)}</p>
              ${status ? cell(status, r) : ''}
            </div>
            ${rest.map((c) => html`<div class="app-mitem__kv"><span class="u-muted">${c.label}</span><span>${cell(c, r)}</span></div>`)}
          </li>`,
      )}
    </ul>
  </div>`;
}

/** <ufmt-data-table>: mesmas regras, alimentado pela propriedade `spec`. */
export class UfmtDataTable extends HTMLElement {
  /** @type {TableSpec | null} */
  #spec = null;
  /** @param {TableSpec} spec */
  set spec(spec) {
    this.#spec = spec;
    this.render();
  }
  get spec() {
    return /** @type {TableSpec} */ (this.#spec);
  }
  connectedCallback() {
    this.render();
  }
  render() {
    if (this.#spec && this.isConnected) this.innerHTML = dataTable(this.#spec).value;
  }
}
customElements.define('ufmt-data-table', UfmtDataTable);
