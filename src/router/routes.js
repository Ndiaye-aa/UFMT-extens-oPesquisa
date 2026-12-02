// @ts-check
/**
 * Tabela única de rotas: o roteador, os guards e os menus leem daqui (RNF02).
 * @typedef {import('../state/session.js').Role} Role
 * @typedef {{
 *   path: string,
 *   title: string,
 *   roles: Role[] | null,
 *   layout: 'bare' | 'module',
 *   load: () => Promise<any>,
 *   nav?: { label: string, short?: string, icon: string, order: number, mobile?: boolean },
 *   reqs?: string,
 *   navParent?: string,
 *   sub?: string,
 * }} RouteDef
 */

const D = /** @type {Role[]} */ (['DISCENTE']);
const P = /** @type {Role[]} */ (['DOCENTE']);
const C = /** @type {Role[]} */ (['COORDENACAO']);

/** @type {RouteDef[]} */
export const routes = [
  // Públicas
  {
    path: '/login',
    title: 'Entrar',
    roles: null,
    layout: 'bare',
    load: () => import('../pages/auth/login.js'),
    reqs: 'RF02, RNF04, RNF05',
  },
  {
    path: '/cadastro',
    title: 'Primeiro acesso',
    roles: null,
    layout: 'bare',
    load: () => import('../pages/auth/cadastro.js'),
    reqs: 'RF01',
  },
  {
    path: '/recuperar-senha',
    title: 'Recuperar senha',
    roles: null,
    layout: 'bare',
    load: () => import('../pages/auth/recuperar-senha.js'),
    reqs: 'RF03',
  },
  {
    path: '/validar',
    title: 'Validar certificado',
    roles: null,
    layout: 'bare',
    load: () => import('../pages/publico/validar.js'),
    reqs: 'RNF07',
  },
  {
    path: '/validar/:codigo',
    title: 'Validar certificado',
    roles: null,
    layout: 'bare',
    load: () => import('../pages/publico/validar.js'),
    reqs: 'RNF07',
  },

  // Discente
  {
    path: '/discente/inicio',
    title: 'Início',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/inicio.js'),
    // Fora do menu inferior: o celular mantém os 5 destinos do DS e chega ao Início pela marca do cabeçalho.
    nav: { label: 'Início', icon: 'fa-house', order: 0 },
  },
  {
    path: '/discente/catalogo',
    title: 'Catálogo de projetos',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/catalogo.js'),
    reqs: 'RF06–RF08',
    nav: {
      label: 'Catálogo de projetos',
      short: 'Catálogo',
      icon: 'fa-magnifying-glass',
      order: 1,
      mobile: true,
    },
  },
  {
    path: '/discente/projetos/:id',
    title: 'Detalhe do projeto',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/detalhe.js'),
    reqs: 'RF09, RF10, RF12',
    navParent: '/discente/catalogo',
  },
  {
    path: '/discente/inscricoes',
    title: 'Minhas inscrições',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/inscricoes.js'),
    reqs: 'RF11',
    nav: {
      label: 'Minhas inscrições',
      short: 'Inscrições',
      icon: 'fa-clipboard-list',
      order: 2,
      mobile: true,
    },
  },
  {
    path: '/discente/meus-projetos',
    title: 'Meus projetos',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/meus-projetos.js'),
    reqs: 'RF13',
    nav: { label: 'Meus projetos', short: 'Projetos', icon: 'fa-diagram-project', order: 3, mobile: true },
  },
  {
    path: '/discente/meus-projetos/:id',
    title: 'Painel do projeto',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/projeto.js'),
    reqs: 'RF13, RF15',
    navParent: '/discente/meus-projetos',
  },
  {
    path: '/discente/certificados',
    title: 'Certificados',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/certificados.js'),
    reqs: 'RF14, RNF07',
    nav: { label: 'Certificados', icon: 'fa-award', order: 4, mobile: true },
  },
  {
    path: '/discente/avisos',
    title: 'Avisos e prazos',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/avisos.js'),
    reqs: 'RF15',
    nav: { label: 'Avisos e prazos', short: 'Avisos', icon: 'fa-bell', order: 5 },
  },
  {
    path: '/discente/perfil',
    title: 'Meu perfil',
    roles: D,
    layout: 'module',
    load: () => import('../pages/discente/perfil.js'),
    reqs: 'RF04, RF05, RNF10',
    nav: { label: 'Meu perfil', short: 'Perfil', icon: 'fa-user', order: 6, mobile: true },
  },

  // Docente
  {
    path: '/docente/projetos',
    title: 'Meus projetos',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/projetos.js'),
    nav: { label: 'Meus projetos', short: 'Projetos', icon: 'fa-folder-open', order: 1, mobile: true },
  },
  {
    path: '/docente/propostas/nova',
    title: 'Nova proposta',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/proposta.js'),
    reqs: 'RF16',
    nav: { label: 'Nova proposta', short: 'Proposta', icon: 'fa-file-circle-plus', order: 2 },
  },
  // Entradas do menu sem projeto: escolhem o projeto (ou vão direto, se só houver um).
  {
    path: '/docente/selecao',
    title: 'Seleção de candidatos',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/escolher.js'),
    sub: 'selecao',
    reqs: 'RF17, RF18',
    nav: { label: 'Seleção de candidatos', short: 'Seleção', icon: 'fa-users', order: 3, mobile: true },
  },
  {
    path: '/docente/reunioes',
    title: 'Reuniões e frequência',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/escolher.js'),
    sub: 'reunioes',
    reqs: 'RF19, RF20',
    nav: {
      label: 'Reuniões e frequência',
      short: 'Frequência',
      icon: 'fa-calendar-check',
      order: 4,
      mobile: true,
    },
  },
  {
    path: '/docente/relatorios',
    title: 'Relatórios',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/escolher.js'),
    sub: 'relatorios',
    reqs: 'RF21, RF22',
    nav: { label: 'Relatórios', icon: 'fa-file-lines', order: 5, mobile: true },
  },
  {
    path: '/docente/bolsas',
    title: 'Bolsas',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/escolher.js'),
    sub: 'bolsas',
    reqs: 'RF23',
    nav: { label: 'Bolsas', icon: 'fa-hand-holding-dollar', order: 6 },
  },
  {
    path: '/docente/projetos/:id/selecao',
    title: 'Seleção de candidatos',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/selecao.js'),
    reqs: 'RF17, RF18',
    navParent: '/docente/selecao',
  },
  {
    path: '/docente/projetos/:id/reunioes',
    title: 'Reuniões e frequência',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/reunioes.js'),
    reqs: 'RF19, RF20',
    navParent: '/docente/reunioes',
  },
  {
    path: '/docente/projetos/:id/relatorios',
    title: 'Relatórios e desligamento',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/relatorios.js'),
    reqs: 'RF21, RF22',
    navParent: '/docente/relatorios',
  },
  {
    path: '/docente/projetos/:id/bolsas',
    title: 'Bolsas do projeto',
    roles: P,
    layout: 'module',
    load: () => import('../pages/docente/bolsas.js'),
    reqs: 'RF23',
    navParent: '/docente/bolsas',
  },

  // Coordenação
  {
    path: '/coordenacao/painel',
    title: 'Painel da coordenação',
    roles: C,
    layout: 'module',
    load: () => import('../pages/coordenacao/painel.js'),
    nav: { label: 'Painel geral', short: 'Painel', icon: 'fa-gauge', order: 1, mobile: true },
  },
  {
    path: '/coordenacao/propostas',
    title: 'Aprovar propostas',
    roles: C,
    layout: 'module',
    load: () => import('../pages/coordenacao/propostas.js'),
    nav: {
      label: 'Aprovar propostas',
      short: 'Propostas',
      icon: 'fa-file-signature',
      order: 2,
      mobile: true,
    },
  },
  {
    path: '/coordenacao/alunos',
    title: 'Alunos em projetos',
    roles: C,
    layout: 'module',
    load: () => import('../pages/coordenacao/alunos.js'),
    reqs: 'RF24',
    nav: { label: 'Alunos em projetos', short: 'Alunos', icon: 'fa-user-graduate', order: 3, mobile: true },
  },
  {
    path: '/coordenacao/horas',
    title: 'Horas de extensão',
    roles: C,
    layout: 'module',
    load: () => import('../pages/coordenacao/horas.js'),
    reqs: 'RF25',
    nav: { label: 'Horas de extensão', short: 'Horas', icon: 'fa-clock', order: 4 },
  },
  {
    path: '/coordenacao/bolsas',
    title: 'Bolsas e cotas',
    roles: C,
    layout: 'module',
    load: () => import('../pages/coordenacao/bolsas.js'),
    nav: { label: 'Bolsas e cotas', short: 'Bolsas', icon: 'fa-hand-holding-dollar', order: 5, mobile: true },
  },
  {
    path: '/coordenacao/relatorios',
    title: 'Relatórios exigidos',
    roles: C,
    layout: 'module',
    load: () => import('../pages/coordenacao/relatorios.js'),
    nav: { label: 'Relatórios exigidos', short: 'Relatórios', icon: 'fa-file-lines', order: 6 },
  },

  // Erros
  {
    path: '/403',
    title: 'Acesso negado',
    roles: null,
    layout: 'bare',
    load: () => import('../pages/erro/403.js'),
  },
  {
    path: '/404',
    title: 'Página não encontrada',
    roles: null,
    layout: 'bare',
    load: () => import('../pages/erro/404.js'),
  },
];

/** Itens de menu do perfil, na ordem do protótipo. @param {Role} role */
export function navFor(role) {
  return routes
    .filter((r) => r.nav && r.roles?.includes(role))
    .sort((a, b) => /** @type {any} */ (a.nav).order - /** @type {any} */ (b.nav).order);
}
