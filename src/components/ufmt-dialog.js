// @ts-check
import { html } from '../utils/dom.js';

/**
 * @typedef {{
 *   title: string,
 *   body?: unknown,
 *   confirmLabel?: string,
 *   cancelLabel?: string,
 *   danger?: boolean,
 *   field?: { label: string, name?: string, required?: boolean, help?: string, minLength?: number },
 * }} DialogOptions
 * @typedef {{ confirmed: true, value: string } | { confirmed: false }} DialogResult
 */

let seq = 0;

/**
 * Diálogo modal nativo (<dialog>): o navegador prende o foco e fecha com Esc.
 * Ao fechar, devolve o foco a quem abriu. Usado em motivo de indeferimento, desligamento etc.
 * @param {DialogOptions} opts
 * @returns {Promise<DialogResult>}
 */
export function openDialog({
  title,
  body = '',
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  field,
}) {
  const id = `dlg-${++seq}`;
  const opener = /** @type {HTMLElement | null} */ (document.activeElement);
  const dialog = document.createElement('dialog');
  dialog.className = 'app-dialog';
  dialog.setAttribute('aria-labelledby', `${id}-t`);
  dialog.innerHTML = html`<form method="dialog" class="app-dialog__form" novalidate>
    <h2 class="u-h2" id="${id}-t">${title}</h2>
    ${body ? html`<div class="app-dialog__body">${body}</div>` : ''}
    ${
      field
        ? html`<div class="u-field">
            <label for="${id}-f">${field.label}</label>
            <textarea
              class="u-textarea"
              id="${id}-f"
              name="${field.name ?? 'value'}"
              ${field.required ? html`required` : ''}
            ></textarea>
            ${field.help ? html`<span class="u-help">${field.help}</span>` : ''}
          </div>`
        : ''
    }
    <div class="u-btn-row app-dialog__actions">
      <button type="button" class="u-btn u-btn--ghost" value="cancel" data-action="cancel">
        ${cancelLabel}
      </button>
      <button type="submit" class="u-btn ${danger ? 'u-btn--danger' : 'u-btn--primary'}" value="ok">
        ${confirmLabel}
      </button>
    </div>
  </form>`.value;
  document.body.append(dialog);

  return new Promise((resolve) => {
    /** @type {DialogResult} */
    let result = { confirmed: false };
    const form = /** @type {HTMLFormElement} */ (dialog.querySelector('form'));
    const input = /** @type {HTMLTextAreaElement | null} */ (dialog.querySelector('textarea'));
    form.addEventListener('submit', (ev) => {
      const value = input?.value.trim() ?? '';
      const min = field?.minLength ?? (field?.required ? 1 : 0);
      if (input && value.length < min) {
        ev.preventDefault();
        input.classList.add('is-error');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      result = { confirmed: true, value };
    });
    dialog.querySelector('[data-action="cancel"]')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      opener?.focus?.();
      resolve(result);
    });
    dialog.showModal();
    (input ?? /** @type {HTMLElement} */ (dialog.querySelector('[type="submit"]'))).focus();
  });
}

/** <ufmt-dialog> expõe o mesmo comportamento para quem preferir a tag. */
export class UfmtDialog extends HTMLElement {
  static open = openDialog;
}
customElements.define('ufmt-dialog', UfmtDialog);
