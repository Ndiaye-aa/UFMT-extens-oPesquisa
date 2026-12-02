// @ts-check
import { html } from '../../utils/dom.js';
import { isValidCpf } from '../../utils/cpf.js';
import { formValues, showErrors, clearErrors, bindCpfInput, withBusy } from '../../utils/form.js';
import { login } from '../../services/auth.service.js';
import { homeFor } from '../../state/session.js';
import { navigate } from '../../router/router.js';

/** Tela 01 · Login por CPF e senha (RF02, RNF04, RNF05). */
export function render() {
  return html`<div class="app-center">
    <form class="u-login__box" novalidate data-form="login">
      <div>
        <h1 class="u-h2" style="margin:0">Entrar</h1>
        <p class="u-muted" style="margin:4px 0 0;font-size:13px">
          Entre com seu CPF e a senha cadastrada neste sistema.
        </p>
      </div>
      <div class="app-form-alert" aria-live="assertive"></div>
      <div class="u-field">
        <label for="cpf">CPF</label>
        <input
          class="u-input"
          id="cpf"
          name="cpf"
          inputmode="numeric"
          autocomplete="username"
          placeholder="000.000.000-00"
          maxlength="14"
          required
        />
      </div>
      <div class="u-field">
        <label for="senha">Senha</label>
        <input
          class="u-input"
          id="senha"
          name="senha"
          type="password"
          autocomplete="current-password"
          required
        />
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <label class="u-check"><input type="checkbox" name="lembrar" /> Lembrar de mim</label>
        <a href="#/recuperar-senha" style="font-size:13px">Esqueci minha senha</a>
      </div>
      <button class="u-btn u-btn--primary" type="submit" style="justify-content:center">Acessar</button>
      <div style="border-top:1px solid var(--border);padding-top:12px;font-size:13px;text-align:center">
        Primeiro acesso? <a href="#/cadastro">Criar cadastro</a>
      </div>
      <div class="u-alert u-alert--info">
        <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
        <div>Após o login você é levado ao painel do seu perfil: Discente, Docente ou Coordenação.</div>
      </div>
    </form>
  </div>`;
}

/** @param {HTMLElement} root @param {import('../../router/router.js').RouteCtx} ctx */
export function mount(root, ctx) {
  const form = /** @type {HTMLFormElement} */ (root.querySelector('[data-form="login"]'));
  const alertBox = /** @type {HTMLElement} */ (form.querySelector('.app-form-alert'));
  bindCpfInput(/** @type {HTMLInputElement} */ (form.elements.namedItem('cpf')));

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    alertBox.innerHTML = '';
    const v = formValues(form);
    /** @type {Record<string, string>} */
    const errors = {};
    if (!isValidCpf(v.cpf)) errors.cpf = 'CPF inválido. Confira os dígitos.';
    if (!v.senha) errors.senha = 'Informe sua senha.';
    if (Object.keys(errors).length) return showErrors(form, errors);
    clearErrors(form);

    const button = /** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]'));
    withBusy(button, async () => {
      try {
        const user = await login({ cpf: v.cpf, senha: v.senha, remember: v.lembrar === 'on' });
        const next = ctx.query.get('next');
        // Só aceita caminho interno, para não virar redirecionamento aberto.
        navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(user.role));
      } catch (/** @type {any} */ err) {
        if (err.fields) return showErrors(form, err.fields);
        alertBox.innerHTML = html`<div class="u-alert u-alert--danger" role="alert">
          <i class="fa-solid fa-circle-xmark" aria-hidden="true"></i>
          <div>${err.message}</div>
        </div>`.value;
      }
    });
  });
}
