// @ts-check
import { html } from '../../utils/dom.js';
import { formatDate, formatDayMonth } from '../../utils/format.js';
import { chip, crumb } from '../../components/ui.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { openDialog } from '../../components/ufmt-dialog.js';
import { toast } from '../../components/ufmt-toast.js';
import { listAllReports, acceptReport, returnReport } from '../../services/coordenacao.service.js';
import { STATUS_RELATORIO } from '../../services/labels.js';
import { MOTIVO_MIN } from '../../services/selection.rules.js';

const FILTERS = [
  ['', 'Todos'],
  ['ATRASADO', 'Atrasados'],
  ['ENVIADO', 'Para analisar'],
  ['PENDENTE', 'Pendentes'],
  ['ACEITO', 'Aceitos'],
];

/** @param {any[]} list @param {string} filter */
function body(list, filter) {
  const count = (/** @type {string} */ s) =>
    s ? list.filter((r) => r.statusExibido === s).length : list.length;
  const rows = filter ? list.filter((r) => r.statusExibido === filter) : list;
  return html`<div class="app-chips" role="group" aria-label="Filtrar por situação">
      ${FILTERS.map(
        ([k, l]) =>
          html`<button
            type="button"
            class="u-chip ${filter === k ? 'u-chip--primary' : 'u-chip--neutral'} app-chip-btn"
            data-filter="${k}"
            aria-pressed="${filter === k}"
          >
            ${l} (${count(k)})
          </button>`,
      )}
    </div>
    ${dataTable({
      caption: 'Relatórios exigidos',
      empty: 'Nenhum relatório nesta situação.',
      rowKey: (r) => r.id,
      columns: [
        {
          key: 'projeto',
          label: 'Projeto',
          mobile: 'title',
          render: (r) =>
            html`${r.project.titulo}
              <div class="u-help">${r.project.docente}</div>`,
        },
        { key: 'titulo', label: 'Relatório' },
        { key: 'prazo', label: 'Prazo', render: (r) => formatDayMonth(r.prazo) },
        {
          key: 'status',
          label: 'Situação',
          mobile: 'status',
          render: (r) => chip(STATUS_RELATORIO[r.statusExibido]),
        },
        {
          key: 'acao',
          label: 'Ação',
          render: (r) =>
            r.status === 'ENVIADO'
              ? html`<div class="u-btn-row">
                  <button
                    type="button"
                    class="u-btn u-btn--primary u-btn--sm"
                    data-review="${r.id}"
                    aria-label="Analisar ${r.titulo} de ${r.project.titulo}"
                  >
                    Analisar
                  </button>
                </div>`
              : r.status === 'ACEITO' && r.enviadoEm
                ? html`<span class="u-help">Enviado em ${formatDate(r.enviadoEm)}</span>`
                : '',
        },
      ],
      rows,
    })}`;
}

/** @type {any[]} */
let list = [];

export async function render() {
  list = await listAllReports();
  return html`${crumb([{ label: 'Relatórios exigidos' }])}
    <h1 class="u-h2" style="margin:0" tabindex="-1">Relatórios exigidos</h1>
    <section class="u-main" data-region="body" aria-label="Relatórios">${body(list, '')}</section>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const region = /** @type {HTMLElement} */ (root.querySelector('[data-region="body"]'));
  let filter = '';
  const paint = () => {
    region.innerHTML = body(list, filter).value;
  };
  region.addEventListener('click', async (ev) => {
    const el = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-filter], [data-review]')
    );
    if (!el) return;
    if (el.dataset.filter !== undefined) {
      filter = el.dataset.filter;
      paint();
      /** @type {HTMLElement | null} */ (region.querySelector(`[data-filter="${filter}"]`))?.focus();
      return;
    }
    const r = list.find((x) => x.id === el.dataset.review);
    const decide = await openDialog({
      title: `${r.titulo} · ${r.project.titulo}`,
      body: html`<p style="margin:0 0 8px"><b>Resumo enviado:</b> ${r.resumo}</p>
        ${r.arquivoNome ? html`<p class="u-help" style="margin:0">Arquivo: ${r.arquivoNome}</p>` : ''}`,
      confirmLabel: 'Aceitar relatório',
      cancelLabel: 'Devolver para ajustes',
    });
    try {
      if (decide.confirmed) {
        await acceptReport(r.id);
        toast(`Relatório aceito: ${r.project.titulo}.`);
      } else {
        const back = await openDialog({
          title: 'Devolver para ajustes',
          field: {
            label: 'O que precisa ser corrigido',
            required: true,
            minLength: MOTIVO_MIN,
            help: 'O docente recebe este texto.',
          },
          confirmLabel: 'Devolver',
          cancelLabel: 'Voltar',
          danger: true,
        });
        if (!back.confirmed) return;
        await returnReport(r.id, back.value);
        toast(`Relatório devolvido: ${r.project.titulo}. O docente foi avisado.`, { variant: 'info' });
      }
      list = await listAllReports();
      paint();
    } catch (/** @type {any} */ err) {
      toast(err.message, { variant: 'danger' });
    }
  });
}
