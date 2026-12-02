// @ts-check
import { html } from '../../utils/dom.js';
import { plural } from '../../utils/text.js';
import { crumb, pager, projectCard } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { listProjects, fromQuery, toQuery } from '../../services/projects.service.js';
import { MODALIDADE, SITUACAO_PROJETO, SITUACOES_CATALOGO } from '../../services/labels.js';

const DEBOUNCE_MS = 300;
const PATH = '/discente/catalogo';

/** @typedef {import('../../services/projects.service.js').CatalogFilters} Filters */

/** @param {any} data @param {Filters} f */
const chipsFor = (data, f) => {
  /** @type {{ key: string, label: string }[]} */
  const out = [];
  if (f.q) out.push({ key: 'q', label: f.q });
  if (f.modalidade) out.push({ key: 'modalidade', label: MODALIDADE[f.modalidade]?.label ?? f.modalidade });
  if (f.situacao) out.push({ key: 'situacao', label: SITUACAO_PROJETO[f.situacao]?.label ?? f.situacao });
  if (f.docente)
    out.push({
      key: 'docente',
      label: data.facets.docentes.find((/** @type {any} */ d) => d.id === f.docente)?.nome ?? f.docente,
    });
  if (f.unidade) out.push({ key: 'unidade', label: f.unidade });
  return out;
};

/** Contador de filtros do botão no celular (a busca fica fora do painel). @param {Filters} f */
const sheetCount = (f) =>
  ['modalidade', 'situacao', 'docente', 'unidade'].filter((k) => f[/** @type {keyof Filters} */ (k)]).length;

/** @param {any} data @param {Filters} f */
function results(data, f) {
  const chips = chipsFor(data, f);
  return html`<div class="app-chips" data-region="chips">
      ${chips.map(
        (c) =>
          html`<button
            type="button"
            class="u-chip u-chip--primary app-chip-btn"
            data-remove="${c.key}"
            aria-label="Remover filtro: ${c.label}"
          >
            ${c.label} <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>`,
      )}
      ${chips.length ? html`<button type="button" class="app-link-btn" data-action="clear">Limpar filtros</button>` : ''}
    </div>
    ${
      data.items.length
        ? html`<div class="u-grid u-grid--3 app-cards">
              ${data.items.map((p) => projectCard(p, { href: `#/discente/projetos/${p.id}` }))}
            </div>
            ${pager(data)}`
        : html`<div class="u-card app-empty-state">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <p><b>Nenhum projeto encontrado.</b></p>
            <p class="u-muted">Tente outra palavra ou remova algum filtro.</p>
            ${chips.length ? html`<button type="button" class="u-btn u-btn--secondary" data-action="clear">Limpar filtros</button>` : ''}
          </div>`
    }`;
}

