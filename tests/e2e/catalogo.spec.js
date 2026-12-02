import { test, expect } from '@playwright/test';
import { freshStart, login, expectAccessible, isMobileViewport } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await freshStart(page);
  await login(page, 'discente');
  await expect(page).toHaveURL(/#\/discente\/inicio$/);
});

const cards = (page) => page.getByRole('article');
const count = (page) => page.locator('[data-region="count"]');

test('passo 5: busca com debounce, filtra e encontra Robótica', async ({ page }) => {
  await page.goto('/#/discente/catalogo');
  await expect(page.getByRole('heading', { name: 'Catálogo de projetos' })).toBeVisible();
  await expect(count(page)).toHaveText('14 projetos encontrados');
  await expect(cards(page)).toHaveCount(12);
  await expectAccessible(page);

  await page.getByRole('searchbox').fill('computacao');
  await expect(count(page)).toHaveText('6 projetos encontrados');
  await expect(page).toHaveURL(/q=computacao/);

  if (isMobileViewport(page)) {
    await page.getByRole('button', { name: /Filtros/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Filtros' });
    await expect(sheet).toBeVisible();
    await sheet.getByLabel('Situação').selectOption({ label: 'Inscrições abertas' });
    await expect(sheet.getByRole('button', { name: 'Ver 4 projetos' })).toBeVisible();
    await expectAccessible(page);
    await sheet.getByRole('button', { name: 'Ver 4 projetos' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('button', { name: /Filtros/ })).toContainText('1');
  } else {
    await page.getByLabel('Situação').selectOption({ label: 'Inscrições abertas' });
  }
  await expect(count(page)).toHaveText('4 projetos encontrados');
  await expect(page.getByRole('button', { name: 'Remover filtro: Inscrições abertas' })).toBeVisible();

  const robotica = page.getByRole('article', { name: 'Robótica nas Escolas Públicas de Cuiabá' });
  await expect(robotica).toContainText('4 de 8 vagas · até 15/03');
  await expect(robotica).toContainText('Prof. Dr. Ricardo Lima');
  await expect(robotica).toContainText('120 h');
  await expectAccessible(page);

  // A URL guarda os filtros: recarregar mantém o resultado.
  await page.reload();
  await expect(count(page)).toHaveText('4 projetos encontrados');
  await expect(page.getByRole('searchbox')).toHaveValue('computacao');

  await robotica.getByRole('link', { name: /Ver detalhes/ }).click();
  await expect(page).toHaveURL(/#\/discente\/projetos\/p-robotica$/);
});

test('chips removem filtros; sem resultado mostra estado vazio e limpar', async ({ page }) => {
  await page.goto('/#/discente/catalogo?q=pantanal&modalidade=PESQUISA');
  await expect(count(page)).toHaveText('1 projeto encontrado');
  await page.getByRole('button', { name: 'Remover filtro: Pesquisa' }).click();
  await expect(count(page)).toHaveText('1 projeto encontrado');
  await expect(page).not.toHaveURL(/modalidade/);
  await page.getByRole('searchbox').fill('xyzzy');
  await expect(page.getByText('Nenhum projeto encontrado.')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Limpar filtros' }).first().click();
  await expect(count(page)).toHaveText('14 projetos encontrados');
  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('paginação de 12 em 12 (RNF08)', async ({ page }) => {
  await page.goto('/#/discente/catalogo');
  await expect(page.getByText('Página 1 de 2')).toBeVisible();
  await page.getByRole('button', { name: /Próxima/ }).click();
  await expect(page.getByText('Página 2 de 2')).toBeVisible();
  await expect(cards(page)).toHaveCount(2);
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole('heading', { name: 'Catálogo de projetos' })).toBeFocused();
  await expect(page.getByRole('button', { name: /Próxima/ })).toBeDisabled();
});

test('passo 6: detalhe confere os requisitos e traz os dados do perfil', async ({ page }) => {
  await page.goto('/#/discente/projetos/p-robotica');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Robótica nas Escolas Públicas de Cuiabá' }),
  ).toBeVisible();
  await expect(page.getByText('Inscrições abertas até 15/03')).toBeVisible();
  await expect(page.getByText('Instituto de Computação · Bloco IC-2')).toBeVisible();
  const reqs = page.getByRole('region', { name: 'Requisitos mínimos' });
  await expect(reqs).toContainText('Semestre ≥ 3º');
  await expect(reqs).toContainText('(você: 3º)');
  await expect(reqs).toContainText('Coeficiente ≥ 6,0');
  await expect(reqs).toContainText('(você: 6,62)');
  await expect(reqs).toContainText('Disponível qui 14h–16h');
  await expect(reqs.locator('.no')).toHaveCount(0);
  await expect(page.getByLabel('RGA')).toHaveValue('202511310001');
  await expect(page.getByLabel('RGA')).toHaveJSProperty('readOnly', true);
  await expect(page.getByLabel('Semestre · CR')).toHaveValue('3º · 6,62');
  await expect(page.getByText('Capacitação dos bolsistas').filter({ visible: true })).toBeVisible();
  await expect(page.getByText('4 / 8')).toBeVisible();
  if (!isMobileViewport(page)) {
    await expect(
      page
        .getByRole('complementary', { name: 'Menu do módulo' })
        .getByRole('link', { name: 'Catálogo de projetos' }),
    ).toHaveAttribute('aria-current', 'page');
  }
  await expectAccessible(page);
});

test('requisito não atendido aparece marcado; projeto oculto dá "não encontrado"', async ({ page }) => {
  await page.goto('/#/discente/projetos/p-queimadas');
  const reqs = page.getByRole('region', { name: 'Requisitos mínimos' });
  await expect(reqs.locator('.no')).toHaveCount(2);
  await expect(reqs).toContainText('Não atende: Semestre ≥ 4º');
  await expect(page.getByText('Você não atende a todos os requisitos mínimos deste projeto.')).toBeVisible();
  await page.goto('/#/discente/projetos/p-ia-sus');
  await expect(page.getByRole('heading', { name: 'Projeto não encontrado' })).toBeVisible();
  await expectAccessible(page);
});
