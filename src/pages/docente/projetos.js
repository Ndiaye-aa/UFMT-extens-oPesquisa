// @ts-check
import { html } from '../../utils/dom.js';
import { plural } from '../../utils/text.js';
import { modalidadeChip, situacaoChip } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { listMyProjects } from '../../services/docente.service.js';
import { cargaLabel } from '../../services/labels.js';
import { vagasLabel } from '../../services/projects.service.js';

const GERIDO = ['INSCRICOES_ABERTAS', 'EM_ANDAMENTO', 'ENCERRADO'];

/** @param {any} p */
const card = (p) => {
  const titleId = `dp-${p.id}`;
  const gerido = GERIDO.includes(p.situacao);
  return html`<article class="u-project" aria-labelledby="${titleId}">
    <div class="u-project__top">${modalidadeChip(p.modalidade)}${situacaoChip(p.situacao)}</div>
    <h2 class="u-project__title" id="${titleId}">${p.titulo}</h2>
    <div class="u-project__meta">
      <span><i class="fa-solid fa-calendar" aria-hidden="true"></i>${p.periodo}</span>
      <span><i class="fa-solid fa-clock" aria-hidden="true"></i>${cargaLabel(p)}</span>
      ${gerido ? html`<span><i class="fa-solid fa-users" aria-hidden="true"></i>${plural(p.stats.inscritos, 'inscrito', 'inscritos')}</span>` : ''}
    </div>
    ${
      gerido
        ? html`<div class="u-project__foot">
              <span class="u-muted" style="font-size:12px"
                >${vagasLabel(p)}${p.stats.emAnalise ? html` · <b>${p.stats.emAnalise} em análise</b>` : ''}</span
              >
            </div>
            <div class="u-btn-row">
              <a
                class="u-btn u-btn--primary u-btn--sm"
                href="#/docente/projetos/${p.id}/selecao"
                aria-describedby="${titleId}"
                >Seleção</a
              >
              <a
                class="u-btn u-btn--secondary u-btn--sm"
                href="#/docente/projetos/${p.id}/reunioes"
                aria-describedby="${titleId}"
                >Reuniões</a
              >
              <a
                class="u-btn u-btn--ghost u-btn--sm"
                href="#/docente/projetos/${p.id}/relatorios"
                aria-describedby="${titleId}"
                >Relatórios</a
              >
            </div>`
        : html`<div class="u-project__foot">
            <span class="u-muted" style="font-size:12px">
              ${p.situacao === 'EM_APROVACAO' ? 'Aguardando aprovação da coordenação.' : 'Sem inscrições.'}
            </span>
          </div>`
    }
  </article>`;
};

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  const projects = await listMyProjects();
  const enviada = projects.find((/** @type {any} */ p) => p.id === ctx.query.get('enviada'));
  return html`<div class="u-toolbar">
      <h1 class="u-h2" style="margin:0">Meus projetos</h1>
      <a class="u-btn u-btn--primary" href="#/docente/propostas/nova"
        ><i class="fa-solid fa-file-circle-plus" aria-hidden="true"></i>Nova proposta</a
      >
    </div>
    ${
      enviada
        ? alert(
            'success',
            html`<b>Proposta enviada.</b> ${enviada.titulo} foi para a coordenação e aparece aqui como “Em
              aprovação” até a decisão.`,
          )
        : ''
    }
    ${
      projects.length
        ? html`<div class="u-grid u-grid--3 app-cards">${projects.map(card)}</div>`
        : html`<div class="u-card app-empty-state">
            <i class="fa-solid fa-folder-open" aria-hidden="true"></i>
            <p><b>Você ainda não tem projetos.</b></p>
            <a class="u-btn u-btn--secondary" href="#/docente/propostas/nova">Criar uma proposta</a>
          </div>`
    }`;
}
