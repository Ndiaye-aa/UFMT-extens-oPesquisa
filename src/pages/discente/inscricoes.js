// @ts-check
import { html } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { chip, crumb, modalidadeChip } from '../../components/ui.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { alert } from '../../components/ufmt-alert.js';
import { openDialog } from '../../components/ufmt-dialog.js';
import { toast } from '../../components/ufmt-toast.js';
import {
  listMyEnrollments,
  cancelEnrollment,
  onEnrollmentsChanged,
} from '../../services/enrollment.service.js';
import { MODALIDADE, STATUS_INSCRICAO } from '../../services/labels.js';

/** @param {any} e */
function action(e) {
  const t = e.project.titulo;
  switch (e.status) {
    case 'EM_ANALISE':
      return html`<button
        type="button"
        class="u-btn u-btn--ghost u-btn--sm"
        data-cancel="${e.id}"
        aria-label="Cancelar inscrição em ${t}"
      >
        Cancelar
      </button>`;
    case 'APROVADA':
      return html`<a
        class="u-btn u-btn--secondary u-btn--sm"
        href="#/discente/meus-projetos/${e.projectId}"
        aria-label="Abrir projeto ${t}"
        >Abrir projeto</a
      >`;
    case 'INDEFERIDA':
    case 'DESLIGADA':
      return e.motivo
        ? html`<button
            type="button"
            class="u-btn u-btn--ghost u-btn--sm"
            data-motivo="${e.id}"
            aria-label="Ver motivo: ${t}"
            aria-controls="motivo"
          >
            Ver motivo
          </button>`
        : '—';
    case 'CONCLUIDA':
      return html`<a
        class="u-btn u-btn--secondary u-btn--sm"
        href="#/discente/certificados"
        aria-label="Certificado de ${t}"
        >Certificado</a
      >`;
    default:
      return '—';
  }
}

/** @param {any[]} list */
const table = (list) =>
  list.length
    ? dataTable({
        caption: 'Minhas inscrições',
        rowKey: (e) => e.id,
        columns: [
          {
            key: 'projeto',
            label: 'Projeto',
            mobile: 'title',
            render: (e) => html`<b>${e.project.titulo}</b>`,
          },
          {
            key: 'modalidade',
            label: 'Modalidade',
            render: (e) =>
              html`<span class="u-hide-m">${MODALIDADE[e.project.modalidade]?.label}</span
                ><span class="app-show-m">${modalidadeChip(e.project.modalidade)}</span>`,
          },
          { key: 'docente', label: 'Docente', render: (e) => e.project.docente?.nome ?? '—' },
          { key: 'criadoEm', label: 'Inscrito em', render: (e) => formatDate(e.criadoEm) },
          {
            key: 'status',
            label: 'Status',
            mobile: 'status',
            render: (e) => chip(STATUS_INSCRICAO[e.status]),
          },
          { key: 'acoes', label: 'Ações', render: action },
        ],
        rows: list,
      })
    : html`<div class="u-card app-empty-state">
        <i class="fa-solid fa-clipboard-list" aria-hidden="true"></i>
        <p><b>Você ainda não se inscreveu em nenhum projeto.</b></p>
        <a class="u-btn u-btn--secondary" href="#/discente/catalogo">Ver catálogo de projetos</a>
      </div>`;

/** @param {any} e */
const motivoAlert = (e) =>
  alert(
    'danger',
    html`<b>${e.project.titulo} — ${STATUS_INSCRICAO[e.status].label.toLowerCase()}.</b><br />Motivo informado
      pelo docente: ${e.motivo}`,
  );

/** Lista carregada no render, reaproveitada no mount. @type {any[]} */
let initial = [];

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  const list = await listMyEnrollments();
  initial = list;
  const enviada = ctx.query.get('enviada');
  const sent = enviada && list.some((/** @type {any} */ e) => e.id === enviada);
  return html`${crumb([{ label: 'Minhas inscrições' }])}
    <h1 class="u-h2" style="margin:0" tabindex="-1">Minhas inscrições</h1>
    ${
      sent
        ? alert(
            'success',
            html`<b>Inscrição enviada!</b> Seus dados foram preenchidos pelo perfil. O status muda aqui assim
              que o docente avaliar.`,
          )
        : alert('info', 'O status é atualizado em tempo real assim que o docente avalia sua candidatura.', {
            icon: 'fa-rotate',
          })
    }
    <section data-region="list" aria-label="Lista de inscrições">${table(list)}</section>
    <div id="motivo" data-region="motivo" tabindex="-1"></div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const listRegion = /** @type {HTMLElement} */ (root.querySelector('[data-region="list"]'));
  const motivoRegion = /** @type {HTMLElement} */ (root.querySelector('[data-region="motivo"]'));
  /** @type {any[]} */
  let current = [];
  let reqId = 0;

  /** Recarrega e anuncia o que mudou de status desde a última vez. @param {{ announce?: boolean }} [opts] */
  async function refresh({ announce = false } = {}) {
    const id = ++reqId;
    try {
      const list = await listMyEnrollments();
      if (id !== reqId) return;
      if (announce) {
        for (const e of list) {
          const before = current.find((c) => c.id === e.id);
          if (before && before.status !== e.status) {
            const variant =
              e.status === 'APROVADA' ? 'success' : e.status === 'INDEFERIDA' ? 'danger' : 'info';
            toast(`${e.project.titulo}: inscrição ${STATUS_INSCRICAO[e.status].label.toLowerCase()}.`, {
              variant,
            });
          }
        }
      }
      current = list;
      listRegion.innerHTML = table(list).value;
    } catch (/** @type {any} */ err) {
      if (id === reqId)
        listRegion.innerHTML = alert(
          'danger',
          `Não foi possível atualizar a lista. ${err.message ?? ''}`,
        ).value;
    }
  }

  const onClick = async (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-cancel], [data-motivo]')
    );
    if (!el || !root.contains(el)) return;
    const e = current.find((x) => x.id === (el.dataset.cancel ?? el.dataset.motivo));
    if (!e) return;
    if (el.dataset.motivo) {
      motivoRegion.innerHTML = motivoAlert(e).value;
      motivoRegion.focus();
      return;
    }
    const res = await openDialog({
      title: 'Cancelar inscrição?',
      body: html`Você sai da seleção de <b>${e.project.titulo}</b>. Para voltar, será preciso se inscrever de
        novo enquanto houver vagas.`,
      confirmLabel: 'Cancelar inscrição',
      cancelLabel: 'Manter inscrição',
      danger: true,
    });
    if (!res.confirmed) return;
    try {
      await cancelEnrollment(e.id);
      toast('Inscrição cancelada.', { variant: 'info' });
      await refresh();
      /** @type {HTMLElement} */ (root.querySelector('h1')).focus();
    } catch (/** @type {any} */ err) {
      toast(err.message ?? 'Não foi possível cancelar.', { variant: 'danger' });
      refresh();
    }
  };

  current = initial;
  root.addEventListener('click', onClick);
  const off = onEnrollmentsChanged(() => refresh({ announce: true }));
  return () => {
    reqId++;
    off();
    root.removeEventListener('click', onClick);
  };
}