/** @param {string} name @param {string} label @param {{ value: string, label: string }[]} options @param {string | undefined} current @param {string} all */
const select = (name, label, options, current, all) =>
  html`<div class="u-field">
    <label for="f-${name}">${label}</label>
    <select class="u-select" id="f-${name}" name="${name}">
      <option value="">${all}</option>
      ${options.map((o) => html`<option value="${o.value}" ${o.value === current ? html`selected` : ''}>${o.label}</option>`)}
    </select>
  </div>`;

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  const f = fromQuery(ctx.query);
  const data = await listProjects(f);
  const { docentes, unidades } = data.facets;
  return html`${crumb([{ label: 'Catálogo de projetos' }])}
    <div class="u-toolbar">
      <h1 class="u-h2" style="margin:0">Catálogo de projetos</h1>
      <span class="u-muted" style="font-size:13px" data-region="count" aria-live="polite"
        >${plural(data.total, 'projeto encontrado', 'projetos encontrados')}</span
      >
    </div>
    <form class="u-card app-filters" role="search" aria-label="Buscar e filtrar projetos" novalidate>
      <div class="app-filters__grid">
        <div class="u-field app-filters__q">
          <label for="f-q">Buscar</label>
          <div class="u-search">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input
              class="u-input"
              id="f-q"
              name="q"
              type="search"
              placeholder="Palavra-chave, título ou tema"
              value="${f.q ?? ''}"
              autocomplete="off"
            />
          </div>
        </div>
        <button
          type="button"
          class="u-btn u-btn--secondary app-show-m app-filters__open"
          data-action="open-filters"
          aria-haspopup="dialog"
        >
          <i class="fa-solid fa-sliders" aria-hidden="true"></i>Filtros<span
            class="u-chip u-chip--purple app-badge"
            data-region="badge"
            ${sheetCount(f) ? '' : html`hidden`}
            >${sheetCount(f)}</span
          >
        </button>
        <dialog class="app-filter-sheet" aria-labelledby="filtros-titulo">
          <div class="u-mitem__row app-show-m">
            <h2 class="u-h2" id="filtros-titulo" style="margin:0">Filtros</h2>
            <button type="button" class="app-link-btn" data-action="clear">Limpar</button>
          </div>
          ${select(
            'modalidade',
            'Modalidade',
            Object.entries(MODALIDADE).map(([value, m]) => ({ value, label: m.label })),
            f.modalidade,
            'Todas',
          )}
          ${select(
            'situacao',
            'Situação',
            SITUACOES_CATALOGO.map((value) => ({ value, label: SITUACAO_PROJETO[value].label })),
            f.situacao,
            'Todas',
          )}
          ${select(
            'docente',
            'Docente',
            docentes.map((/** @type {any} */ d) => ({ value: d.id, label: d.nome })),
            f.docente,
            'Todos',
          )}
          ${select(
            'unidade',
            'Unidade / bloco',
            unidades.map((/** @type {string} */ u) => ({ value: u, label: u })),
            f.unidade,
            'Todas',
          )}
          <button type="submit" class="u-btn u-btn--primary app-filters__submit">
            <span class="u-hide-m">Filtrar</span
            ><span class="app-show-m" data-region="see"
              >Ver ${plural(data.total, 'projeto', 'projetos')}</span
            >
          </button>
        </dialog>
      </div>
    </form>
    <section data-region="results" aria-label="Resultados">${results(data, f)}</section>`;
}

