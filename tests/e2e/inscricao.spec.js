import { test, expect } from '@playwright/test';
import { freshStart, login, expectAccessible, isMobileViewport } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await freshStart(page);
  await login(page, 'discente');
  await expect(page).toHaveURL(/#\/discente\/inicio$/);
});

const row = (page, titulo) =>
  isMobileViewport(page)
    ? page.locator('.u-mitem').filter({ hasText: titulo })
    : page.getByRole('row').filter({ hasText: titulo });

test('passos 6 e 7: confirma a inscrição e acompanha o status em tempo real', async ({ page, context }) => {
  await page.goto('/#/discente/projetos/p-robotica');
  await page.getByLabel('Por que quer participar? (opcional)').fill('Quero levar robótica para as escolas.');
  if (isMobileViewport(page)) {
    // M04: a ação principal fica na barra fixa acima do menu inferior.
    await expect(page.locator('.app-cta-m')).toContainText('Requisitos ok');
    await page.locator('.app-cta-m').getByRole('button', { name: 'Inscrever-se' }).click();
  } else {
    await page.getByRole('button', { name: 'Confirmar inscrição' }).click();
  }
  await expect(page).toHaveURL(/#\/discente\/inscricoes\?enviada=/);
  await expect(page.getByRole('status').filter({ hasText: 'Inscrição enviada!' })).toBeVisible();
  const robotica = row(page, 'Robótica nas Escolas Públicas de Cuiabá');
  await expect(robotica).toContainText('Em análise');
  await expect(robotica).toContainText('02/03/2027');
  await expect(row(page, 'Blockchain')).toContainText('Aprovada');
  await expect(row(page, 'Horta Comunitária')).toContainText('Indeferida');
  await expectAccessible(page);

  // Outra aba (o docente) aprova a inscrição: a lista muda sem recarregar.
  const other = await context.newPage();
  await other.goto('/');
  await other.evaluate(() => {
    const key = 'ufmt:v2:enrollments';
    const list = JSON.parse(localStorage.getItem(key));
    list.find((e) => e.projectId === 'p-robotica' && e.userId === 'u-thiago').status = 'APROVADA';
    localStorage.setItem(key, JSON.stringify(list));
  });
  await expect(robotica).toContainText('Aprovada');
  await expect(page.locator('ufmt-toast')).toContainText(
    'Robótica nas Escolas Públicas de Cuiabá: inscrição aprovada.',
  );
  await expect(robotica.getByRole('link', { name: /Abrir projeto/ })).toHaveAttribute(
    'href',
    '#/discente/meus-projetos/p-robotica',
  );

  // Voltando ao detalhe, o botão deu lugar ao status.
  await page.goto('/#/discente/projetos/p-robotica');
  await expect(page.getByRole('button', { name: 'Confirmar inscrição' })).toHaveCount(0);
  await expect(page.getByText('Sua inscrição')).toBeVisible();
});

test('ver motivo do indeferimento e cancelar inscrição em análise', async ({ page }) => {
  await page.goto('/#/discente/projetos/p-dados');
  await page.getByRole('button', { name: 'Confirmar inscrição' }).click();
  await expect(page).toHaveURL(/inscricoes/);

  await row(page, 'Horta Comunitária')
    .getByRole('button', { name: /Ver motivo/ })
    .click();
  const motivo = page.locator('#motivo');
  await expect(motivo).toContainText('Horta Comunitária Universitária — indeferida.');
  await expect(motivo).toContainText('terças pela manhã');
  await expect(motivo).toBeFocused();

  await row(page, 'Dados Abertos')
    .getByRole('button', { name: /Cancelar inscrição em/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Cancelar inscrição?' });
  await expect(dialog).toBeVisible();
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Manter inscrição' }).click();
  await expect(row(page, 'Dados Abertos')).toContainText('Em análise');

  await row(page, 'Dados Abertos')
    .getByRole('button', { name: /Cancelar inscrição em/ })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar inscrição' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('Inscrição cancelada.');
  await expect(row(page, 'Dados Abertos')).toHaveCount(0);
});

test('requisito não atendido: sem botão de inscrição', async ({ page }) => {
  await page.goto('/#/discente/projetos/p-queimadas');
  await expect(page.getByRole('button', { name: 'Confirmar inscrição' })).toBeDisabled();
  await expect(page.locator('.app-cta-m')).toHaveCount(0);
});

test('perfil: dados acadêmicos travados; contato e disponibilidade salvos mudam os requisitos', async ({
  page,
}) => {
  await page.goto('/#/discente/perfil');
  await expect(page.getByRole('heading', { name: 'Meu perfil' })).toBeVisible();
  for (const [label, value] of [
    ['RGA', '202511310001'],
    ['Coeficiente', '6,62'],
    ['Semestre atual', '3º'],
  ]) {
    const field = page.getByLabel(new RegExp(`^${label}`));
    await expect(field).toHaveValue(value);
    await expect(field).toHaveJSProperty('readOnly', true);
  }
  await expect(page.getByLabel('Quinta, tarde')).toBeChecked();
  await expectAccessible(page);

  await page.getByLabel('Telefone / WhatsApp').fill('65999990000');
  await expect(page.getByLabel('Telefone / WhatsApp')).toHaveValue('(65) 9 9999-0000');
  await page.getByLabel('E-mail para avisos').fill('invalido');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Informe um e-mail válido.')).toBeVisible();
  await page.getByLabel('E-mail para avisos').fill('thiago@email.com');
  await page.getByLabel('Quinta, tarde').uncheck();
  await page.getByLabel('Terça, manhã').check();
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('Perfil atualizado.');

  await page.reload();
  await expect(page.getByLabel('E-mail para avisos')).toHaveValue('thiago@email.com');
  await expect(page.getByLabel('Quinta, tarde')).not.toBeChecked();

  // Descartar volta ao último salvo.
  await page.getByLabel('Sexta, noite').check();
  await page.getByRole('button', { name: 'Descartar' }).click();
  await expect(page.getByLabel('Sexta, noite')).not.toBeChecked();

  // Sem quinta à tarde, a Robótica deixa de ser possível (RF05 → RF12).
  await page.goto('/#/discente/projetos/p-robotica');
  await expect(page.getByRole('region', { name: 'Requisitos mínimos' })).toContainText(
    'Não atende: Disponível qui 14h–16h',
  );
  await expect(page.getByRole('button', { name: 'Confirmar inscrição' })).toBeDisabled();
});
