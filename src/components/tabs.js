// @ts-check
import { html } from '../utils/dom.js';

/**
 * Abas do DS (u-tabs) com o padrão ARIA de tabs: setas movem, Home/End vão às pontas.
 * @param {string} id prefixo único
 * @param {{ key: string, label: string, panel: unknown }[]} items
 * @param {string} [active]
 */
export function tabs(id, items, active = items[0]?.key) {
  return html`<div class="app-tabs" data-tabs="${id}">
    <div class="u-tabs" role="tablist" aria-label="Seções">
      ${items.map(
        (t) =>
          html`<a
            href="#"
            role="tab"
            id="${id}-tab-${t.key}"
            aria-controls="${id}-panel-${t.key}"
            aria-selected="${t.key === active}"
            tabindex="${t.key === active ? 0 : -1}"
            class="${t.key === active ? 'is-active' : ''}"
            data-tab="${t.key}"
            >${t.label}</a
          >`,
      )}
    </div>
    ${items.map(
      (t) =>
        html`<div
          role="tabpanel"
          id="${id}-panel-${t.key}"
          aria-labelledby="${id}-tab-${t.key}"
          tabindex="0"
          class="app-tabpanel"
          ${t.key === active ? '' : html`hidden`}
        >
          ${t.panel}
        </div>`,
    )}
  </div>`;
}

/**
 * Liga o comportamento das abas dentro de root.
 * @param {HTMLElement} root
 * @param {(key: string) => void} [onChange]
 * @returns {() => void}
 */
export function bindTabs(root, onChange) {
  /** @param {HTMLElement} tab */
  const select = (tab) => {
    const box = /** @type {HTMLElement} */ (tab.closest('[data-tabs]'));
    box.querySelectorAll('[role="tab"]').forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.setAttribute('tabindex', on ? '0' : '-1');
      t.classList.toggle('is-active', on);
      const panel = box.querySelector(`#${t.getAttribute('aria-controls')}`);
      if (panel) /** @type {HTMLElement} */ (panel).hidden = !on;
    });
    tab.focus();
    onChange?.(/** @type {string} */ (tab.dataset.tab));
  };
  const onClick = (/** @type {Event} */ ev) => {
    const tab = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[role="tab"]')
    );
    if (!tab || !root.contains(tab)) return;
    ev.preventDefault();
    select(tab);
  };
  const onKey = (/** @type {KeyboardEvent} */ ev) => {
    const tab = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[role="tab"]')
    );
    if (!tab || !root.contains(tab)) return;
    const all = /** @type {HTMLElement[]} */ ([...tab.parentElement.querySelectorAll('[role="tab"]')]);
    const i = all.indexOf(tab);
    const next = {
      ArrowRight: all[(i + 1) % all.length],
      ArrowLeft: all[(i - 1 + all.length) % all.length],
      Home: all[0],
      End: all[all.length - 1],
    }[ev.key];
    if (next) {
      ev.preventDefault();
      select(next);
    }
  };
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKey);
  return () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKey);
  };
}
