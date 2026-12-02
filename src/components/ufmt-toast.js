// @ts-check
import { html } from '../utils/dom.js';

const ICONS = {
  info: 'fa-circle-info',
  success: 'fa-circle-check',
  warning: 'fa-triangle-exclamation',
  danger: 'fa-circle-xmark',
};

/** Região única de avisos rápidos, anunciados por leitor de tela (aria-live=polite). */
export class UfmtToast extends HTMLElement {
  connectedCallback() {
    this.setAttribute('aria-live', 'polite');
    this.setAttribute('role', 'status');
    this.classList.add('app-toasts');
  }
  /**
   * @param {string} message
   * @param {{ variant?: keyof typeof ICONS, timeout?: number }} [opts]
   */
  show(message, { variant = 'success', timeout = 5000 } = {}) {
    const box = document.createElement('div');
    box.innerHTML = html`<div class="u-alert u-alert--${variant} app-toast">
      <i class="fa-solid ${ICONS[variant]}" aria-hidden="true"></i>
      <div>${message}</div>
      <button type="button" class="app-toast__close" aria-label="Fechar aviso">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </div>`.value;
    const el = /** @type {HTMLElement} */ (box.firstElementChild);
    const remove = () => el.remove();
    el.querySelector('button')?.addEventListener('click', remove);
    this.append(el);
    if (timeout) setTimeout(remove, timeout);
    return el;
  }
}
customElements.define('ufmt-toast', UfmtToast);

/** Mostra um aviso rápido, criando a região na primeira vez. @param {string} message @param {Parameters<UfmtToast['show']>[1]} [opts] */
export function toast(message, opts) {
  let region = /** @type {UfmtToast | null} */ (document.querySelector('ufmt-toast'));
  if (!region) {
    region = /** @type {UfmtToast} */ (document.createElement('ufmt-toast'));
    document.body.append(region);
  }
  return region.show(message, opts);
}
