import { test, expect } from '@playwright/test';
import { freshStart, login, expectAccessible, isMobileViewport, openSection, USERS } from './helpers.js';

test.beforeEach(({ page }) => freshStart(page));

test('passo 1/4: discente entra por CPF e cai no Início do sistema (fora do Portal de Sistemas)', async ({
  page,
}) => {
  await page.goto('/#/login');
  await expect(page.getByText('Entre com seu CPF e a senha cadastrada neste sistema.')).toBeVisible();
  const header = page.getByRole('banner');
  await expect(header).toContainText('UFMT');
  await expect(header).not.toContainText('Portal de Sistemas');
  await expect(
    page.getByRole('navigation', { name: 'Acesso público' }).getByRole('link', { name: 'Entrar' }),
  ).toBeVisible();
  await expectAccessible(page);
  await login(page, 'discente');
  await expect(page).toHaveURL(/#\/discente\/inicio$/);
  await expect(page.getByRole('heading', { name: 'Olá, Thiago' })).toBeVisible();
  await expect(page.getByText('Thiago Moreira Teles - 202511310001')).toBeVisible();
  await expect(page.getByText('6,62')).toBeVisible();
  await expect(page.locator('.app-stats')).toContainText(/Horas certificadas\s*26 h/);
  await expect(page.getByRole('region', { name: 'Próximos prazos e reuniões' })).toContainText(
    'Revisão do contrato Soroban',
  );
  await expectAccessible(page);
  await expect(page.getByRole('navigation', { name: 'Atalhos do sistema' })).toHaveCount(0);
  await openSection(page, 'Catálogo de projetos', 'Catálogo');
  await expect(page).toHaveURL(/#\/discente\/catalogo$/);
  await expect(page.getByRole('heading', { name: 'Catálogo de projetos' })).toBeVisible();
  // A trilha começa no Início, não mais no Portal Acadêmico.
  if (!isMobileViewport(page))
    await expect(
      page.getByRole('navigation', { name: 'Você está em' }).getByRole('link', { name: 'Início' }),
    ).toHaveAttribute('href', '#/discente/inicio');
});

test('cabeçalho: marca, usuário, avisos e sair; a navegação fica só nos menus do módulo', async ({
  page,
}) => {
  await login(page, 'docente');
  const header = page.getByRole('banner');
  const brand = header.getByRole('link', { name: /UFMT · Extensão e Pesquisa/ });
  await expect(brand).toHaveAttribute('href', '#/docente/projetos');
  await expect(page.getByRole('navigation', { name: 'Atalhos' })).toHaveCount(0);
  await expect(header.getByRole('link', { name: /^Avisos:/ })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Sair' })).toBeVisible();
  if (isMobileViewport(page)) {
    await expect(brand.locator('.u-hide-m')).toBeHidden();
  } else {
    await expect(brand).toHaveText('UFMT · Extensão e Pesquisa');
    await expect(header).toContainText('Ricardo · Docente');
    const menu = page.getByRole('complementary', { name: 'Menu do módulo' });
    await expect(menu).toContainText('Prof. Dr. Ricardo Lima');
    await menu.getByRole('link', { name: 'Nova proposta' }).click();
    await expect(page).toHaveURL(/#\/docente\/propostas\/nova$/);
    await expect(menu.getByRole('link', { name: 'Nova proposta' })).toHaveAttribute('aria-current', 'page');
  }
});

test('cada perfil cai no próprio painel e vê só o próprio menu', async ({ page }) => {
  test.skip(isMobileViewport(page), 'menu lateral é desktop');
  await login(page, 'docente');
  await expect(page).toHaveURL(/#\/docente\/projetos$/);
  const menu = page.getByRole('complementary', { name: 'Menu do módulo' });
  await expect(menu).toContainText('Perfil · Docente');
  await expect(menu).toContainText('Nova proposta');
  await expect(menu).not.toContainText('Catálogo de projetos');
  await page.getByRole('link', { name: 'Sair' }).click();
  await login(page, 'coordenacao');
  await expect(page).toHaveURL(/#\/coordenacao\/painel$/);
  await expect(menu).toContainText('Aprovar propostas');
});

test('validação de CPF e senha errada', async ({ page }) => {
  await page.goto('/#/login');
  await page.getByLabel('CPF').fill('12345678900');
  await expect(page.getByLabel('CPF')).toHaveValue('123.456.789-00');
  await page.getByLabel('Senha').fill('x');
  await page.getByRole('button', { name: 'Acessar' }).click();
  await expect(page.getByText('CPF inválido. Confira os dígitos.')).toBeVisible();
  await expect(page.getByLabel('CPF')).toHaveAttribute('aria-invalid', 'true');
  await login(page, 'discente', 'errada123');
  await expect(page.getByRole('alert')).toContainText('CPF ou senha incorretos.');
});

test('RNF02: sem login vai ao login e volta à rota pedida; outro perfil recebe 403', async ({ page }) => {
  await page.goto('/#/discente/inscricoes');
  await expect(page).toHaveURL(/#\/login\?next=%2Fdiscente%2Finscricoes$/);
  await page.getByLabel('CPF').fill(USERS.discente.cpf);
  await page.getByLabel('Senha').fill('demo1234');
  await page.getByRole('button', { name: 'Acessar' }).click();
  await expect(page).toHaveURL(/#\/discente\/inscricoes$/);
  await page.goto('/#/docente/projetos/p1/selecao');
  await expect(page).toHaveURL(/#\/403$/);
  await expect(page.getByRole('heading', { name: /Acesso negado/ })).toBeVisible();
  await page.goto('/#/rota-que-nao-existe');
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
});

test('cadastro de primeiro acesso e recuperação de senha', async ({ page }) => {
  await page.goto('/#/cadastro');
  await expectAccessible(page);
  await page.getByLabel('Nome completo').fill('Nova Discente');
  await page.getByLabel('CPF').fill('52998224725');
  await page.getByLabel('E-mail').fill('nova@sou.ufmt.br');
  await page.getByLabel('Senha', { exact: true }).fill('segura123');
  await page.getByLabel('Confirmar senha').fill('segura123');
  await page.getByRole('button', { name: 'Criar cadastro' }).click();
  await expect(page).toHaveURL(/#\/discente\/inicio$/);
  await expect(page.getByText('ainda não foi sincronizado')).toBeVisible();

  await page.evaluate(() => sessionStorage.clear());
  await page.goto('/#/recuperar-senha');
  await page.getByLabel('CPF').fill('52998224725');
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await expect(page.getByText(/no\*\*\*@sou\.ufmt\.br/)).toBeVisible();
  await page.getByLabel('Código recebido').fill('123456');
  await page.getByLabel('Nova senha').fill('outra1234');
  await page.getByRole('button', { name: 'Redefinir senha' }).click();
  await expect(page).toHaveURL(/#\/login$/);
  await page.getByLabel('CPF').fill('52998224725');
  await page.getByLabel('Senha').fill('outra1234');
  await page.getByRole('button', { name: 'Acessar' }).click();
  await expect(page).toHaveURL(/#\/discente\/inicio$/);
});

test('RNF06: no celular o menu lateral some e entra o menu inferior', async ({ page }) => {
  test.skip(!isMobileViewport(page), 'só mobile');
  await login(page, 'docente');
  await expect(page.getByRole('complementary', { name: 'Menu do módulo' })).toBeHidden();
  const tabbar = page.getByRole('navigation', { name: 'Navegação do módulo' });
  await expect(tabbar).toBeVisible();
  await tabbar.getByRole('link', { name: 'Mais' }).click();
  await page.getByRole('menuitem', { name: 'Nova proposta' }).click();
  await expect(page).toHaveURL(/#\/docente\/propostas\/nova$/);
  await expectAccessible(page);
});

test('RNF01/RNF03: nada sensível no armazenamento', async ({ page }) => {
  await login(page, 'discente');
  await expect(page).toHaveURL(/#\/discente\/inicio$/);
  const storage = await page.evaluate(() =>
    JSON.stringify({ ...sessionStorage, session: localStorage.getItem('ufmt:v2:session') }),
  );
  expect(storage).not.toContain('demo1234');
  expect(storage).not.toContain(USERS.discente.cpf);
  expect(storage).not.toContain('passwordHash');
});
