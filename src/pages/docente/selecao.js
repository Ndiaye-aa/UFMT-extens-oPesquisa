// @ts-check
import { html } from '../../utils/dom.js';
import { formatCoef, ordinal } from '../../utils/format.js';
import { plural } from '../../utils/text.js';
import { chip, crumb, stat } from '../../components/ui.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { alert } from '../../components/ufmt-alert.js';
import { openDialog } from '../../components/ufmt-dialog.js';
import { toast } from '../../components/ufmt-toast.js';
import { getCandidates, approve, reject, approveMany } from '../../services/docente.service.js';
import { STATUS_INSCRICAO, formatHorario } from '../../services/labels.js';
import { MOTIVO_MIN } from '../../services/selection.rules.js';

const FILTERS = [
  ['', 'Todos'],
  ['EM_ANALISE', 'Em análise'],
  ['APROVADA', 'Aprovados'],
  ['INDEFERIDA', 'Indeferidos'],
];
const SORTS = [
  ['coeficiente', 'Ordenar por coeficiente'],
  ['semestre', 'Ordenar por semestre'],
  ['nome', 'Ordenar por nome'],
  ['data', 'Ordenar por data de inscrição'],
];

/** @typedef {{ data: any, filter: string, sort: string, selected: Set<string>, notice: any }} View */

/** @param {any[]} list @param {string} sort */
function sorted(list, sort) {
  const by = {
    coeficiente: (/** @type {any} */ a, /** @type {any} */ b) =>
      (b.coeficiente ?? -1) - (a.coeficiente ?? -1),
    semestre: (/** @type {any} */ a, /** @type {any} */ b) => (b.semestre ?? 0) - (a.semestre ?? 0),
    nome: (/** @type {any} */ a, /** @type {any} */ b) => a.nome.localeCompare(b.nome),
    data: (/** @type {any} */ a, /** @type {any} */ b) => a.criadoEm.localeCompare(b.criadoEm),
  }[sort];
  return [...list].sort((a, b) => by(a, b) || a.nome.localeCompare(b.nome));
}

