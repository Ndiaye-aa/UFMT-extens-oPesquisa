// @ts-check
import { formatCpf, isValidCpf } from './cpf.js';
import { escapeHtml } from './dom.js';

/** Lê os campos do formulário como objeto. @param {HTMLFormElement} form */
export const formValues = (form) =>
  /** @type {Record<string, string>} */ (Object.fromEntries(new FormData(form)));

/** @param {HTMLFormElement} form */
export function clearErrors(form) {
  form.querySelectorAll('.u-error-text[data-for]').forEach((el) => el.remove());
  form.querySelectorAll('.is-error').forEach((el) => {
    el.classList.remove('is-error');
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
  });
}

/**
 * Mostra a mensagem abaixo de cada campo e foca o primeiro com erro.
 * @param {HTMLFormElement} form
 * @param {Record<string, string>} fields
 */
export function showErrors(form, fields) {
  clearErrors(form);
  let first = /** @type {HTMLElement | null} */ (null);
  for (const [name, message] of Object.entries(fields)) {
    const input = /** @type {HTMLInputElement | null} */ (form.elements.namedItem(name));
    if (!input) continue;
    const id = `${input.id || name}-erro`;
    input.classList.add('is-error');
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
    input.insertAdjacentHTML(
      'afterend',
      `<span class="u-error-text" id="${id}" data-for="${escapeHtml(name)}"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>${escapeHtml(message)}</span>`,
    );
    first ??= input;
  }
  first?.focus();
}

/** Aplica a máscara ao digitar e valida ao sair do campo (RNF04). @param {HTMLInputElement} input */
export function bindCpfInput(input) {
  input.addEventListener('input', () => {
    input.value = formatCpf(input.value);
  });
  input.addEventListener('blur', () => {
    const form = input.form;
    if (!form || !input.value) return;
    if (!isValidCpf(input.value)) showErrors(form, { [input.name]: 'CPF inválido. Confira os dígitos.' });
    else if (input.classList.contains('is-error')) clearErrors(form);
  });
}

/**
 * Desabilita o botão e mostra "carregando" durante a ação.
 * @param {HTMLButtonElement} button
 * @param {() => Promise<void>} action
 */
export async function withBusy(button, action) {
  const label = button.innerHTML;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Aguarde…';
  try {
    await action();
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    button.innerHTML = label;
  }
}
