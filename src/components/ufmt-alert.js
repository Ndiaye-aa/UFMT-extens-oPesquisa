// @ts-check
import { html } from '../utils/dom.js';

const ICONS = /** @type {const} */ ({
  info: 'fa-circle-info',
  success: 'fa-circle-check',
  warning: 'fa-triangle-exclamation',
  danger: 'fa-circle-xmark',
});

/** @typedef {keyof typeof ICONS} AlertVariant */

/**
 * Alerta do DS. `danger` é anunciado na hora (role=alert); os demais como status.
 * @param {AlertVariant} variant
 * @param {unknown} content texto ou html``
 * @param {{ icon?: string }} [opts]
 */
export const alert = (variant, content, { icon } = {}) =>
  html`<div class="u-alert u-alert--${variant}" role="${variant === 'danger' ? 'alert' : 'status'}">
    <i class="fa-solid ${icon ?? ICONS[variant]}" aria-hidden="true"></i>
    <div>${content}</div>
  </div>`;

/** <ufmt-alert variant="warning" icon="fa-calendar-day">conteúdo</ufmt-alert> */
export class UfmtAlert extends HTMLElement {
  connectedCallback() {
    if (this.querySelector(':scope > .u-alert')) return;
    const variant = /** @type {AlertVariant} */ (this.getAttribute('variant') || 'info');
    const box = document.createElement('div');
    box.innerHTML = alert(variant, '', { icon: this.getAttribute('icon') ?? undefined }).value;
    const el = /** @type {HTMLElement} */ (box.firstElementChild);
    /** @type {HTMLElement} */ (el.querySelector('div')).append(...this.childNodes);
    this.append(el);
  }
}
customElements.define('ufmt-alert', UfmtAlert);
