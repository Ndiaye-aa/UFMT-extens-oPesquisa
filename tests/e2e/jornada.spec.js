import { test, expect } from '@playwright/test';
import { freshStart, login, isMobileViewport, openSection } from './helpers.js';

/**
 * A jornada de 12 passos do protótipo, de ponta a ponta, trocando de perfil como na apresentação.
 * Docente propõe → coordenação aprova → discente se inscreve → docente seleciona e registra frequência
 * → discente acompanha → certificado → horas no painel da coordenação.
 */
test.describe.configure({ mode: 'serial' });

const switchTo = async (page, who) => {
  await page.evaluate(() => {
    sessionStorage.clear();
    localStorage.removeItem('ufmt:v2:session');
  });
  await login(page, who);
};
const row = (page, text) =>
  isMobileViewport(page)
    ? page.locator('.u-mitem').filter({ hasText: text })
    : page.getByRole('row').filter({ hasText: text });

test('jornada completa: da proposta ao certificado e às horas no painel', async ({ page }) => {
  test.setTimeout(120_000);
  await freshStart(page);
  const TITULO = 'Robótica Avançada nas Escolas Públicas';

  // Passo 1: docente entra com CPF e senha e cai no painel do perfil.
  await login(page, 'docente');
  await expect(page).toHaveURL(/#\/docente\/projetos$/);

  // Passo 2: cadastra a proposta e envia para a coordenação.
  await page.goto('/#/docente/propostas/nova');
  await page.getByLabel('Título').fill(TITULO);
  await page
    .getByLabel('Descrição', { exact: true })
    .fill('Oficinas de robótica com competições entre escolas estaduais de Cuiabá.');
  await page.getByLabel('Número de vagas').fill('8');
  await page.getByLabel('Carga horária total (h)').fill('120');
  await page.getByLabel('Fim das inscrições').fill('2027-03-15');
  await page.getByLabel('Semestre mínimo').selectOption('3');
  await page.getByLabel('Coeficiente mínimo').fill('6,0');
  await page.getByLabel('Dia', { exact: true }).selectOption('QUI');
  await page.getByRole('button', { name: 'Adicionar horário' }).click();
  await page.getByLabel('Atividades da etapa 1').fill('Capacitação dos bolsistas em Arduino');
  await page.locator('#periodo-0').fill('mar');
  await page.getByRole('button', { name: /Enviar/ }).click();
  await expect(page.getByText('Proposta enviada.')).toBeVisible();

  // Passo 3: a coordenação recebe a proposta no painel e aprova.
  await switchTo(page, 'coordenacao');
  await expect(
    page.getByText(`Nova proposta recebida: ${TITULO}, de Prof. Dr. Ricardo Lima, aguarda aprovação.`),
  ).toBeVisible();
  await expect(page.locator('.app-stats')).toContainText(/Propostas aguardando\s*4/);
  await page.getByRole('button', { name: `Aprovar ${TITULO}` }).click();
  await expect(page.locator('ufmt-toast')).toContainText(`Proposta aprovada: ${TITULO}.`);

  // Passo 4: o discente entra no sistema e vai do Início ao catálogo.
  await switchTo(page, 'discente');
  await expect(page).toHaveURL(/#\/discente\/inicio$/);
  await openSection(page, 'Catálogo de projetos', 'Catálogo');

  // Passo 5: busca e filtra os projetos abertos.
  await page.getByRole('searchbox').fill('robotica avancada');
  const card = page.getByRole('article', { name: TITULO });
  await expect(card).toContainText('8 de 8 vagas · até 15/03');
  await card.getByRole('link', { name: /Ver detalhes/ }).click();

  // Passo 6: o sistema confere os requisitos e preenche os dados; ele só confirma.
  await expect(page.getByRole('region', { name: 'Requisitos mínimos' })).toContainText('(você: 6,62)');
  await expect(page.getByLabel('RGA')).toHaveValue('202511310001');
  if (isMobileViewport(page))
    await page.locator('.app-cta-m').getByRole('button', { name: 'Inscrever-se' }).click();
  else await page.getByRole('button', { name: 'Confirmar inscrição' }).click();

  // Passo 7: a inscrição fica Em análise.
  await expect(page.getByText('Inscrição enviada!')).toBeVisible();
  await expect(row(page, TITULO)).toContainText('Em análise');

  // Passo 8: o docente compara os candidatos e aprova Thiago dentro do limite de vagas.
  await switchTo(page, 'docente');
  await page.goto('/#/docente/projetos');
  await page.getByRole('article', { name: TITULO }).getByRole('link', { name: 'Seleção' }).click();
  await expect(row(page, 'Thiago Moreira Teles')).toContainText('3/3');
  await page.getByRole('button', { name: 'Aprovar Thiago Moreira Teles' }).click();
  await expect(
    page.getByRole('main').getByText(/Inscrição de Thiago Moreira Teles aprovada\. O discente foi avisado/),
  ).toBeVisible();

  // Passo 9: agenda reunião (os alunos são avisados) e homologa a frequência.
  await page.getByRole('main').getByRole('link', { name: 'Reuniões e frequência' }).click();
  await page.getByLabel('Pauta').fill('Capacitação Arduino');
  await page.getByLabel('Data').fill('2027-03-02');
  await page.getByLabel('Local ou link').fill('Sala 12 · IC');
  await page.getByRole('button', { name: 'Agendar' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('Os participantes foram avisados.');
  await page.getByRole('switch', { name: 'Presença de Thiago Moreira Teles' }).check();
  await page.getByRole('button', { name: 'Homologar frequência' }).click();
  await expect(page.getByText(/Frequência homologada em/)).toBeVisible();

  // Passo 10: o discente vê reuniões, frequência e prazos, com alertas no painel.
  await switchTo(page, 'discente');
  await page.goto('/#/discente/meus-projetos');
  await page.getByRole('article', { name: TITULO }).getByRole('link', { name: 'Abrir painel' }).click();
  await expect(page.locator('.app-stats')).toContainText(/Frequência\s*100%/);
  await expect(page.locator('.app-stats')).toContainText(/Horas cumpridas\s*4 h/);
  await page.goto('/#/discente/avisos');
  await expect(page.getByText(`Sua inscrição em ${TITULO} foi aprovada.`)).toBeVisible();

  // Passo 11: ao fim do projeto, o certificado em PDF sai sozinho, com as horas e o código verificador.
  await switchTo(page, 'docente');
  await page.goto('/#/docente/projetos');
  await page.getByRole('article', { name: TITULO }).getByRole('link', { name: 'Relatórios' }).click();
  await page.getByRole('button', { name: 'Submeter Final de atividades' }).click();
  await page.getByLabel('Resumo das atividades').fill('Projeto concluído com a mostra final nas escolas.');
  await page.getByRole('button', { name: 'Enviar relatório' }).click();
  await page.getByRole('button', { name: 'Concluir e emitir certificados' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Concluir e emitir certificados' }).click();
  await expect(page.locator('ufmt-toast')).toContainText('1 certificado emitido');

  await switchTo(page, 'discente');
  await page.goto('/#/discente/certificados');
  await expect(page.locator('.app-total')).toContainText('146 h');
  const item = page.locator('.u-mitem').filter({ hasText: TITULO });
  await expect(item).toContainText(/UFMT-EXT-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}/);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    item.getByRole('button', { name: /Baixar PDF/ }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^certificado-robotica-avancada/);

  // Passo 12: a coordenação vê as horas de cada aluno e os alertas já atualizados.
  await switchTo(page, 'coordenacao');
  await expect(
    page.getByText(/Certificado emitido: Thiago Moreira Teles, \+120 h de extensão/),
  ).toBeVisible();
  await expect(row(page, 'Thiago Moreira Teles')).toContainText('146 h');
  await expect(
    page.getByRole('alert').filter({ hasText: 'Acúmulo indevido de bolsa detectado' }),
  ).toBeVisible();
});
