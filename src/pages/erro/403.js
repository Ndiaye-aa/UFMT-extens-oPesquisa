// @ts-check
import { html } from '../../utils/dom.js';
import { getSession, homeFor } from '../../state/session.js';

/** Rota de outro perfil: não mostra nenhum dado (RNF02). */
export function render() {
  const s = getSession();
  return html`<div class="app-center">
    <div class="u-card app-error">
      <h1 class="u-h2"><i class="fa-solid fa-lock" aria-hidden="true"></i> Acesso negado</h1>
      <p>Esta tela não está disponível para o seu perfil.</p>
      <a class="u-btn u-btn--primary" href="#${s ? homeFor(s.user.role) : '/login'}"
        >${s ? 'Ir para o meu painel' : 'Entrar'}</a
      >
    </div>
  </div>`;
}
