import { test, expect } from '@playwright/test';
import { freshStart, login, expectAccessible, isMobileViewport } from './helpers.js';

test.beforeEach(({ page }) => freshStart(page));

const logout = async (page) => {
  await page.evaluate(() => {
    sessionStorage.clear();
    localStorage.removeItem('ufmt:v2:session');
  });
};
const row = (page, nome) =>
  isMobileViewport(page)
    ? page.locator('.u-mitem').filter({ hasText: nome })
    : page.getByRole('row').filter({ hasText: nome });

test('passo 2: docente cadastra a proposta e envia para a coordenação', async ({ page }) => {
  await login(page, 'docente');
  await expect(page).toHaveURL(/#\/docente\/projetos$/);
  await expect(page.getByRole('article', { name: 'Robótica nas Escolas Públicas de Cuiabá' })).toContainText(
    '6 em análise',
  );
  await page.goto('/#/docente/propostas/nova');
  await expect(page.getByRole('heading', { name: 'Nova proposta de projeto' })).toBeVisible();
  await expectAccessible(page);

  // Enviar vazio aponta os campos.
  await page.getByRole('button', { name: /Enviar/ }).click();
  await expect(page.getByText('Dê um título com pelo menos 10 caracteres.')).toBeVisible();
  await expect(page.getByText('Inclua pelo menos uma etapa no plano de trabalho.')).toBeVisible();

  await page.getByLabel('Título').fill('Robótica Avançada nas Escolas');
  await page.getByLabel('Período letivo').selectOption('2027/2');
  await page
    .getByLabel('Descrição', { exact: true })
    .fill('Continuação da Robótica nas Escolas, agora com competições entre as escolas.');
  await page.getByLabel('Objetivos (um por linha)').fill('Montar 6 equipes\nRealizar um torneio');
  await page.getByLabel('Número de vagas').fill('8');
  await page.getByLabel('Carga horária total (h)').fill('120');
  await page.getByLabel('Início das inscrições').fill('2027-07-01');
  await page.getByLabel('Fim das inscrições').fill('2027-07-15');
  await page.getByLabel('Semestre mínimo').selectOption('3');
  await page.getByLabel('Coeficiente mínimo').fill('6,0');
  await page.getByLabel('Dia', { exact: true }).selectOption('QUI');
  await page.getByRole('button', { name: 'Adicionar horário' }).click();
  await expect(page.getByRole('button', { name: 'Remover horário qui 14h–16h' })).toBeVisible();
  await page.getByLabel('Atividades da etapa 1').fill('Capacitação dos bolsistas em Arduino');
  await page.getByLabel('Período', { exact: true }).first().fill('ago');
  await page.getByRole('button', { name: 'Adicionar etapa' }).click();
  await page.getByLabel('Atividades da etapa 2').fill('Torneio entre escolas');
  await page.locator('#periodo-1').fill('set–nov');
  await expect(page.getByText(/Rascunho salvo às/)).toBeVisible();

  // O rascunho sobrevive a recarregar a página.
  await page.reload();
  await expect(page.getByText('Continuamos de onde você parou.')).toBeVisible();
  await expect(page.getByLabel('Atividades da etapa 2')).toHaveValue('Torneio entre escolas');

  await page.getByRole('button', { name: /Enviar/ }).click();
  await expect(page).toHaveURL(/#\/docente\/projetos\?enviada=/);
  await expect(page.getByText('Proposta enviada.')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Robótica Avançada nas Escolas' })).toContainText(
    'Em aprovação',
  );
});

test('passo 8: docente compara candidatos, aprova Thiago, indefere com motivo e respeita o limite', async ({
  page,
}) => {
  // Thiago se inscreve antes (passos 6 e 7).
  await login(page, 'discente');
  await page.goto('/#/discente/projetos/p-robotica');
  await page.getByRole('button', { name: 'Confirmar inscrição' }).click();
  await expect(page).toHaveURL(/inscricoes/);
  await logout(page);

  await login(page, 'docente');
  await expect(page).toHaveURL(/docente\/projetos/);
  if (!isMobileViewport(page)) {
    await expect(
      page
        .getByRole('complementary', { name: 'Menu do módulo' })
        .getByRole('link', { name: /Seleção de candidatos/ }),
    ).toContainText('7');
  }
  await page.goto('/#/docente/selecao');
  await expect(page).toHaveURL(/#\/docente\/projetos\/p-robotica\/selecao$/);
  await expect(
    page.getByRole('heading', { name: 'Seleção de candidatos · Robótica nas Escolas Públicas de Cuiabá' }),
  ).toBeVisible();
  const stats = page.locator('.app-stats');
  await expect(stats).toContainText(/Inscritos\s*12/);
  await expect(stats).toContainText(/Vagas restantes\s*4/);
  await expect(row(page, 'Thiago Moreira Teles')).toContainText('202511310001');
  await expect(row(page, 'Thiago Moreira Teles')).toContainText('6,62');
  await expect(row(page, 'Beatriz Rocha')).toContainText('2/3');
  await expect(
    page.getByText(/RGA e coeficiente ficam visíveis apenas durante o processo seletivo/),
  ).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Aprovar Thiago Moreira Teles' }).click();
  await expect(
    page.getByText(/Inscrição de Thiago Moreira Teles aprovada\. O discente foi avisado/),
  ).toBeVisible();
  await expect(row(page, 'Thiago Moreira Teles')).toContainText('Aprovada');
  await expect(stats).toContainText(/Vagas restantes\s*3/);

  await page.getByRole('button', { name: 'Indeferir Beatriz Rocha' }).click();
  const dlg = page.getByRole('dialog', { name: 'Motivo do indeferimento (Beatriz Rocha)' });
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: 'Indeferir' }).click();
  await expect(dlg.getByLabel('Motivo')).toHaveAttribute('aria-invalid', 'true');
  await dlg.getByLabel('Motivo').fill('Sem disponibilidade às quintas à tarde, horário fixo das oficinas.');
  await dlg.getByRole('button', { name: 'Indeferir' }).click();
  await expect(row(page, 'Beatriz Rocha')).toContainText('Indeferida');

  // Aprovar o restante até o limite: as aprovações param em 8.
  for (const nome of ['Lucas Pereira']) await page.getByRole('button', { name: `Aprovar ${nome}` }).click();
  await expect(stats).toContainText(/Vagas restantes\s*2/);
  const pend = page.getByRole('button', { name: /^Aprovar (?!selecionados)/ });
  await pend.first().click();
  await expect(stats).toContainText(/Vagas restantes\s*1/);
  await pend.first().click();
  await expect(stats).toContainText(/Vagas restantes\s*0/);
  await expect(page.getByText('Limite de 8 vagas atingido.')).toBeVisible();
  await expect(pend.first()).toBeDisabled();

  await page.getByRole('button', { name: /^Aprovados/ }).click();
  await expect(page.getByRole('button', { name: /^Aprovados \(8\)/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // O discente vê o resultado.
  await logout(page);
  await login(page, 'discente');
  await page.goto('/#/discente/inscricoes');
  await expect(row(page, 'Robótica nas Escolas Públicas de Cuiabá')).toContainText('Aprovada');
});

test('passo 9: agenda reunião (os alunos são avisados) e homologa a frequência', async ({ page }) => {
  await login(page, 'docente');
  await expect(page).toHaveURL(/docente\/projetos/);
  await page.goto('/#/docente/reunioes');
  await expect(page).toHaveURL(/p-robotica\/reunioes$/);
  // Abre na primeira reunião ainda não homologada (11/03); a de 25/02 já está fechada.
  await expect(page.getByRole('heading', { name: /Homologar frequência · Reunião de 11\/03/ })).toBeVisible();
  await page
    .getByLabel('Reunião', { exact: true })
    .selectOption({ label: '25/02 — Planejamento (homologada)' });
  await expect(page.getByText('Frequência homologada em 26/02/2027')).toBeVisible();
  await expect(page.getByRole('switch')).toHaveCount(0);
  await page.getByLabel('Reunião', { exact: true }).selectOption({ label: '11/03 — Oficina 1 — sensores' });
  await expect(page.getByRole('heading', { name: /Reunião de 11\/03/ })).toBeVisible();
  await expect(page.getByText('0 de 4 presentes')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Marcar todos presentes' }).click();
  await expect(page.getByText('4 de 4 presentes')).toBeVisible();
  await page.getByRole('switch', { name: 'Presença de João Teodoro' }).uncheck();
  await expect(page.getByText('3 de 4 presentes')).toBeVisible();
  await page.getByLabel('Observação sobre João Teodoro').fill('Avisou com antecedência');
  await page.getByRole('button', { name: 'Homologar frequência' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('Frequência da reunião de 11/03 homologada.');
  await expect(page.getByText(/Frequência homologada em/)).toBeVisible();
  await expect(page.getByRole('switch')).toHaveCount(0);

  await page.getByLabel('Pauta').fill('Planejamento da oficina 3');
  await page.getByLabel('Data').fill('2027-03-25');
  await page.getByLabel('Horário').fill('14:00');
  await page.getByLabel('Local ou link').fill('Sala 12 · IC');
  await page.getByRole('button', { name: 'Agendar' }).click();
  await expect(page.locator('ufmt-toast')).toContainText(
    'Reunião agendada. Os participantes foram avisados.',
  );
  const proximas = page.getByRole('region', { name: 'Próximas' });
  await expect(proximas).toContainText('Oficina 2 — sensores');
  await expect(proximas).toContainText('Planejamento da oficina 3');
  await expect(proximas).toContainText('14h · Sala 12 · IC');

  // Data no passado é recusada.
  await page.getByLabel('Pauta').fill('Reunião antiga');
  await page.getByLabel('Data').fill('2027-01-10');
  await page.getByLabel('Local ou link').fill('Sala 1');
  await page.getByRole('button', { name: 'Agendar' }).click();
  await expect(page.getByText('A reunião não pode ser no passado.')).toBeVisible();
});

test('RBAC: docente não gere projeto de outro docente; discente não entra nas telas do docente', async ({
  page,
}) => {
  await login(page, 'docente');
  await expect(page).toHaveURL(/docente\/projetos/);
  await page.goto('/#/docente/projetos/p-blockchain/selecao');
  await expect(page.getByText('Só o docente responsável pode gerir este projeto.')).toBeVisible();
  await logout(page);
  await login(page, 'discente');
  await page.goto('/#/docente/propostas/nova');
  await expect(page).toHaveURL(/#\/403$/);
});
