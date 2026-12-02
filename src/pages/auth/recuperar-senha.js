// @ts-check
import { html } from '../../utils/dom.js';
import { isValidCpf } from '../../utils/cpf.js';
import { formValues, showErrors, clearErrors, bindCpfInput, withBusy } from '../../utils/form.js';
import { requestPasswordReset, confirmPasswordReset } from '../../services/auth.service.js';
import { navigate } from '../../router/router.js';

/** Recuperar e redefinir senha em duas etapas (RF03). O e-mail real é do back-end (RF15). */
export function render() {
  return html`<div class="app-center">
    <div class="u-login__box">
      <div>
        <h1 class="u-h2" style="margin:0">Recuperar senha</h1>
        <p class="u-muted" style="margin:4px 0 0;font-size:13px">
          Enviamos um código para o e-mail do seu cadastro.
        </p>
      </div>
      <div class="app-form-alert" aria-live="polite"></div>
      <form novalidate data-form="pedir" class="app-stack">
        <div class="u-field">
          <label for="cpf">CPF</label
          ><input
            class="u-input"
            id="cpf"
            name="cpf"
            inputmode="numeric"
            placeholder="000.000.000-00"
            maxlength="14"
            required
          />
        </div>
        <button class="u-btn u-btn--primary" type="submit" style="justify-content:center">
          Enviar código
        </button>
      </form>
      <form novalidate data-form="confirmar" class="app-stack" hidden>
        <div class="u-field">
          <label for="codigo">Código recebido</label
          ><input
            class="u-input"
            id="codigo"
            name="codigo"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            required
          />
        </div>
        <div class="u-field">
          <label for="novaSenha">Nova senha</label
          ><input
            class="u-input"
            id="novaSenha"
            name="novaSenha"
            type="password"
            autocomplete="new-password"
            required
          /><span class="u-help">Pelo menos 8 caracteres.</span>
        </div>
        <button class="u-btn u-btn--primary" type="submit" style="justify-content:center">
          Redefinir senha
        </button>
      </form>
      <div style="border-top:1px solid var(--border);padding-top:12px;font-size:13px;text-align:center">
        <a href="#/login">Voltar para o login</a>
      </div>
    </div>
  </div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const pedir = /** @type {HTMLFormElement} */ (root.querySelector('[data-form="pedir"]'));
  const confirmar = /** @type {HTMLFormElement} */ (root.querySelector('[data-form="confirmar"]'));
  const alertBox = /** @type {HTMLElement} */ (root.querySelector('.app-form-alert'));
  const cpfInput = /** @type {HTMLInputElement} */ (pedir.elements.namedItem('cpf'));
  bindCpfInput(cpfInput);
  /** @param {'info'|'success'|'danger'} variant @param {string} text */
  const say = (variant, text) => {
    const icon = { info: 'fa-circle-info', success: 'fa-circle-check', danger: 'fa-circle-xmark' }[variant];
    alertBox.innerHTML = html`<div class="u-alert u-alert--${variant}">
      <i class="fa-solid ${icon}" aria-hidden="true"></i>
      <div>${text}</div>
    </div>`.value;
  };

  pedir.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!isValidCpf(cpfInput.value)) return showErrors(pedir, { cpf: 'CPF inválido. Confira os dígitos.' });
    clearErrors(pedir);
    withBusy(/** @type {HTMLButtonElement} */ (pedir.querySelector('[type="submit"]')), async () => {
      const { emailMasked } = await requestPasswordReset(cpfInput.value);
      say(
        'info',
        `Se houver cadastro para este CPF, o código foi enviado${emailMasked ? ` para ${emailMasked}` : ''}. No modo demonstração, use 123456.`,
      );
      pedir.querySelector('button')?.setAttribute('disabled', '');
      cpfInput.readOnly = true;
      confirmar.hidden = false;
      /** @type {HTMLInputElement} */ (confirmar.elements.namedItem('codigo')).focus();
    });
  });

  confirmar.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = formValues(confirmar);
    /** @type {Record<string, string>} */
    const errors = {};
    if (!/^\d{6}$/.test(v.codigo ?? '')) errors.codigo = 'O código tem 6 dígitos.';
    if ((v.novaSenha ?? '').length < 8) errors.novaSenha = 'A senha precisa de pelo menos 8 caracteres.';
    if (Object.keys(errors).length) return showErrors(confirmar, errors);
    clearErrors(confirmar);
    withBusy(/** @type {HTMLButtonElement} */ (confirmar.querySelector('[type="submit"]')), async () => {
      try {
        await confirmPasswordReset({ cpf: cpfInput.value, codigo: v.codigo, novaSenha: v.novaSenha });
        say('success', 'Senha redefinida. Entre com a nova senha.');
        setTimeout(() => navigate('/login'), 1200);
      } catch (/** @type {any} */ err) {
        if (err.fields) return showErrors(confirmar, err.fields);
        say('danger', err.message);
      }
    });
  });
}
