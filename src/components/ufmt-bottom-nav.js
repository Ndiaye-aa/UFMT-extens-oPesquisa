// @ts-check
import { html, raw } from '../utils/dom.js';
import { menuItems, activePath } from './nav-items.js';

/** Menu inferior (< 768px): até 5 destinos; o restante vai para "Mais". */
export class UfmtBottomNav extends HTMLElement {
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
    const primary = items.filter((i) => i.mobile);
    const visible = primary.length < items.length ? primary.slice(0, 4) : primary.slice(0, 5);
    const rest = items.filter((i) => !visible.includes(i));
    const moreActive = rest.some((i) => i.path === active);
    this.innerHTML = html`<nav class="u-tabbar" aria-label="Navegação do módulo">
        ${visible.map(
          (i) =>
            html`<a
              href="${i.href}"
              class="${i.path === active ? 'is-active' : ''}"
              ${raw(i.path === active ? 'aria-current="page"' : '')}
            >
              <i class="fa-solid ${i.icon}" aria-hidden="true"></i
              >${i.short ?? i.label}${counts[i.path] ? html`<span class="u-count">${counts[i.path]}</span>` : ''}
            </a>`,
        )}
        ${
          rest.length
            ? html`<a
                href="#"
                data-action="more"
                class="${moreActive ? 'is-active' : ''}"
                aria-haspopup="true"
                ><i class="fa-solid fa-ellipsis" aria-hidden="true"></i>Mais</a
              >`
            : ''
        }
      </nav>
      ${
        rest.length
          ? html`<div class="app-more" hidden role="menu">
              ${rest.map((i) => html`<a role="menuitem" href="${i.href}"><i class="fa-solid ${i.icon}" aria-hidden="true"></i>${i.label}</a>`)}
            </div>`
          : ''
      }`.value;
    this.querySelector('[data-action="more"]')?.addEventListener('click', (ev) => {
      ev.preventDefault();
      const menu = /** @type {HTMLElement} */ (this.querySelector('.app-more'));
      menu.hidden = !menu.hidden;
    });
  }
}
customElements.define('ufmt-bottom-nav', UfmtBottomNav);