/** @param {HTMLElement} root @param {import('../../router/router.js').RouteCtx} ctx */
export function mount(root, ctx) {
  const form = /** @type {HTMLFormElement} */ (root.querySelector('form.app-filters'));
  const sheet = /** @type {HTMLDialogElement} */ (form.querySelector('dialog'));
  const regions = {
    results: /** @type {HTMLElement} */ (root.querySelector('[data-region="results"]')),
    count: /** @type {HTMLElement} */ (root.querySelector('[data-region="count"]')),
    badge: /** @type {HTMLElement} */ (root.querySelector('[data-region="badge"]')),
    see: /** @type {HTMLElement} */ (root.querySelector('[data-region="see"]')),
  };
  /** @type {Filters} */
  let filters = fromQuery(ctx.query);
  let requestId = 0;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;

  const readForm = () => {
    const v = /** @type {Record<string, string>} */ (Object.fromEntries(new FormData(form)));
    /** @type {Filters} */
    const f = {};
    for (const k of /** @type {const} */ (['q', 'modalidade', 'situacao', 'docente', 'unidade']))
      if (v[k]?.trim()) f[k] = v[k].trim();
    return f;
  };
  /** @param {Filters} f */
  const writeForm = (f) => {
    for (const k of /** @type {const} */ (['q', 'modalidade', 'situacao', 'docente', 'unidade'])) {
      const el = /** @type {HTMLInputElement} */ (form.elements.namedItem(k));
      el.value = f[k] ?? '';
    }
  };

  /** Busca de novo, atualiza só a área de resultados e a URL (sem recarregar a tela). @param {Filters} next @param {{ focusResults?: boolean }} [opts] */
  async function update(next, { focusResults = false } = {}) {
    filters = next;
    const id = ++requestId;
    const qs = toQuery(filters);
    history.replaceState(null, '', `#${PATH}${qs ? `?${qs}` : ''}`);
    regions.results.setAttribute('aria-busy', 'true');
    try {
      const data = await listProjects(filters);
      if (id !== requestId) return; // chegou uma busca mais nova
      if (data.page !== (filters.page ?? 1)) filters = { ...filters, page: data.page };
      regions.results.innerHTML = results(data, filters).value;
      regions.count.textContent = plural(data.total, 'projeto encontrado', 'projetos encontrados');
      regions.see.textContent = `Ver ${plural(data.total, 'projeto', 'projetos')}`;
      const n = sheetCount(filters);
      regions.badge.textContent = String(n);
      regions.badge.hidden = n === 0;
      if (focusResults)
        /** @type {HTMLElement | null} */ (
          regions.results.querySelector('.u-project a, .app-empty-state button')
        )?.focus();
    } catch (/** @type {any} */ err) {
      if (id !== requestId) return;
      regions.results.innerHTML = alert(
        'danger',
        html`Não foi possível buscar os projetos. ${err.message ?? ''}
          <button type="button" class="app-link-btn" data-action="retry">Tentar de novo</button>`,
      ).value;
    } finally {
      if (id === requestId) regions.results.removeAttribute('aria-busy');
    }
  }

  const onInput = (/** @type {Event} */ ev) => {
    const target = /** @type {HTMLElement} */ (ev.target);
    if (target.matches('#f-q')) {
      clearTimeout(timer);
      timer = setTimeout(() => update({ ...readForm(), page: 1 }), DEBOUNCE_MS);
    }
  };
  const onChange = (/** @type {Event} */ ev) => {
    if (/** @type {HTMLElement} */ (ev.target).matches('select')) update({ ...readForm(), page: 1 });
  };
  const onSubmit = (/** @type {Event} */ ev) => {
    ev.preventDefault();
    clearTimeout(timer);
    if (sheet.open) sheet.close();
    update({ ...readForm(), page: 1 }, { focusResults: true });
  };
  const onClick = (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-action], [data-remove], [data-page]')
    );
    if (!el || !root.contains(el)) return;
    if (el.dataset.action === 'open-filters') {
      sheet.showModal();
      /** @type {HTMLElement} */ (sheet.querySelector('select')).focus();
    } else if (el.dataset.action === 'clear') {
      writeForm({});
      update({});
      if (sheet.open) sheet.close();
      /** @type {HTMLElement} */ (form.elements.namedItem('q')).focus();
    } else if (el.dataset.action === 'retry') {
      update(filters);
    } else if (el.dataset.remove) {
      const next = { ...filters, page: 1 };
      delete next[/** @type {keyof Filters} */ (el.dataset.remove)];
      writeForm(next);
      update(next);
      /** @type {HTMLElement} */ (form.elements.namedItem('q')).focus();
    } else if (el.dataset.page) {
      update({ ...filters, page: Number(el.dataset.page) });
      root.querySelector('h1')?.scrollIntoView({ block: 'start' });
      /** @type {HTMLElement} */ (root.querySelector('h1')).focus();
    }
  };
  // Clique no fundo escurecido fecha o painel do celular.
  const onSheetClick = (/** @type {MouseEvent} */ ev) => {
    if (ev.target === sheet) sheet.close();
  };

  form.addEventListener('input', onInput);
  form.addEventListener('change', onChange);
  form.addEventListener('submit', onSubmit);
  root.addEventListener('click', onClick);
  sheet.addEventListener('click', onSheetClick);
  root.querySelector('h1')?.setAttribute('tabindex', '-1');
  return () => {
    clearTimeout(timer);
    requestId++;
    form.removeEventListener('input', onInput);
    form.removeEventListener('change', onChange);
    form.removeEventListener('submit', onSubmit);
    root.removeEventListener('click', onClick);
    sheet.removeEventListener('click', onSheetClick);
  };
}
