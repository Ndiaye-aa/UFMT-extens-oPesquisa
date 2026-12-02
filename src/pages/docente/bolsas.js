// @ts-check
import { html } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { formValues, showErrors, clearErrors, withBusy } from '../../utils/form.js';
import { chip, crumb, stat } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { openDialog } from '../../components/ufmt-dialog.js';
import { toast } from '../../components/ufmt-toast.js';
import { getProject } from '../../services/projects.service.js';
import { listGrants, addGrant, endGrant } from '../../services/acompanhamento.service.js';
import { TIPO_BOLSA } from '../../services/labels.js';

const ATIVA = { label: 'Ativa', variant: 'success', icon: 'fa-check' };
const ENCERRADA = { label: 'Encerrada', variant: 'neutral', icon: 'fa-lock' };

/** @typedef {{ project: any, data: any, error: any }} View */
/** @type {View | null} */
let view = null;

/** @param {View} v */
function body(v) {
  const { cotas, grants, elegiveis } = v.data;
  const livres = Object.entries(cotas).filter(
    ([, c]) => /** @type {any} */ (c).usadas < /** @type {any} */ (c).total,
  );
  return html`<div class="u-grid u-grid--2 app-stats" style="max-width:480px">
      ${Object.entries(cotas).map(([t, c]) => stat(`Cotas ${TIPO_BOLSA[t]}`, `${/** @type {any} */ (c).usadas} / ${/** @type {any} */ (c).total}`))}
    </div>
    ${v.error ? html`<div tabindex="-1" data-region="error">${alert('danger', v.error)}</div>` : ''}
    <div class="u-grid u-grid--2" style="align-items:start">
      <section class="u-card" aria-labelledby="bolsas-t">
        <h2 class="u-h3" id="bolsas-t">Bolsistas</h2>
        ${dataTable({
          caption: 'Bolsas do projeto',
          empty: 'Nenhuma bolsa vinculada.',
          columns: [
            { key: 'nome', label: 'Discente', mobile: 'title' },
            { key: 'tipo', label: 'Bolsa', render: (g) => `${TIPO_BOLSA[g.tipo]} · ${g.modalidade}` },
            {
              key: 'periodo',
              label: 'Período',
              render: (g) => `${formatDate(g.inicio)}${g.fim ? ` a ${formatDate(g.fim)}` : ' – atual'}`,
            },
            {
              key: 'situacao',
              label: 'Situação',
              mobile: 'status',
              render: (g) => chip(g.ativa ? ATIVA : ENCERRADA),
            },
            {
              key: 'acao',
              label: 'Ação',
              render: (g) =>
                g.ativa
                  ? html`<button
                      type="button"
                      class="u-btn u-btn--ghost u-btn--sm"
                      data-end="${g.id}"
                      aria-label="Encerrar bolsa de ${g.nome}"
                    >
                      Encerrar
                    </button>`
                  : '',
            },
          ],
          rows: grants,
        })}
      </section>
      <section class="u-card" aria-labelledby="vincular-t">
        <h2 class="u-h3" id="vincular-t">Vincular bolsa</h2>
        ${
          elegiveis.length && livres.length
            ? html`<form class="app-stack" data-form="bolsa" novalidate>
                <div class="u-field">
                  <label for="userId">Discente</label>
                  <select class="u-select" id="userId" name="userId">
                    <option value="">Escolha…</option>
                    ${elegiveis.map((/** @type {any} */ e) => html`<option value="${e.userId}">${e.nome}${e.bolsaEm.length ? ` (já tem bolsa em ${e.bolsaEm.join(', ')})` : ''}</option>`)}
                  </select>
                </div>
                <div class="u-field">
                  <label for="tipo">Fonte</label>
                  <select class="u-select" id="tipo" name="tipo">
                    ${livres.map(([t]) => html`<option value="${t}">${TIPO_BOLSA[t]}</option>`)}
                  </select>
                </div>
                <button type="submit" class="u-btn u-btn--primary">
                  <i class="fa-solid fa-hand-holding-dollar" aria-hidden="true"></i>Vincular bolsa
                </button>
                <p class="u-help" style="margin:0">
                  Cada discente pode ter só uma bolsa ativa, em qualquer projeto (RF23).
                </p>
              </form>`
            : html`<p class="u-muted" style="margin:0">
                ${livres.length ? 'Todos os participantes aprovados já têm bolsa neste projeto.' : 'Todas as cotas do projeto estão em uso.'}
              </p>`
        }
      </section>
    </div>`;
}

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  let project, data;
  try {
    project = await getProject(ctx.params.id);
    data = await listGrants(ctx.params.id);
  } catch (/** @type {any} */ err) {
    if (![403, 404].includes(err.status)) throw err;
    return html`<h1 class="u-h2">Bolsas</h1>
      ${alert('danger', err.message)}`;
  }
  view = { project, data, error: null };
  return html`${crumb([{ label: project.titulo, href: '#/docente/projetos' }, { label: 'Bolsas' }])}
    <h1 class="u-h2" style="margin:0" tabindex="-1">Bolsas · ${project.titulo}</h1>
    <div class="u-main" data-region="body">${body(view)}</div>`;
}

/** @param {HTMLElement} root @param {import('../../router/router.js').RouteCtx} ctx */
export function mount(root, ctx) {
  if (!view) return;
  const v = view;
  const region = /** @type {HTMLElement | null} */ (root.querySelector('[data-region="body"]'));
  if (!region) return;
  const reload = async () => {
    v.data = await listGrants(ctx.params.id);
    region.innerHTML = body(v).value;
    /** @type {HTMLElement | null} */ (region.querySelector('[data-region="error"]'))?.focus();
  };
  region.addEventListener('click', async (ev) => {
    const el = /** @type {HTMLElement | null} */ (/** @type {Element} */ (ev.target).closest('[data-end]'));
    if (!el) return;
    const g = v.data.grants.find((/** @type {any} */ x) => x.id === el.dataset.end);
    const res = await openDialog({
      title: `Encerrar a bolsa de ${g.nome}?`,
      body: 'A cota volta a ficar livre para outro participante.',
      confirmLabel: 'Encerrar bolsa',
      danger: true,
    });
    if (!res.confirmed) return;
    try {
      await endGrant(g.id);
      v.error = null;
      toast(`Bolsa de ${g.nome} encerrada.`, { variant: 'info' });
    } catch (/** @type {any} */ err) {
      v.error = err.message;
    }
    await reload();
  });
  region.addEventListener('submit', (ev) => {
    const form = /** @type {HTMLFormElement} */ (ev.target);
    ev.preventDefault();
    const f = formValues(form);
    if (!f.userId) return showErrors(form, { userId: 'Escolha o discente.' });
    clearErrors(form);
    withBusy(/** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]')), async () => {
      try {
        const g = await addGrant(ctx.params.id, { userId: f.userId, tipo: f.tipo });
        v.error = null;
        toast(`Bolsa ${TIPO_BOLSA[g.tipo]} vinculada a ${g.nome}.`);
      } catch (/** @type {any} */ err) {
        // Acúmulo indevido e falta de cota chegam do servidor (409).
        v.error = err.message;
      }
      await reload();
    });
  });
}