/** @param {View} v */
function body(v) {
  const { project, candidates, dadosVisiveis } = v.data;
  const count = (/** @type {string} */ s) =>
    candidates.filter((/** @type {any} */ c) => c.status === s).length;
  const aprovados = count('APROVADA') + count('CONCLUIDA');
  const cheio = project.vagasRestantes === 0;
  const horario = project.requisitos.horarios[0];
  const rows = sorted(
    v.filter ? candidates.filter((/** @type {any} */ c) => c.status === v.filter) : candidates,
    v.sort,
  );
  const pendentes = rows.filter((/** @type {any} */ c) => c.status === 'EM_ANALISE');
  const allChecked =
    pendentes.length > 0 && pendentes.every((/** @type {any} */ c) => v.selected.has(c.enrollmentId));

  /** @type {import('../../components/ufmt-data-table.js').Column[]} */
  const columns = [
    {
      key: 'sel',
      label: '',
      mobile: 'hide',
      render: (c) =>
        c.status === 'EM_ANALISE'
          ? html`<input
              type="checkbox"
              data-select="${c.enrollmentId}"
              aria-label="Selecionar ${c.nome}"
              ${v.selected.has(c.enrollmentId) ? html`checked` : ''}
            />`
          : '',
    },
    { key: 'nome', label: 'Discente', mobile: 'title', render: (c) => html`<b>${c.nome}</b>` },
    { key: 'rga', label: 'RGA', render: (c) => c.rga ?? '—' },
    { key: 'semestre', label: 'Semestre', render: (c) => (c.semestre ? ordinal(c.semestre) : '—') },
    {
      key: 'coeficiente',
      label: 'Coeficiente',
      num: true,
      render: (c) => (c.coeficiente == null ? '—' : formatCoef(c.coeficiente)),
    },
    ...(horario
      ? [
          /** @type {import('../../components/ufmt-data-table.js').Column} */ ({
            key: 'disp',
            label: `Disponível ${formatHorario(horario)}`,
            render: (c) => {
              const ok = c.requisitos.items.find((/** @type {any} */ i) => i.key.startsWith('horario-'))?.ok;
              return ok
                ? html`<i class="fa-solid fa-check" style="color:var(--success)" aria-hidden="true"></i> Sim`
                : html`<i class="fa-solid fa-xmark" style="color:var(--danger)" aria-hidden="true"></i> Não`;
            },
          }),
        ]
      : []),
    {
      key: 'req',
      label: 'Requisitos',
      render: (c) => {
        const { atendidos, total } = c.requisitos;
        const faltam = c.requisitos.items
          .filter((/** @type {any} */ i) => !i.ok)
          .map((/** @type {any} */ i) => i.label)
          .join('; ');
        return html`<span
          class="u-chip u-chip--${atendidos === total ? 'success' : 'danger'}"
          title="${faltam ? `Não atende: ${faltam}` : 'Atende a todos'}"
          >${atendidos}/${total}</span
        >`;
      },
    },
    { key: 'status', label: 'Situação', mobile: 'status', render: (c) => chip(STATUS_INSCRICAO[c.status]) },
    {
      key: 'acoes',
      label: 'Ações',
      render: (c) =>
        c.status === 'EM_ANALISE'
          ? html`<div class="u-btn-row">
              <button
                type="button"
                class="u-btn u-btn--primary u-btn--sm"
                data-approve="${c.enrollmentId}"
                aria-label="Aprovar ${c.nome}"
                ${cheio ? html`disabled aria-describedby="limite-vagas"` : ''}
              >
                Aprovar
              </button>
              <button
                type="button"
                class="u-btn u-btn--danger u-btn--sm"
                data-reject="${c.enrollmentId}"
                aria-label="Indeferir ${c.nome}"
              >
                Indeferir
              </button>
            </div>`
          : '—',
    },
  ];

  return html`<div class="u-grid u-grid--4 app-stats">
      ${stat('Inscritos', candidates.length)} ${stat('Vagas', project.vagas)}
      <div class="u-stat">
        <div class="u-stat__label">Aprovados</div>
        <div class="u-stat__value">${aprovados}</div>
        <div
          class="u-progress"
          role="progressbar"
          aria-label="Vagas ocupadas"
          aria-valuemin="0"
          aria-valuemax="${project.vagas}"
          aria-valuenow="${aprovados}"
        >
          <span style="width:${Math.round((aprovados / project.vagas) * 100)}%"></span>
        </div>
      </div>
      ${stat('Vagas restantes', project.vagasRestantes)}
    </div>
    ${v.notice ?? ''}
    ${cheio ? html`<div id="limite-vagas">${alert('warning', html`<b>Limite de ${project.vagas} vagas atingido.</b> Novas aprovações ficam bloqueadas; você ainda pode indeferir.`)}</div>` : ''}
    <div class="u-toolbar app-selection-tools">
      <div class="app-chips" role="group" aria-label="Filtrar por situação" style="margin:0">
        ${FILTERS.map(
          ([k, label]) =>
            html`<button
              type="button"
              class="u-chip ${v.filter === k ? 'u-chip--primary' : 'u-chip--neutral'} app-chip-btn"
              data-filter="${k}"
              aria-pressed="${v.filter === k}"
            >
              ${label} (${k ? (k === 'APROVADA' ? aprovados : count(k)) : candidates.length})
            </button>`,
        )}
      </div>
      <div class="u-btn-row u-hide-m">
        <label class="u-check"
          ><input
            type="checkbox"
            data-select-all
            ${allChecked ? html`checked` : ''}
            ${pendentes.length ? '' : html`disabled`}
          />
          Selecionar em análise</label
        >
        <button
          type="button"
          class="u-btn u-btn--primary u-btn--sm"
          data-action="approve-selected"
          ${v.selected.size && !cheio ? '' : html`disabled`}
        >
          Aprovar selecionados (${v.selected.size})
        </button>
      </div>
    </div>
    ${dataTable({ caption: 'Candidatos', columns, rows, rowKey: (c) => c.enrollmentId, highlight: (c) => v.selected.has(c.enrollmentId), empty: 'Nenhum candidato nesta situação.' })}
    ${alert(
      'info',
      dadosVisiveis
        ? `RGA e coeficiente ficam visíveis apenas durante o processo seletivo (LGPD). Aprovações param automaticamente ao atingir o limite de ${project.vagas} vagas.`
        : 'Seleção encerrada: RGA e coeficiente deixaram de ser exibidos (LGPD).',
      { icon: 'fa-shield-halved' },
    )}`;
}

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  let data;
  try {
    data = await getCandidates(ctx.params.id);
  } catch (/** @type {any} */ err) {
    if (![403, 404].includes(err.status)) throw err;
    return html`<h1 class="u-h2">Seleção de candidatos</h1>
      ${alert('danger', err.message)}<a href="#/docente/projetos">Voltar para meus projetos</a>`;
  }
  view = { data, filter: '', sort: 'coeficiente', selected: new Set(), notice: null };
  const t = data.project.titulo;
  return html`${crumb([{ label: t, href: '#/docente/projetos' }, { label: 'Seleção' }])}
    <div class="u-toolbar">
      <h1 class="u-h2" style="margin:0" tabindex="-1">Seleção de candidatos · ${t}</h1>
      <div class="u-field app-inline-field">
        <label for="ordem" class="app-sr-only">Ordenar</label>
        <select class="u-select" id="ordem" data-sort>
          ${SORTS.map(([k, l]) => html`<option value="${k}">${l}</option>`)}
        </select>
      </div>
    </div>
    <div data-region="body">${body(view)}</div>`;
}

