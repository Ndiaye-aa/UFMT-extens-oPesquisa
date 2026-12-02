// @ts-check
import { html } from '../../utils/dom.js';
import { chip, crumb, modalidadeChip } from '../../components/ui.js';
import { listMyEnrollments } from '../../services/enrollment.service.js';
import { STATUS_INSCRICAO } from '../../services/labels.js';

const PARTICIPA = ['APROVADA', 'CONCLUIDA', 'DESLIGADA'];

/** Projetos em que o discente participa ou participou (porta de entrada do painel RF13). */
export async function render() {
  const list = (await listMyEnrollments()).filter((/** @type {any} */ e) => PARTICIPA.includes(e.status));
  return html`${crumb([{ label: 'Meus projetos' }])}
    <h1 class="u-h2" style="margin:0">Meus projetos</h1>
    ${
      list.length
        ? html`<div class="u-grid u-grid--3 app-cards">
            ${list.map((/** @type {any} */ e) => {
              const tid = `mp-${e.projectId}`;
              return html`<article class="u-project" aria-labelledby="${tid}">
                <div class="u-project__top">
                  ${modalidadeChip(e.project.modalidade)}${chip(STATUS_INSCRICAO[e.status], e.status === 'APROVADA' ? 'Participando' : undefined)}
                </div>
                <h2 class="u-project__title" id="${tid}">${e.project.titulo}</h2>
                <div class="u-project__meta">
                  <span
                    ><i class="fa-solid fa-user-tie" aria-hidden="true"></i
                    >${e.project.docente?.nome ?? '—'}</span
                  >
                </div>
                <div class="u-project__foot">
                  <span></span>
                  <a
                    class="u-btn u-btn--secondary u-btn--sm"
                    href="#/discente/meus-projetos/${e.projectId}"
                    aria-describedby="${tid}"
                    >Abrir painel</a
                  >
                </div>
              </article>`;
            })}
          </div>`
        : html`<div class="u-card app-empty-state">
            <i class="fa-solid fa-diagram-project" aria-hidden="true"></i>
            <p><b>Você ainda não participa de nenhum projeto.</b></p>
            <p class="u-muted">Quando uma inscrição for aprovada, o projeto aparece aqui.</p>
            <a class="u-btn u-btn--secondary" href="#/discente/catalogo">Ver catálogo</a>
          </div>`
    }`;
}
