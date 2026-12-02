// @ts-check
import { html } from '../../utils/dom.js';
import { crumb, situacaoChip } from '../../components/ui.js';
import { listMyProjects } from '../../services/docente.service.js';

const GERIDO = ['INSCRICOES_ABERTAS', 'EM_ANDAMENTO', 'ENCERRADO'];

/**
 * Entrada do menu sem projeto (ex.: "Seleção de candidatos"): com um só projeto em andamento,
 * vai direto para ele; com vários, deixa escolher.
 * @param {any} ctx
 */
export async function render(ctx) {
  const { route } = ctx;
  const projects = (await listMyProjects()).filter((/** @type {any} */ p) => GERIDO.includes(p.situacao));
  const ativos = projects.filter((/** @type {any} */ p) => p.situacao !== 'ENCERRADO');
  if (ativos.length === 1) {
    location.replace(`#/docente/projetos/${ativos[0].id}/${route.sub}`);
    return '';
  }
  return html`${crumb([{ label: route.title }])}
    <h1 class="u-h2" style="margin:0">${route.title}</h1>
    ${
      projects.length
        ? html`<p class="u-muted" style="margin:0">Escolha o projeto.</p>
            <ul class="u-mlist app-choose">
              ${projects.map(
                (/** @type {any} */ p) =>
                  html`<li class="u-mitem">
                    <div class="u-mitem__row">
                      <a class="u-mitem__title" href="#/docente/projetos/${p.id}/${route.sub}">${p.titulo}</a>
                      ${situacaoChip(p.situacao)}
                    </div>
                    ${p.stats.emAnalise ? html`<span class="u-help">${p.stats.emAnalise} em análise</span>` : ''}
                  </li>`,
              )}
            </ul>`
        : html`<div class="u-card app-empty-state">
            <p><b>Nenhum projeto em andamento.</b></p>
            <p class="u-muted">Projetos aparecem aqui depois que a coordenação aprova a proposta.</p>
            <a class="u-btn u-btn--secondary" href="#/docente/projetos">Ver meus projetos</a>
          </div>`
    }`;
}
