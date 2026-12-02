// @ts-check
import { html } from '../../utils/dom.js';
import { getSession, homeFor } from '../../state/session.js';

export function render() {
  const s = getSession();
  return html`<div class="app-center">
    <div class="u-card app-error">
      <h1 class="u-h2">Página não encontrada</h1>
      <p>O endereço pode ter mudado ou não existe mais.</p>
      <a class="u-btn u-btn--primary" href="#${s ? homeFor(s.user.role) : '/login'}"
        >${s ? 'Ir para o meu painel' : 'Entrar'}</a
      >
    </div>
  </div>`;
}
