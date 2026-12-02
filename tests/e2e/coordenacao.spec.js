import { test, expect } from '@playwright/test';
import { freshStart, login, expectAccessible, isMobileViewport } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await freshStart(page);
  await login(page, 'coordenacao');
  await expect(page).toHaveURL(/#\/coordenacao\/painel$/);
});

const row = (page, text) =>
  isMobileViewport(page)
    ? page.locator('.u-mitem').filter({ hasText: text })
    : page.getByRole('row').filter({ hasText: text });

test('painel: indicadores, acúmulo e aprovação direto do painel', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Painel da coordenação · 2027/1' })).toBeVisible();
  const stats = page.locator('.app-stats');
  await expect(stats).toContainText(/Propostas aguardando\s*3/);
  await expect(stats).toContainText(/Relatórios atrasados\s*3/);
  await expect(page.getByRole('alert').filter({ hasText: 'Acúmulo indevido' })).toContainText(
    '2 discentes recebem bolsa em mais de um projeto',
  );
  await expect(row(page, 'Maria Souza')).toContainText('acúmulo');
  await expectAccessible(page);

  await page.getByLabel('Buscar aluno por nome ou RGA').fill('202511310001');
  await expect(page.locator('[data-region="alunos"]')).toContainText('Thiago Moreira Teles');
  await expect(page.locator('[data-region="alunos"]')).not.toContainText('Maria Souza');

  await page.getByRole('button', { name: 'Aprovar IA para triagem no SUS' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('Proposta aprovada: IA para triagem no SUS.');
  await expect(stats).toContainText(/Propostas aguardando\s*2/);
});

test('propostas: analisar detalhes e recusar com motivo', async ({ page }) => {
  await page.goto('/#/coordenacao/propostas?id=p-cine');
  const card = page.locator('#prop-p-cine');
  await expect(card).toHaveAttribute('open', '');
  await expect(card).toContainText('Sessões quinzenais de cinema');
  await expectAccessible(page);
  await card.getByRole('button', { name: 'Recusar' }).click();
  const dlg = page.getByRole('dialog', { name: 'Recusar Cine Debate Universitário?' });
  await dlg.getByLabel('Motivo').fill('Falta orçamento para os ingressos neste semestre.');
  await dlg.getByRole('button', { name: 'Recusar proposta' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('Proposta recusada: Cine Debate Universitário.');
  await expect(page.locator('#prop-p-cine')).toHaveCount(0);
});

test('RF24 e RF25: alunos em projetos e horas com planilha', async ({ page }) => {
  await page.goto('/#/coordenacao/alunos');
  await expect(page.getByRole('heading', { name: 'Alunos em projetos' })).toBeVisible();
  await page.getByLabel('Buscar por nome, RGA ou curso').fill('thiago');
  await expect(page.locator('[data-region="count"]')).toHaveText('1 aluno');
  await expect(row(page, 'Thiago Moreira Teles')).toContainText('Curso de Web Design');
  await expect(page).toHaveURL(/alunos\?q=thiago/);
  await expectAccessible(page);

  await page.goto('/#/coordenacao/horas');
  await expect(page.locator('.app-stats')).toContainText(/Horas de extensão certificadas\s*86 h/);
  await expect(row(page, 'Lucas Pereira')).toContainText('60 h');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('horas-de-extensao.csv');
  await expectAccessible(page);
});

test('bolsas: encerrar a bolsa excedente resolve o acúmulo', async ({ page }) => {
  await page.goto('/#/coordenacao/bolsas');
  await expect(page.getByRole('heading', { level: 3, name: 'Maria Souza' })).toBeVisible();
  await expectAccessible(page);
  await page
    .getByRole('button', { name: 'Encerrar bolsa de Maria Souza em Dados Abertos da Prefeitura de Cuiabá' })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar bolsa' }).click();
  await expect(page.locator('ufmt-toast')).toContainText(
    'Bolsa de Maria Souza em Dados Abertos da Prefeitura de Cuiabá encerrada.',
  );
  await expect(page.getByRole('heading', { level: 3, name: 'Maria Souza' })).toHaveCount(0);
  await page.goto('/#/coordenacao/painel');
  await expect(page.getByRole('alert').filter({ hasText: 'Acúmulo indevido' })).toContainText(
    '1 discente recebe bolsa em mais de um projeto',
  );
});

test('relatórios exigidos: filtra atrasados e aceita um relatório enviado', async ({ page }) => {
  // O docente envia o relatório parcial.
  await page.evaluate(() => sessionStorage.clear());
  await login(page, 'docente');
  await page.goto('/#/docente/projetos/p-robotica/relatorios');
  await page.getByRole('button', { name: 'Submeter Parcial · prestação de contas' }).click();
  await page
    .getByLabel('Resumo das atividades')
    .fill('Oficinas realizadas em três escolas, com lista de presença.');
  await page.getByRole('button', { name: 'Enviar relatório' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('enviado à coordenação');
  await page.evaluate(() => sessionStorage.clear());
  await login(page, 'coordenacao');

  await page.goto('/#/coordenacao/relatorios');
  await page.getByRole('button', { name: /^Atrasados \(3\)/ }).click();
  await expect(row(page, 'Inclusão Digital para a Terceira Idade')).toContainText('Atrasado');
  await page.getByRole('button', { name: /^Para analisar \(1\)/ }).click();
  await page.getByRole('button', { name: /Analisar Parcial · prestação de contas de Robótica/ }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('Oficinas realizadas em três escolas');
  await expectAccessible(page);
  await dlg.getByRole('button', { name: 'Aceitar relatório' }).click();
  await expect(page.locator('ufmt-toast')).toContainText(
    'Relatório aceito: Robótica nas Escolas Públicas de Cuiabá.',
  );
  await expect(page.getByRole('button', { name: /^Aceitos \(3\)/ })).toBeVisible();
});

test('RBAC: coordenação não entra em telas do discente; docente não entra na coordenação', async ({
  page,
}) => {
  await page.goto('/#/discente/catalogo');
  await expect(page).toHaveURL(/#\/403$/);
  await page.evaluate(() => sessionStorage.clear());
  await login(page, 'docente');
  await page.goto('/#/coordenacao/alunos');
  await expect(page).toHaveURL(/#\/403$/);
});
