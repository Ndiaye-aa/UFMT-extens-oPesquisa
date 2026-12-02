// @ts-check
import { html } from '../../utils/dom.js';
import { plural } from '../../utils/text.js';
import { stat } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { toast } from '../../components/ufmt-toast.js';
import { getDashboard, approveProposal, listStudents } from '../../services/coordenacao.service.js';
import { studentsTable, proposalMeta } from './shared.js';

const ICON = /** @type {Record<string, string>} */ ({
  PROPOSTA: 'fa-file-signature',
  CERTIFICADO: 'fa-award',
});

/** @param {any} d */
function body(d) {
  const s = d.stats;
  return html`<div class="u-grid u-grid--4 app-stats">
      ${stat('Projetos ativos', s.projetosAtivos)} ${stat('Alunos em projetos', s.alunosEmProjetos)}
      ${stat('Propostas aguardando', s.propostasAguardando)}
      <div class="u-stat">
        <div class="u-stat__label">Relatórios atrasados</div>
        <div class="u-stat__value ${s.relatoriosAtrasados ? 'app-danger-text' : ''}">
          ${s.relatoriosAtrasados}
        </div>
      </div>
    </div>
    ${d.novidades.map((/** @type {any} */ n) => alert(n.tipo === 'CERTIFICADO' ? 'success' : 'info', html`${n.texto} <a href="${n.link}">Ver</a>`, { icon: ICON[n.tipo] }))}
    ${
      d.acumulos.length
        ? alert(
            'danger',
            html`<b>Acúmulo indevido de bolsa detectado:</b>
              ${plural(d.acumulos.length, 'discente recebe', 'discentes recebem')} bolsa em mais de um
              projeto. <a href="#/coordenacao/bolsas">Revisar e encerrar bolsa excedente</a>`,
            { icon: 'fa-triangle-exclamation' },
          )
        : ''
    }
    <div class="u-grid u-grid--2" style="align-items:start">
      <section class="u-card" aria-labelledby="prop-t">
        <div class="u-toolbar" style="margin-bottom:10px">
          <h2 class="u-h3" id="prop-t" style="margin:0">Propostas para aprovação</h2>
          <a href="#/coordenacao/propostas" style="font-size:12px">Ver todas</a>
        </div>
        ${
          d.propostas.length
            ? html`<ul class="u-mlist app-proposals">
                ${d.propostas.map(
                  (/** @type {any} */ p) =>
                    html`<li class="u-mitem">
                      <div class="u-mitem__row">
                        <div>
                          <b>${p.titulo}</b>
                          <div class="u-help">${proposalMeta(p)}</div>
                        </div>
                        <div class="u-btn-row">
                          <button
                            type="button"
                            class="u-btn u-btn--primary u-btn--sm"
                            data-approve="${p.id}"
                            aria-label="Aprovar ${p.titulo}"
                          >
                            Aprovar
                          </button>
                          <a
                            class="u-btn u-btn--ghost u-btn--sm"
                            href="#/coordenacao/propostas?id=${p.id}"
                            aria-label="Analisar ${p.titulo}"
                            >Analisar</a
                          >
                        </div>
                      </div>
                    </li>`,
                )}
              </ul>`
            : html`<p class="u-muted" style="margin:0">Nenhuma proposta aguardando.</p>`
        }
      </section>
      <section class="u-card" aria-labelledby="alunos-t">
        <div class="u-toolbar" style="margin-bottom:10px">
          <h2 class="u-h3" id="alunos-t" style="margin:0">Alunos e horas de extensão</h2>
          <div class="u-search app-search-sm" role="search">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <label for="busca-aluno" class="app-sr-only">Buscar aluno por nome ou RGA</label>
            <input
              class="u-input"
              id="busca-aluno"
              type="search"
              placeholder="Nome ou RGA"
              autocomplete="off"
            />
          </div>
        </div>
        <div data-region="alunos">${studentsTable(d.alunos)}</div>
        <a href="#/coordenacao/alunos" style="font-size:12px;display:inline-block;margin-top:8px"
          >Ver todos os alunos</a
        >
      </section>
    </div>`;
}

/** @type {any} */
let initial = null;

export async function render() {
  initial = await getDashboard();
  return html`<h1 class="u-h2" style="margin:0" tabindex="-1">Painel da coordenação · ${initial.periodo}</h1>
    <div class="u-main" data-region="body">${body(initial)}</div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const region = /** @type {HTMLElement} */ (root.querySelector('[data-region="body"]'));
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let req = 0;
  region.addEventListener('click', async (ev) => {
    const el = /** @type {HTMLButtonElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-approve]')
    );
    if (!el) return;
    el.disabled = true;
    try {
      const p = await approveProposal(/** @type {string} */ (el.dataset.approve));
      toast(`Proposta aprovada: ${p.titulo}. As inscrições estão abertas no catálogo.`);
      region.innerHTML = body(await getDashboard()).value;
      /** @type {HTMLElement} */ (root.querySelector('h1')).focus();
    } catch (/** @type {any} */ err) {
      el.disabled = false;
      toast(err.message, { variant: 'danger' });
    }
  });
  region.addEventListener('input', (ev) => {
    const input = /** @type {HTMLInputElement} */ (ev.target);
    if (input.id !== 'busca-aluno') return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const id = ++req;
      const list = await listStudents({ q: input.value });
      if (id !== req) return;
      /** @type {HTMLElement} */ (region.querySelector('[data-region="alunos"]')).innerHTML = studentsTable(
        list.slice(0, 6),
      ).value;
    }, 300);
  });
  return () => clearTimeout(timer);
}
