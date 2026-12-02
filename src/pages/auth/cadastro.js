// @ts-check
import { html } from '../../utils/dom.js';
import { isValidCpf } from '../../utils/cpf.js';
import { formValues, showErrors, clearErrors, bindCpfInput, withBusy } from '../../utils/form.js';
import { register } from '../../services/auth.service.js';
import { navigate } from '../../router/router.js';
import { homeFor } from '../../state/session.js';

/** Primeiro acesso (RF01). No mock cria um Discente; a integração com o SUAP fica no back-end. */
export function render() {
  return html`<div class="app-center">
    <form class="u-login__box" novalidate data-form="cadastro">
      <div>
        <h1 class="u-h2" style="margin:0">Criar cadastro</h1>
        <p class="u-muted" style="margin:4px 0 0;font-size:13px">
          Seus dados acadêmicos (RGA, curso, coeficiente) vêm dos registros da UFMT depois do cadastro.
        </p>
      </div>
      <div class="app-form-alert" aria-live="assertive"></div>
      <div class="u-field">
        <label for="nome">Nome completo</label
        ><input class="u-input" id="nome" name="nome" autocomplete="name" required />
      </div>
      <div class="u-field">
        <label for="cpf">CPF</label
        ><input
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
        <label for="email">E-mail</label
        ><input class="u-input" id="email" name="email" type="email" autocomplete="email" required />
      </div>
      <div class="u-field">
        <label for="senha">Senha</label
        ><input
          class="u-input"
          id="senha"
          name="senha"
          type="password"
          autocomplete="new-password"
          minlength="8"
          required
        /><span class="u-help">Pelo menos 8 caracteres.</span>
      </div>
      <div class="u-field">
        <label for="confirmar">Confirmar senha</label
        ><input
          class="u-input"
          id="confirmar"
          name="confirmar"
          type="password"
          autocomplete="new-password"
          required
        />
      </div>
      <button class="u-btn u-btn--primary" type="submit" style="justify-content:center">
        Criar cadastro
      </button>
      <div style="border-top:1px solid var(--border);padding-top:12px;font-size:13px;text-align:center">
        Já tem cadastro? <a href="#/login">Entrar</a>
      </div>
    </form>
  </div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const form = /** @type {HTMLFormElement} */ (root.querySelector('[data-form="cadastro"]'));
  const alertBox = /** @type {HTMLElement} */ (form.querySelector('.app-form-alert'));
  bindCpfInput(/** @type {HTMLInputElement} */ (form.elements.namedItem('cpf')));

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    alertBox.innerHTML = '';
    const v = formValues(form);
    /** @type {Record<string, string>} */
    const errors = {};
    if (!v.nome?.trim()) errors.nome = 'Informe seu nome completo.';
    if (!isValidCpf(v.cpf)) errors.cpf = 'CPF inválido. Confira os dígitos.';
    if (!/^\S+@\S+\.\S+$/.test(v.email ?? '')) errors.email = 'Informe um e-mail válido.';
    if ((v.senha ?? '').length < 8) errors.senha = 'A senha precisa de pelo menos 8 caracteres.';
    else if (v.senha !== v.confirmar) errors.confirmar = 'As senhas não conferem.';
    if (Object.keys(errors).length) return showErrors(form, errors);
    clearErrors(form);

    withBusy(/** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]')), async () => {
      try {
        await register({ nome: v.nome, cpf: v.cpf, email: v.email, senha: v.senha });
        navigate(homeFor('DISCENTE'));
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
