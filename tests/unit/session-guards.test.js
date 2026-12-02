import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getSession, setSession, clearSession, homeFor } from '../../src/state/session.js';
import { on, emit } from '../../src/state/store.js';
import { checkAccess } from '../../src/router/guards.js';
import { routes, navFor } from '../../src/router/routes.js';
import { parseHash, resolve } from '../../src/router/router.js';

const user = { id: 'u-thiago', nome: 'Thiago', email: 'a@x', role: 'DISCENTE' };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('sessão', () => {
  it('guarda só usuário e token; "lembrar" usa localStorage', () => {
    setSession({ user: { ...user, senha: 'x', cpf: '1' }, token: 't' });
    expect(sessionStorage.getItem('ufmt:v2:session')).not.toContain('senha');
    expect(getSession().user).toEqual(user);
    setSession({ user, token: 't' }, { remember: true });
    expect(localStorage.getItem('ufmt:v2:session')).toBeTruthy();
    clearSession();
    expect(getSession()).toBeNull();
  });
  it('sessão corrompida vira null', () => {
    sessionStorage.setItem('ufmt:v2:session', '{x');
    expect(getSession()).toBeNull();
  });
  it('painel inicial por perfil', () => {
    expect(homeFor('DISCENTE')).toBe('/discente/inicio');
    expect(homeFor('DOCENTE')).toBe('/docente/projetos');
    expect(homeFor('COORDENACAO')).toBe('/coordenacao/painel');
  });
  it('store emite e cancela', () => {
    const fn = vi.fn();
    const off = on('x', fn);
    emit('x', 1);
    off();
    emit('x', 2);
    expect(fn).toHaveBeenCalledWith(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('guards e rotas (RNF02)', () => {
  const route = (p) => resolve(p).route;
  it('público passa; sem sessão vai ao login com next; outro perfil → 403', () => {
    expect(checkAccess(route('/login'), null, '/login')).toEqual({ ok: true });
    expect(checkAccess(route('/discente/catalogo'), null, '/discente/catalogo')).toEqual({
      redirect: '/login?next=%2Fdiscente%2Fcatalogo',
    });
    const s = { user, token: 't' };
    expect(checkAccess(route('/docente/projetos/p1/selecao'), s, '')).toEqual({ redirect: '/403' });
    expect(checkAccess(route('/discente/catalogo'), s, '')).toEqual({ ok: true });
  });
  it('resolve parâmetros e query', () => {
    expect(resolve('/docente/projetos/p-9/reunioes').params).toEqual({ id: 'p-9' });
    expect(resolve('/nao-existe')).toBeNull();
    const { path, query } = parseHash('#/login?next=%2Fdiscente%2Fcatalogo');
    expect(path).toBe('/login');
    expect(query.get('next')).toBe('/discente/catalogo');
    expect(parseHash('').path).toBe('/');
  });
  it('toda rota protegida tem perfil e o menu só mostra rotas do perfil', () => {
    const publicas = routes.filter((r) => !r.roles).map((r) => r.path);
    expect(publicas).toEqual([
      '/login',
      '/cadastro',
      '/recuperar-senha',
      '/validar',
      '/validar/:codigo',
      '/403',
      '/404',
    ]);
    for (const role of ['DISCENTE', 'DOCENTE', 'COORDENACAO']) {
      const nav = navFor(role);
      expect(nav.length).toBeGreaterThan(0);
      expect(nav.every((r) => r.roles.includes(role))).toBe(true);
    }
    expect(navFor('DISCENTE').map((r) => r.nav.label)).toEqual([
      'Início',
      'Catálogo de projetos',
      'Minhas inscrições',
      'Meus projetos',
      'Certificados',
      'Avisos e prazos',
      'Meu perfil',
    ]);
  });
});
