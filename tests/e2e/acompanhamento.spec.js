import { test, expect } from '@playwright/test';
import { freshStart, login, expectAccessible, isMobileViewport } from './helpers.js';

test.beforeEach(({ page }) => freshStart(page));

const logout = (page) =>
  page.evaluate(() => {
    sessionStorage.clear();
    localStorage.removeItem('ufmt:v2:session');
  });
const row = (page, text) =>
  isMobileViewport(page)
    ? page.locator('.u-mitem').filter({ hasText: text })
    : page.getByRole('row').filter({ hasText: text });

test('passo 10: painel do projeto com alertas, frequência e abas; sino com avisos', async ({ page }) => {
  await login(page, 'discente');
  await expect(page.getByRole('link', { name: 'Avisos: 2 novos' })).toBeVisible();
  await page.goto('/#/discente/meus-projetos');
  await page
    .getByRole('article', { name: 'Blockchain para rastreabilidade do agronegócio' })
    .getByRole('link', { name: 'Abrir painel' })
    .click();
  await expect(page).toHaveURL(/meus-projetos\/p-blockchain$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Blockchain para rastreabilidade do agronegócio' }),
  ).toBeVisible();
  await expect(page.getByText('Bolsista CNPq')).toBeVisible();
  await expect(
    page.getByText(/Reunião em 2 dias — Revisão do contrato Soroban, qui, 04\/03 às 14h/),
  ).toBeVisible();
  await expect(page.getByText(/Prazo do relatório parcial: 31\/03/)).toBeVisible();
  const stats = page.locator('.app-stats');
  await expect(stats).toContainText(/Frequência\s*67%/);
  await expect(stats).toContainText(/Horas cumpridas\s*8 h/);
  await expect(stats).toContainText(/Próxima entrega\s*31\/03/);
  await expectAccessible(page);

  // Abas pelo teclado.
  const tab = page.getByRole('tab', { name: 'Reuniões' });
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Reuniões' })).toContainText('Apresentação parcial');
  await tab.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Minha frequência' })).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Minha frequência' })).toContainText('Leitura de artigos');
  await page.getByRole('tab', { name: 'Minha frequência' }).press('Home');
  await expect(page.getByRole('tabpanel', { name: 'Plano de trabalho' })).toContainText(
    'Revisão bibliográfica',
  );

  await page.goto('/#/discente/avisos');
  await expect(page.getByRole('heading', { name: /Avisos\s*2 novos/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Próximos prazos e reuniões' })).toContainText(
    'Revisão do contrato Soroban',
  );
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Marcar todos como lidos' }).click();
  await expect(page.getByRole('link', { name: 'Avisos: 0 novos' })).toBeVisible();
});

