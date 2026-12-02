// @ts-check
import { html } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { crumb } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { openDialog } from '../../components/ufmt-dialog.js';
import { toast } from '../../components/ufmt-toast.js';
import { listGrantsOverview, endGrantAsCoord } from '../../services/coordenacao.service.js';
import { TIPO_BOLSA } from '../../services/labels.js';

/** @param {{ total: number, usadas: number }} c */
const cota = (c) => (c.total ? `${c.usadas} / ${c.total}` : '—');

/** @param {any} data */
function body(data) {
  return html`<section
      class="u-card ${data.acumulos.length ? 'app-danger-card' : ''}"
      aria-labelledby="acum-t"
    >
      <h2 class="u-h3" id="acum-t">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Acúmulo indevido de bolsa
      </h2>
      ${
        data.acumulos.length
          ? html`<p style="margin:0 0 12px">
                Cada discente pode ter uma bolsa ativa. Encerre a bolsa excedente; discente e docente são
                avisados.
              </p>
              ${data.acumulos.map(
                (/** @type {any} */ a) =>
                  html`<div class="app-acumulo">
                    <h3 class="u-h3">${a.nome}</h3>
                    ${dataTable({
                      caption: `Bolsas de ${a.nome}`,
                      rowKey: (g) => g.id,
                      columns: [
                        { key: 'projeto', label: 'Projeto', mobile: 'title' },
                        { key: 'docente', label: 'Docente' },
                        {
                          key: 'bolsa',
                          label: 'Bolsa',
                          render: (g) => `${TIPO_BOLSA[g.tipo]} · ${g.modalidade}`,
                        },
                        { key: 'inicio', label: 'Desde', render: (g) => formatDate(g.inicio) },
                        {
                          key: 'acao',
                          label: 'Ação',
                          render: (g) =>
                            html`<button
                              type="button"
                              class="u-btn u-btn--danger u-btn--sm"
                              data-end="${g.id}"
                              data-nome="${a.nome}"
                              data-projeto="${g.projeto}"
                              aria-label="Encerrar bolsa de ${a.nome} em ${g.projeto}"
                            >
                              Encerrar esta bolsa
                            </button>`,
                        },
                      ],
                      rows: a.bolsas,
                    })}
                  </div>`,
              )}`
          : alert('success', 'Nenhum acúmulo de bolsa no momento.')
      }
    </section>
    <section class="u-card" aria-labelledby="cotas-t">
      <h2 class="u-h3" id="cotas-t">Cotas por projeto ativo</h2>
      ${dataTable({
        caption: 'Cotas de bolsa por projeto',
        empty: 'Nenhum projeto ativo com cotas.',
        rowKey: (p) => p.id,
        columns: [
          { key: 'titulo', label: 'Projeto', mobile: 'title' },
          { key: 'docente', label: 'Docente' },
          { key: 'cnpq', label: 'CNPq', num: true, render: (p) => cota(p.CNPQ) },
          { key: 'proec', label: 'PROEC', num: true, render: (p) => cota(p.PROEC) },
        ],
        rows: data.projetos,
      })}
    </section>`;
}

export async function render() {
  const data = await listGrantsOverview();
  return html`${crumb([{ label: 'Bolsas e cotas' }])}
    <h1 class="u-h2" style="margin:0" tabindex="-1">Bolsas e cotas</h1>
    <div class="u-main" data-region="body">${body(data)}</div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const region = /** @type {HTMLElement} */ (root.querySelector('[data-region="body"]'));
  region.addEventListener('click', async (ev) => {
    const el = /** @type {HTMLElement | null} */ (/** @type {Element} */ (ev.target).closest('[data-end]'));
    if (!el) return;
    const res = await openDialog({
      title: `Encerrar a bolsa de ${el.dataset.nome} em ${el.dataset.projeto}?`,
      body: 'A bolsa termina hoje e a cota volta a ficar livre. O discente e o docente do projeto são avisados.',
      confirmLabel: 'Encerrar bolsa',
      danger: true,
    });
    if (!res.confirmed) return;
    try {
      await endGrantAsCoord(/** @type {string} */ (el.dataset.end));
      toast(`Bolsa de ${el.dataset.nome} em ${el.dataset.projeto} encerrada.`, { variant: 'info' });
    } catch (/** @type {any} */ err) {
      toast(err.message, { variant: 'danger' });
    }
    region.innerHTML = body(await listGrantsOverview()).value;
    /** @type {HTMLElement} */ (root.querySelector('h1')).focus();
  });
}
