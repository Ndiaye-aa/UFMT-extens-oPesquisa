// @ts-check
import { html } from '../../utils/dom.js';
import { formatDate, formatDayMonth } from '../../utils/format.js';
import { crumb } from '../../components/ui.js';
import { toast } from '../../components/ufmt-toast.js';
import { listNotifications, markRead } from '../../services/acompanhamento.service.js';
import { TIPO_AVISO } from '../../services/labels.js';

/** @param {any} data */
function body(data) {
  return html`<section class="u-card" aria-labelledby="prazos-t">
      <h2 class="u-h3" id="prazos-t">
        <i class="fa-solid fa-hourglass-half u-muted" aria-hidden="true"></i> Próximos prazos e reuniões
      </h2>
      ${
        data.prazos.length
          ? html`<ul class="app-notices">
              ${data.prazos.map(
                (/** @type {any} */ p) =>
                  html`<li class="app-notice">
                    <span class="app-notice__date" aria-hidden="true">${formatDayMonth(p.data)}</span>
                    <div>
                      <a href="${p.link}">${p.texto}</a>
                      <div class="u-help">${p.projeto}</div>
                    </div>
                  </li>`,
              )}
            </ul>`
          : html`<p class="u-muted" style="margin:0">Nada para os próximos dias.</p>`
      }
    </section>
    <section class="u-card" aria-labelledby="avisos-t">
      <div class="u-toolbar" style="margin-bottom:8px">
        <h2 class="u-h3" id="avisos-t" style="margin:0">
          Avisos
          ${data.naoLidos ? html`<span class="u-chip u-chip--warning">${data.naoLidos} ${data.naoLidos === 1 ? 'novo' : 'novos'}</span>` : ''}
        </h2>
        ${data.naoLidos ? html`<button type="button" class="u-btn u-btn--ghost u-btn--sm" data-action="read-all">Marcar todos como lidos</button>` : ''}
      </div>
      ${
        data.avisos.length
          ? html`<ul class="app-notices">
              ${data.avisos.map((/** @type {any} */ n) => {
                const t = TIPO_AVISO[n.tipo] ?? { label: n.tipo, icon: 'fa-bell' };
                return html`<li class="app-notice ${n.lido ? '' : 'is-unread'}">
                  <i class="fa-solid ${t.icon} app-notice__icon" aria-hidden="true"></i>
                  <div>
                    ${n.lido ? '' : html`<span class="app-sr-only">Novo: </span>`}<a
                      href="${n.link}"
                      data-read="${n.id}"
                      >${n.texto}</a
                    >
                    <div class="u-help">${t.label} · ${formatDate(n.criadoEm)}</div>
                  </div>
                </li>`;
              })}
            </ul>`
          : html`<p class="u-muted" style="margin:0">Você não tem avisos.</p>`
      }
    </section>`;
}

export async function render() {
  const data = await listNotifications();
  return html`${crumb([{ label: 'Avisos e prazos' }])}
    <h1 class="u-h2" style="margin:0" tabindex="-1">Avisos e prazos</h1>
    <p class="u-muted" style="margin:0">Os mesmos avisos chegam ao seu e-mail cadastrado no perfil.</p>
    <div class="u-main" data-region="body">${body(data)}</div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const region = /** @type {HTMLElement} */ (root.querySelector('[data-region="body"]'));
  const onClick = async (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-action="read-all"], [data-read]')
    );
    if (!el) return;
    if (el.dataset.read) {
      // Abrir um aviso o marca como lido; a navegação segue normalmente.
      markRead([el.dataset.read]).catch(() => {});
      return;
    }
    const data = await markRead();
    region.innerHTML = body(data).value;
    toast('Avisos marcados como lidos.', { variant: 'info' });
    /** @type {HTMLElement} */ (root.querySelector('h1')).focus();
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
