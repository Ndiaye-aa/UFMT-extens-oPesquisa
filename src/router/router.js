// @ts-check
import { routes } from './routes.js';
import { checkAccess } from './guards.js';
import { matchPath } from '../api/mock/router.js';
import { getSession, homeFor } from '../state/session.js';
import { html } from '../utils/dom.js';
import { navCounts } from '../services/nav.service.js';
import { on } from '../state/store.js';

/**
 * @typedef {{ params: Record<string, string>, query: URLSearchParams, path: string }} RouteCtx
 * @typedef {{
 *   render: (ctx: RouteCtx) => Promise<import('../utils/dom.js').SafeHtml | string> | import('../utils/dom.js').SafeHtml | string,
 *   mount?: (root: HTMLElement, ctx: RouteCtx) => (void | (() => void)),
 * }} Page
 */

/** @param {string} hash */
export function parseHash(hash) {
  const [path, qs = ''] = (hash.replace(/^#/, '') || '/').split('?');
  return { path, query: new URLSearchParams(qs) };
}

/** @param {string} path */
export function resolve(path) {
  for (const route of routes) {
    const params = matchPath(route.path, path);
    if (params) return { route, params };
  }
  return null;
}

/** @param {string} to */
export const navigate = (to) => {
  location.hash = `#${to}`;
};

/** @type {(() => void) | void} */
let unmount;
let renderId = 0;

/** Moldura de cada layout: cabeçalho, título do módulo, menus. @param {import('./routes.js').RouteDef} route @param {string} path */
function shell(route, path) {
  const session = getSession();
  const title = 'Projetos de Extensão e Pesquisa';
  const a11y = html`<button
    type="button"
    class="u-a11y"
    style="top:140px"
    data-action="vlibras"
    aria-label="Acessibilidade em Libras"
  >
    <i class="fa-solid fa-hands-asl-interpreting" aria-hidden="true"></i>
  </button>`;
  if (route.layout === 'module' && session) {
    // Telas internas (ex.: detalhe) acendem o item de menu da tela-mãe.
    const active = route.navParent ?? path;
    return html`<ufmt-header active="${active}"></ufmt-header>
      <p class="u-page-title" aria-hidden="true">${title}</p>
      ${a11y}
      <div class="u-layout">
        <ufmt-side-nav class="u-side-host" profile="${session.user.role}" active="${active}"></ufmt-side-nav>
        <main id="page" class="u-main" tabindex="-1"></main>
      </div>
      <ufmt-bottom-nav
        class="app-bottom"
        profile="${session.user.role}"
        active="${active}"
      ></ufmt-bottom-nav>`;
  }
  return html`<ufmt-header active="${path}"></ufmt-header>
    <p class="u-page-title" aria-hidden="true">${title}</p>
    ${a11y}
    <main id="page" class="u-container app-page" tabindex="-1"></main>`;
}

/** @param {HTMLElement} app */
export async function handleRoute(app) {
  const id = ++renderId;
  const { path, query } = parseHash(location.hash);
  const session = getSession();

  if (path === '/' || path === '') return navigate(session ? homeFor(session.user.role) : '/login');
  const found = resolve(path);
  if (!found) return navigate('/404');
  const { route, params } = found;

  const access = checkAccess(route, session, path);
  if ('redirect' in access) return navigate(access.redirect);
  // Logado não precisa ver login/cadastro.
  if (session && ['/login', '/cadastro'].includes(route.path)) return navigate(homeFor(session.user.role));

  if (typeof unmount === 'function') unmount();
  unmount = undefined;
  document.title = `${route.title} · Extensão e Pesquisa · UFMT`;
  app.innerHTML = shell(route, path).value;
  if (session) refreshCounts(app);
  const main = /** @type {HTMLElement} */ (app.querySelector('#page'));
  main.setAttribute('aria-busy', 'true');
  main.innerHTML = html`<p class="u-muted app-loading">
    <i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Carregando…
  </p>`.value;

  /** @type {RouteCtx} */
  const ctx = { params, query, path };
  try {
    /** @type {Page} */
    const page = await route.load();
    const markup = await page.render({ ...ctx, route });
    if (id !== renderId) return; // o usuário já navegou para outra rota
    main.innerHTML = String(markup);
    unmount = page.mount?.(main, ctx);
  } catch (err) {
    if (id !== renderId) return;
    console.error(err);
    main.innerHTML = html`<div class="u-alert u-alert--danger" role="alert">
      <i class="fa-solid fa-circle-xmark" aria-hidden="true"></i>
      <div>
        <b>Não foi possível carregar esta tela.</b> ${/** @type {Error} */ (err).message ?? ''}
        <a href="${location.hash}" data-action="retry">Tentar de novo</a>
      </div>
    </div>`.value;
    main.querySelector('[data-action="retry"]')?.addEventListener('click', (ev) => {
      ev.preventDefault();
      handleRoute(app);
    });
  } finally {
    if (id === renderId) {
      main.removeAttribute('aria-busy');
      // Leva o foco ao conteúdo novo para leitores de tela.
      (main.querySelector('h1') ?? main).focus?.({ preventScroll: true });
    }
  }
}

/**
 * Contadores do menu e do sino chegam depois, sem atrasar a tela.
 * @param {HTMLElement} app
 */
export function refreshCounts(app) {
  const session = getSession();
  if (!session) return;
  const id = renderId;
  navCounts(session.user.role).then(({ menu, avisos }) => {
    if (id !== renderId) return;
    app
      .querySelectorAll('ufmt-side-nav, ufmt-bottom-nav')
      .forEach((el) => el.setAttribute('counts', JSON.stringify(menu)));
    app.querySelector('ufmt-header')?.setAttribute('notifications', String(avisos));
  });
}

/** @param {HTMLElement} app */
export function startRouter(app) {
  window.addEventListener('hashchange', () => handleRoute(app));
  // Avisos lidos ou novos (inclusive de outra aba) atualizam o sino e o menu.
  on('data:notifications', () => refreshCounts(app));
  window.addEventListener('storage', (ev) => {
    if (ev.key === 'ufmt:v2:notifications') refreshCounts(app);
  });
  return handleRoute(app);
}
