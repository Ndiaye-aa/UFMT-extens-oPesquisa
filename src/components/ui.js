// @ts-check
/** Peças visuais do Design System como funções de template (sem estado). */
import { html } from '../utils/dom.js';
import { MODALIDADE, SITUACAO_PROJETO, cargaLabel } from '../services/labels.js';
import { vagasLabel } from '../services/projects.service.js';
import { getSession, homeFor } from '../state/session.js';

/**
 * Chip de status: sempre ícone + palavra, nunca só cor.
 * @param {{ label: string, variant: string, icon?: string }} info
 * @param {string} [text] texto no lugar do rótulo padrão
 */
export const chip = (info, text) =>
  html`<span class="u-chip u-chip--${info.variant === 'indigo' ? 'purple app-chip--indigo' : info.variant}"
    >${info.icon ? html`<i class="fa-solid ${info.icon}" aria-hidden="true"></i>` : ''}${text ?? info.label}</span
  >`;

/** @param {string} modalidade */
export const modalidadeChip = (modalidade) =>
  chip(MODALIDADE[modalidade] ?? { label: modalidade, variant: 'neutral' });

/** @param {string} situacao @param {string} [text] */
export const situacaoChip = (situacao, text) =>
  chip(SITUACAO_PROJETO[situacao] ?? { label: situacao, variant: 'neutral' }, text);

/**
 * Trilha de navegação. Começa sempre no Início do perfil logado; o último item é a página atual.
 * @param {{ label: string, href?: string }[]} items trilha a partir do Início (sem ele)
 */
export const crumb = (items) => {
  const session = getSession();
  const all = session ? [{ label: 'Início', href: `#${homeFor(session.user.role)}` }, ...items] : items;
  return html`<nav class="u-crumb" aria-label="Você está em">
    ${all.map((it, i) => [
      i ? html`<i class="fa-solid fa-chevron-right" style="font-size:9px" aria-hidden="true"></i>` : '',
      it.href && i < all.length - 1
        ? html`<a href="${it.href}">${it.label}</a>`
        : html`<span aria-current="page">${it.label}</span>`,
    ])}
  </nav>`;
};

/**
 * Paginação acessível. Os botões levam data-page.
 * @param {{ page: number, pages: number }} p
 */
export const pager = ({ page, pages }) =>
  pages <= 1
    ? ''
    : html`<nav class="app-pager" aria-label="Paginação">
        <button
          type="button"
          class="u-btn u-btn--ghost u-btn--sm"
          data-page="${page - 1}"
          ${page <= 1 ? html`disabled` : ''}
        >
          <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>Anterior
        </button>
        <span class="u-muted" aria-current="page">Página ${page} de ${pages}</span>
        <button
          type="button"
          class="u-btn u-btn--ghost u-btn--sm"
          data-page="${page + 1}"
          ${page >= pages ? html`disabled` : ''}
        >
          Próxima<i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
        </button>
      </nav>`;

/**
 * Cartão de projeto do catálogo (CartaoProjeto do DS).
 * @param {any} p projeto da API (com docente e vagasRestantes)
 * @param {{ href: string }} opts
 */
export const projectCard = (p, { href }) => {
  const titleId = `proj-${p.id}`;
  return html`<article class="u-project" aria-labelledby="${titleId}">
    <div class="u-project__top">${modalidadeChip(p.modalidade)}${situacaoChip(p.situacao)}</div>
    <h3 class="u-project__title" id="${titleId}">${p.titulo}</h3>
    <div class="u-project__meta">
      <span
        ><i class="fa-solid fa-user-tie" aria-hidden="true"></i
        ><span class="app-sr-only">Docente: </span>${p.docente?.nome ?? '—'}</span
      >
      <span class="u-hide-m"
        ><i class="fa-solid fa-building-columns" aria-hidden="true"></i
        ><span class="app-sr-only">Unidade: </span>${p.unidade}</span
      >
      <span class="u-hide-m"
        ><i class="fa-solid fa-calendar" aria-hidden="true"></i
        ><span class="app-sr-only">Período: </span>${p.periodo}</span
      >
      <span
        ><i class="fa-solid fa-clock" aria-hidden="true"></i
        ><span class="app-sr-only">Carga horária: </span>${cargaLabel(p)}</span
      >
    </div>
    <div class="u-project__foot">
      <span class="u-muted" style="font-size:12px">${vagasLabel(p)}</span>
      <a class="u-btn u-btn--secondary u-btn--sm" href="${href}" aria-describedby="${titleId}"
        >Ver detalhes</a
      >
    </div>
  </article>`;
};

/**
 * Indicador (u-stat).
 * @param {string} label @param {unknown} value
 */
export const stat = (label, value) =>
  html`<div class="u-stat">
    <div class="u-stat__label">${label}</div>
    <div class="u-stat__value">${value}</div>
  </div>`;
