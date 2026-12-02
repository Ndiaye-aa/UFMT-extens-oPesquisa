// @ts-check
import { html } from '../../utils/dom.js';
import { formatCoef, formatDate, ordinal } from '../../utils/format.js';
import { crumb, modalidadeChip } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { openDialog } from '../../components/ufmt-dialog.js';
import { toast } from '../../components/ufmt-toast.js';
import { listProposals, approveProposal, rejectProposal } from '../../services/coordenacao.service.js';
import { formatHorario, TIPO_BOLSA } from '../../services/labels.js';
import { MOTIVO_MIN } from '../../services/selection.rules.js';

/** @param {any} p @param {boolean} open */
const proposalCard = (p, open) => {
  const r = p.requisitos;
  const reqs = [
    r.semestreMin > 1 ? `Semestre ≥ ${ordinal(r.semestreMin)}` : null,
    r.coeficienteMin > 0 ? `Coeficiente ≥ ${formatCoef(r.coeficienteMin)}` : null,
    ...r.horarios.map((/** @type {any} */ h) => `Disponível ${formatHorario(h)}`),
  ].filter(Boolean);
  return html`<details class="u-card app-proposal" id="prop-${p.id}" ${open ? html`open` : ''}>
    <summary>
      <div class="u-project__top">
        ${modalidadeChip(p.modalidade)}<span class="u-chip u-chip--warning"
          ><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i>Em aprovação</span
        >
      </div>
      <span class="app-proposal__title">${p.titulo}</span>
      <span class="u-help"
        >${p.docente?.nome ?? '—'} · ${p.unidade} ·
        ${p.periodo}${p.enviadoEm ? ` · enviada em ${formatDate(p.enviadoEm)}` : ''}</span
      >
    </summary>
    <div class="app-proposal__body">
      <p style="margin:0 0 8px">${p.descricao}</p>
      ${
        p.objetivos.length
          ? html`<ul class="app-plain-list">
              ${p.objetivos.map((/** @type {string} */ o) => html`<li>${o}</li>`)}
            </ul>`
          : ''
      }
      <dl class="app-dl app-dl--grid">
        <dt>Vagas</dt>
        <dd>${p.vagas}</dd>
        <dt>Carga horária</dt>
        <dd>${p.cargaHoraria} h</dd>
        <dt>Inscrições</dt>
        <dd>${formatDate(p.inscricoesInicio)} a ${formatDate(p.inscricoesFim)}</dd>
        <dt>Requisitos</dt>
        <dd>${reqs.length ? reqs.join(' · ') : 'Nenhum'}</dd>
        <dt>Cotas de bolsa</dt>
        <dd>
          ${
            p.cotasBolsa
              ? Object.entries(p.cotasBolsa)
                  .map(([t, n]) => `${TIPO_BOLSA[t]}: ${n}`)
                  .join(' · ')
              : 'Não solicitadas'
          }
        </dd>
      </dl>
      ${dataTable({
        caption: 'Plano de trabalho',
        columns: [
          { key: 'etapa', label: 'Etapa', mobile: 'title' },
          { key: 'periodo', label: 'Período' },
        ],
        rows: p.plano,
      })}
      <div class="u-btn-row app-form-actions" style="margin-top:12px">
        <button type="button" class="u-btn u-btn--danger" data-reject="${p.id}">Recusar</button>
        <button type="button" class="u-btn u-btn--primary" data-approve="${p.id}">
          <i class="fa-solid fa-check" aria-hidden="true"></i>Aprovar e abrir inscrições
        </button>
      </div>
    </div>
  </details>`;
};

/** @param {any[]} list @param {string | null} openId */
const body = (list, openId) =>
  list.length
    ? html`${list.map((p) => proposalCard(p, p.id === openId || list.length === 1))}`
    : html`<div class="u-card app-empty-state">
        <i class="fa-solid fa-file-signature" aria-hidden="true"></i>
        <p><b>Nenhuma proposta aguardando decisão.</b></p>
      </div>`;

/** @type {any[]} */
let list = [];

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  list = await listProposals();
  return html`${crumb([{ label: 'Aprovar propostas' }])}
    <h1 class="u-h2" style="margin:0" tabindex="-1">Aprovar propostas</h1>
    ${alert('info', 'Ao aprovar, o projeto entra no catálogo com inscrições abertas e passam a ser exigidos os relatórios parcial e final.')}
    <div class="u-main" data-region="body">${body(list, ctx.query.get('id'))}</div>`;
}

/** @param {HTMLElement} root @param {import('../../router/router.js').RouteCtx} ctx */
export function mount(root, ctx) {
  const region = /** @type {HTMLElement} */ (root.querySelector('[data-region="body"]'));
  const openId = ctx.query.get('id');
  if (openId)
    /** @type {HTMLElement | null} */ (region.querySelector(`#prop-${CSS.escape(openId)} summary`))?.focus();
  region.addEventListener('click', async (ev) => {
    const el = /** @type {HTMLButtonElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-approve], [data-reject]')
    );
    if (!el) return;
    const p = list.find((x) => x.id === (el.dataset.approve ?? el.dataset.reject));
    try {
      if (el.dataset.approve) {
        await approveProposal(p.id);
        toast(`Proposta aprovada: ${p.titulo}. As inscrições estão abertas no catálogo.`);
      } else {
        const res = await openDialog({
          title: `Recusar ${p.titulo}?`,
          field: {
            label: 'Motivo',
            required: true,
            minLength: MOTIVO_MIN,
            help: 'O docente recebe este texto.',
          },
          confirmLabel: 'Recusar proposta',
          danger: true,
        });
        if (!res.confirmed) return;
        await rejectProposal(p.id, res.value);
        toast(`Proposta recusada: ${p.titulo}. O docente foi avisado.`, { variant: 'info' });
      }
      list = await listProposals();
      region.innerHTML = body(list, null).value;
      /** @type {HTMLElement} */ (root.querySelector('h1')).focus();
    } catch (/** @type {any} */ err) {
      toast(err.message, { variant: 'danger' });
    }
  });
}
