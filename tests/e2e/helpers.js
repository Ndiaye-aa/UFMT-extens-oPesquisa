import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';

export const USERS = {
  discente: { cpf: '05234179850', nome: 'Thiago Moreira Teles' },
  docente: { cpf: '31820456790', nome: 'Prof. Dr. Ricardo Lima' },
  coordenacao: { cpf: '42710938588', nome: 'Profa. Dra. Carla Mendonça' },
};

/** Começa cada teste com seeds limpos e sem sessão. */
export async function freshStart(page) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

export async function login(page, who, senha = 'demo1234') {
  await page.goto('/#/login');
  await page.getByLabel('CPF').fill(USERS[who].cpf);
  await page.getByLabel('Senha').fill(senha);
  await page.getByRole('button', { name: 'Acessar' }).click();
  if (senha === 'demo1234') await page.waitForURL((u) => !u.hash.startsWith('#/login'));
}

/** Zero violações sérias ou críticas (WCAG 2.1 AA). */
export async function expectAccessible(page) {
  await page
    .locator('main[aria-busy]')
    .waitFor({ state: 'detached' })
    .catch(() => {});
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .exclude('[vw]')
    // Exceção consciente: o DS mantém o selo NOVO com contraste 3:1 "igual ao portal". Pendente de decisão do grupo.
    .exclude('.u-novo')
    .analyze();
  const serious = violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''));
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
}

/** Abaixo de 768px vale o layout mobile do DS (RNF06). */
export const isMobileViewport = (page) => (page.viewportSize()?.width ?? 1280) <= 768;

/** Abre uma seção pelo menu do módulo: lateral no desktop, inferior no celular. */
export async function openSection(page, label, short = label) {
  if (isMobileViewport(page))
    await page
      .getByRole('navigation', { name: 'Navegação do módulo' })
      .getByRole('link', { name: short })
      .click();
  else
    await page
      .getByRole('complementary', { name: 'Menu do módulo' })
      .getByRole('link', { name: label })
      .click();
}