/** @type {View | null} */
let view = null;

/** @param {HTMLElement} root @param {import('../../router/router.js').RouteCtx} ctx */
export function mount(root, ctx) {
  if (!view) return;
  const v = view;
  const region = /** @type {HTMLElement | null} */ (root.querySelector('[data-region="body"]'));
  if (!region) return;
  const paint = () => {
    region.innerHTML = body(v).value;
  };
  const reload = async () => {
    v.data = await getCandidates(ctx.params.id);
    for (const id of [...v.selected]) {
      if (v.data.candidates.find((/** @type {any} */ c) => c.enrollmentId === id)?.status !== 'EM_ANALISE')
        v.selected.delete(id);
    }
    paint();
  };
  const byId = (/** @type {string} */ id) =>
    v.data.candidates.find((/** @type {any} */ c) => c.enrollmentId === id);
  const reunioes = html`<a href="#/docente/projetos/${ctx.params.id}/reunioes">Reuniões e frequência</a>`;

  const onClick = async (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest(
        '[data-approve], [data-reject], [data-filter], [data-action]',
      )
    );
    if (!el || !root.contains(el)) return;
    try {
      if (el.dataset.filter !== undefined) {
        v.filter = el.dataset.filter;
        paint();
        /** @type {HTMLElement | null} */ (region.querySelector(`[data-filter="${v.filter}"]`))?.focus();
      } else if (el.dataset.approve) {
        const c = byId(el.dataset.approve);
        await approve(c.enrollmentId);
        v.selected.delete(c.enrollmentId);
        v.notice = alert(
          'success',
          html`Inscrição de <b>${c.nome}</b> aprovada. O discente foi avisado e já aparece na lista de
            presença de ${reunioes}.`,
        );
        toast(`Inscrição de ${c.nome} aprovada.`);
        await reload();
      } else if (el.dataset.reject) {
        const c = byId(el.dataset.reject);
        const res = await openDialog({
          title: `Motivo do indeferimento (${c.nome})`,
          field: {
            label: 'Motivo',
            required: true,
            minLength: MOTIVO_MIN,
            help: 'O discente verá este texto em "Minhas inscrições".',
          },
          confirmLabel: 'Indeferir',
          danger: true,
        });
        if (!res.confirmed) return;
        await reject(c.enrollmentId, res.value);
        v.selected.delete(c.enrollmentId);
        v.notice = null;
        toast(`Inscrição de ${c.nome} indeferida.`, { variant: 'info' });
        await reload();
      } else if (el.dataset.action === 'approve-selected') {
        const ids = sorted(v.data.candidates, v.sort)
          .filter((/** @type {any} */ c) => v.selected.has(c.enrollmentId))
          .map((/** @type {any} */ c) => c.enrollmentId);
        const res = await approveMany(ids);
        const resto = ids.length - res.approved.length;
        v.notice = res.error
          ? alert(
              'warning',
              html`${plural(res.approved.length, 'inscrição aprovada', 'inscrições aprovadas')}.
              ${res.error.code === 'NO_VACANCIES' ? html`<b>${res.error.message}</b>` : res.error.message}
              ${plural(resto, 'candidato continua', 'candidatos continuam')} em análise.`,
            )
          : alert(
              'success',
              html`${plural(res.approved.length, 'inscrição aprovada', 'inscrições aprovadas')}. Os discentes
              foram avisados e já aparecem em ${reunioes}.`,
            );
        v.selected.clear();
        await reload();
      }
    } catch (/** @type {any} */ err) {
      toast(err.message ?? 'Não foi possível concluir a ação.', { variant: 'danger' });
      await reload().catch(() => {});
    }
  };
  const onChange = (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLInputElement} */ (ev.target);
    if (el.matches('[data-sort]')) {
      v.sort = el.value;
      paint();
    } else if (el.dataset.select) {
      if (el.checked) v.selected.add(el.dataset.select);
      else v.selected.delete(el.dataset.select);
      paint();
      /** @type {HTMLElement | null} */ (
        region.querySelector(`[data-select="${el.dataset.select}"]`)
      )?.focus();
    } else if (el.matches('[data-select-all]')) {
      const pend = v.data.candidates.filter(
        (/** @type {any} */ c) => c.status === 'EM_ANALISE' && (!v.filter || c.status === v.filter),
      );
      pend.forEach((/** @type {any} */ c) =>
        el.checked ? v.selected.add(c.enrollmentId) : v.selected.delete(c.enrollmentId),
      );
      paint();
      /** @type {HTMLElement | null} */ (region.querySelector('[data-select-all]'))?.focus();
    }
  };
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  return () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', onChange);
  };
}
