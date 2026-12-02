// @ts-check
import { html, raw } from '../utils/dom.js';
import { getSession } from '../state/session.js';
import { ROLE_LABEL, menuItems, activePath } from './nav-items.js';

/** Iniciais para o avatar, sem títulos acadêmicos (Prof., Dra., Me.). @param {string} nome */
const initials = (nome) => {
  const parts = nome.split(' ').filter((p) => p && !/^(Prof|Dr|Me)\S*\.?$/i.test(p));
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

/** Menu lateral do módulo (desktop). Atributos: profile, active, counts (JSON {path: n}). */
export class UfmtSideNav extends HTMLElement {
  static observedAttributes = ['profile', 'active', 'counts'];
  connectedCallback() {
    this.render();
  }
  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }
  render() {
    const role = /** @type {any} */ (this.getAttribute('profile'));
    if (!role) return;
    const items = menuItems(role);
    const active = activePath(items, this.getAttribute('active') ?? '');
    /** @type {Record<string, number>} */
    const counts = JSON.parse(this.getAttribute('counts') || '{}');
    const nome = getSession()?.user.nome ?? '';
    const roleLabel = ROLE_LABEL[/** @type {keyof typeof ROLE_LABEL} */ (role)];
    this.innerHTML = html`<aside class="u-side" aria-label="Menu do módulo">
      <div class="u-side__user">
        <span class="u-side__avatar" aria-hidden="true">${initials(nome)}</span>
        <div>
          <div class="u-side__name" title="${nome}">${nome}</div>
          <span class="u-chip u-chip--primary">Perfil · ${roleLabel}</span>
        </div>
      </div>
      <nav class="u-side__items" aria-label="Seções">
        ${items.map(
          (i) =>
            html`<a
              href="${i.href}"
              class="${i.path === active ? 'is-active' : ''}"
              ${raw(i.path === active ? 'aria-current="page"' : '')}
            >
              <i class="fa-solid ${i.icon}" aria-hidden="true"></i
              >${i.label}${counts[i.path] ? html`<span class="u-count">${counts[i.path]}</span>` : ''}
            </a>`,
        )}
      </nav>
    </aside>`.value;
  }
}
customElements.define('ufmt-side-nav', UfmtSideNav);