test('passo 11: projeto concluído gera o certificado de 120 h, que baixa em PDF e valida', async ({
  page,
}) => {
  // Thiago se inscreve na Robótica.
  await login(page, 'discente');
  await page.goto('/#/discente/projetos/p-robotica');
  await page.getByRole('button', { name: 'Confirmar inscrição' }).click();
  await expect(page).toHaveURL(/inscricoes/);
  await logout(page);

  // Docente aprova, homologa a reunião com presença, envia o relatório final e conclui.
  await login(page, 'docente');
  await page.goto('/#/docente/projetos/p-robotica/selecao');
  await page.getByRole('button', { name: 'Aprovar Thiago Moreira Teles' }).click();
  await expect(row(page, 'Thiago Moreira Teles')).toContainText('Aprovada');
  await page.goto('/#/docente/projetos/p-robotica/reunioes');
  await expect(page.getByRole('heading', { name: /Reunião de 11\/03/ })).toBeVisible();
  await page.getByRole('button', { name: 'Marcar todos presentes' }).click();
  await page.getByRole('button', { name: 'Homologar frequência' }).click();
  await expect(page.getByText(/Frequência homologada em/)).toBeVisible();

  await page.goto('/#/docente/projetos/p-robotica/relatorios');
  await expect(page.getByRole('button', { name: 'Concluir e emitir certificados' })).toBeDisabled();
  await page.getByRole('button', { name: 'Submeter Final de atividades' }).click();
  await page
    .getByLabel('Resumo das atividades')
    .fill('Mostra final realizada nas três escolas, com 60 estudantes formados.');
  await page.getByRole('button', { name: 'Enviar relatório' }).click();
  await expect(page.locator('ufmt-toast')).toContainText(
    'Relatório "Final de atividades" enviado à coordenação.',
  );
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Concluir e emitir certificados' }).click();
  await page
    .getByRole('dialog', { name: 'Concluir o projeto?' })
    .getByRole('button', { name: 'Concluir e emitir certificados' })
    .click();
  await expect(page.locator('ufmt-toast')).toContainText('Projeto concluído. 4 certificados emitidos.');
  // João faltou à reunião de 25/02: 50% de frequência, sem certificado.
  await expect(page.locator('ufmt-toast')).toContainText(
    'Sem certificado (frequência abaixo de 75%): João Teodoro.',
  );
  await expect(page.getByText(/Projeto concluído em 02\/03\/2027/)).toBeVisible();
  await logout(page);

  // Thiago vê e baixa o certificado.
  await login(page, 'discente');
  await page.goto('/#/discente/certificados');
  await expect(page.locator('.app-total')).toContainText('146 h');
  const item = page.locator('.u-mitem').filter({ hasText: 'Robótica nas Escolas Públicas de Cuiabá' });
  await expect(item).toContainText('120 h');
  const code = (await item.locator('.u-help').textContent()).match(/UFMT-EXT-[0-9A-F-]{14}/)[0];
  if (!isMobileViewport(page)) {
    await expect(page.locator('#cert-preview')).toContainText(
      'Certificamos que Thiago Moreira Teles, RGA 202511310001',
    );
    await expect(page.locator('#cert-preview')).toContainText(code);
  }
  await expectAccessible(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    item.getByRole('button', { name: /Baixar PDF/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('certificado-robotica-nas-escolas-publicas-de-cuiaba.pdf');

  // Validação pública, sem login.
  await logout(page);
  await page.goto(`/#/validar/${code}`);
  await expect(page.getByText('Certificado válido.')).toBeVisible();
  await expect(page.getByText('2025******01')).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel('Código verificador').fill('UFMT-EXT-0000-0000-0000');
  await page.getByRole('button', { name: 'Validar' }).click();
  await expect(page.getByText('Código não encontrado.')).toBeVisible();
});

test('bolsas e desligamento: cota, acúmulo indevido recusado, vínculo encerrado com justificativa', async ({
  page,
}) => {
  await login(page, 'docente');
  await page.goto('/#/docente/bolsas');
  await expect(page).toHaveURL(/p-robotica\/bolsas$/);
  await expect(page.locator('.app-stats')).toContainText(/Cotas CNPq\s*2 \/ 3/);
  await expectAccessible(page);
  await page.getByLabel('Discente').selectOption({ label: 'Camila Duarte' });
  await page.getByLabel('Fonte').selectOption('CNPQ');
  await page.getByRole('button', { name: 'Vincular bolsa' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('Bolsa CNPq vinculada a Camila Duarte.');
  await expect(page.locator('.app-stats')).toContainText(/Cotas CNPq\s*3 \/ 3/);

  // Encerrar a bolsa de Maria e tentar de novo: ela tem bolsa em Dados Abertos → acúmulo.
  await page.getByRole('button', { name: 'Encerrar bolsa de Maria Souza' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Encerrar bolsa' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('Bolsa de Maria Souza encerrada.');
  await page
    .getByLabel('Discente')
    .selectOption({ label: 'Maria Souza (já tem bolsa em Dados Abertos da Prefeitura de Cuiabá)' });
  await page.getByRole('button', { name: 'Vincular bolsa' }).click();
  await expect(page.getByRole('alert')).toContainText('Acúmulo de bolsas não é permitido.');

  await page.goto('/#/docente/projetos/p-robotica/relatorios');
  await page.locator('#enrollmentId').selectOption({ label: 'João Teodoro' });
  await page.getByLabel('Justificativa (obrigatória)').fill('Quatro faltas consecutivas sem justificativa.');
  await page.getByRole('button', { name: 'Desligar', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Desligar João Teodoro?' })
    .getByRole('button', { name: 'Desligar' })
    .click();
  await expect(page.locator('ufmt-toast')).toContainText('João Teodoro: vínculo encerrado.');
  await expect(page.locator('#enrollmentId option', { hasText: 'João Teodoro' })).toHaveCount(0);
});
