// @ts-check
import { html } from '../utils/dom.js';
import { getSession, homeFor } from '../state/session.js';
import { logout } from '../services/auth.service.js';
import { ROLE_LABEL } from './nav-items.js';

/** Primeiro nome sem o título acadêmico (Prof. Dr., Profa. Dra., Me.). @param {string} nome */
export const firstName = (nome) => nome.replace(/^Prof\S*\.? (Dr\S*|Me\.?) /, '').split(' ')[0];

/**
 * Cabeçalho do sistema (RNF05): faixa navy e barra roxa com a marca, o usuário, o sino e "Sair".
 * A navegação fica no menu lateral (desktop) e no menu inferior (celular).
 * Atributo `notifications`: contador do sino.
 * Light DOM para herdar as classes u-* do Design System.
 */
export class UfmtHeader extends HTMLElement {
  static observedAttributes = ['notifications', 'active'];

  connectedCallback() {
    this.render();
    this.addEventListener('click', this.onClick);
  }
  disconnectedCallback() {
    this.removeEventListener('click', this.onClick);
  }
  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  /** @param {Event} ev */
  onClick = (ev) => {
    if (/** @type {Element} */ (ev.target).closest('[data-action="logout"]')) {
      ev.preventDefault();
      logout();
      location.hash = '#/login';
    }
  };

  render() {
    const session = getSession();
    const count = Number(this.getAttribute('notifications') || 0);
    const home = session ? `#${homeFor(session.user.role)}` : '#/login';
    const avisos = session?.user.role === 'DISCENTE' ? '#/discente/avisos' : home;
    this.innerHTML = html`<header class="u-header">
      <div class="u-strip"></div>
      <div class="u-bar">
        <a class="u-bar__brand app-brand" href="${home}" aria-label="UFMT · Extensão e Pesquisa — início"
          >UFMT<span class="u-hide-m"> · Extensão e Pesquisa</span></a
        >
        ${
          session
            ? html`<div class="u-bar__right">
                <span class="u-hide-m app-user"
                  >${firstName(session.user.nome)} · ${ROLE_LABEL[session.user.role]}</span
                >
                <a href="${avisos}" class="u-bar__item" aria-label="Avisos: ${count} novos">
                  <i class="fa-regular fa-bell" aria-hidden="true"></i>
                  ${count ? html`<span class="u-count">${count}</span>` : ''}
                </a>
                <a href="#/login" class="u-bar__item" data-action="logout" aria-label="Sair">
                  <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i
                  ><span class="u-hide-m">Sair</span>
                </a>
              </div>`
            : html`<nav class="u-bar__right" aria-label="Acesso público">
                <a href="#/login" class="u-bar__item">Entrar</a>
                <a href="#/validar" class="u-bar__item">Validar<span class="u-hide-m"> certificado</span></a>
              </nav>`
        }
      </div>
      <div class="u-emblem">
        <img src="${import.meta.env.BASE_URL}img/ufmt-emblema.png" alt="Emblema UFMT" />
      </div>
    </header>`.value;
  }
}
customElements.define('ufmt-header', UfmtHeader);
