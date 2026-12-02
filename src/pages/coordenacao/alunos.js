// @ts-check
import { html } from '../../utils/dom.js';
import { plural } from '../../utils/text.js';
import { crumb } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { listStudents } from '../../services/coordenacao.service.js';
import { studentsTable } from './shared.js';

/** Alunos em projetos (RF24). @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  const q = ctx.query.get('q') ?? '';
  const ativos = ctx.query.get('ativos') === '1';
  const list = await listStudents({ q, inProject: ativos });
  return html`${crumb([{ label: 'Alunos em projetos' }])}
    <div class="u-toolbar">
      <h1 class="u-h2" style="margin:0">Alunos em projetos</h1>
      <span class="u-muted" data-region="count" aria-live="polite"
        >${plural(list.length, 'aluno', 'alunos')}</span
      >
    </div>
    <form class="u-card app-inline-filters" role="search" data-form="filtro">
      <div class="u-field" style="flex:1">
        <label for="q">Buscar por nome, RGA ou curso</label>
        <div class="u-search">
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i
          ><input class="u-input" id="q" name="q" type="search" value="${q}" autocomplete="off" />
        </div>
      </div>
      <label class="u-check"
        ><input type="checkbox" name="ativos" ${ativos ? html`checked` : ''} /> Só com projeto ativo</label
      >
    </form>
    ${alert('info', 'RGA e participação aparecem apenas para a coordenação (LGPD).', { icon: 'fa-shield-halved' })}
    <section data-region="list" aria-label="Alunos">${studentsTable(list, { detalhado: true })}</section>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const form = /** @type {HTMLFormElement} */ (root.querySelector('[data-form="filtro"]'));
  const listRegion = /** @type {HTMLElement} */ (root.querySelector('[data-region="list"]'));
  const count = /** @type {HTMLElement} */ (root.querySelector('[data-region="count"]'));
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let req = 0;
  const update = async () => {
    const id = ++req;
    const q = /** @type {HTMLInputElement} */ (form.elements.namedItem('q')).value;
    const ativos = /** @type {HTMLInputElement} */ (form.elements.namedItem('ativos')).checked;
    const list = await listStudents({ q, inProject: ativos });
    if (id !== req) return;
    history.replaceState(
      null,
      '',
      `#/coordenacao/alunos?${new URLSearchParams({ ...(q ? { q } : {}), ...(ativos ? { ativos: '1' } : {}) })}`,
    );
    listRegion.innerHTML = studentsTable(list, { detalhado: true }).value;
    count.textContent = plural(list.length, 'aluno', 'alunos');
  };
  form.addEventListener('submit', (ev) => ev.preventDefault());
  form.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(update, 300);
  });
  return () => clearTimeout(timer);
}
