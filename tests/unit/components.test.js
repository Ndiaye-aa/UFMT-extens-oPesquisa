import { describe, it, expect, vi, beforeAll } from 'vitest';
import { getByRole, getByText, queryByRole } from '@testing-library/dom';
import { dataTable } from '../../src/components/ufmt-data-table.js';
import { alert } from '../../src/components/ufmt-alert.js';
import { openDialog } from '../../src/components/ufmt-dialog.js';
import { toast } from '../../src/components/ufmt-toast.js';
import { chip, crumb, pager, projectCard, situacaoChip, modalidadeChip } from '../../src/components/ui.js';
import { setSession, clearSession } from '../../src/state/session.js';

// jsdom não implementa showModal/close de <dialog>.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

const mount = (safe) => {
  document.body.innerHTML = String(safe);
  return document.body;
};

describe('dataTable', () => {
  const columns = [
    { key: 'nome', label: 'Discente', mobile: 'title' },
    { key: 'coef', label: 'Coeficiente', num: true },
    {
      key: 'status',
      label: 'Situação',
      mobile: 'status',
      render: (r) => chip({ label: r.status, variant: 'success' }),
    },
    { key: 'rga', label: 'RGA', mobile: 'hide' },
  ];
  const rows = [
    { nome: '<Maria>', coef: '8,42', status: 'Aprovada', rga: '1' },
    { nome: 'Thiago', coef: '6,62', status: 'Em análise', rga: '2' },
  ];
  it('tabela com cabeçalhos, números à direita e linha destacada', () => {
    const root = mount(
      dataTable({
        columns,
        rows,
        caption: 'Candidatos',
        highlight: (r) => r.nome === 'Thiago',
        rowKey: (r) => r.rga,
      }),
    );
    const table = getByRole(root, 'table', { name: 'Candidatos' });
    expect([...table.querySelectorAll('th')].map((t) => t.textContent)).toEqual([
      'Discente',
      'Coeficiente',
      'Situação',
      'RGA',
    ]);
    expect(table.querySelector('td.u-num').textContent).toBe('8,42');
    expect(table.querySelector('tr.is-hl').dataset.key).toBe('2');
    expect(table.innerHTML).toContain('&lt;Maria&gt;');
  });
  it('vira cartões no celular: título, status no topo e sem colunas ocultas', () => {
    const root = mount(dataTable({ columns, rows, caption: 'Candidatos' }));
    const items = root.querySelectorAll('.u-mlist .u-mitem');
    expect(items).toHaveLength(2);
    expect(items[1].querySelector('.u-mitem__title').textContent).toBe('Thiago');
    expect(items[1].querySelector('.u-chip').textContent).toContain('Em análise');
    expect(items[1].textContent).not.toContain('RGA');
  });
  it('estado vazio', () => {
    expect(String(dataTable({ columns, rows: [], empty: 'Ninguém inscrito.' }))).toContain(
      'Ninguém inscrito.',
    );
  });
  it('<ufmt-data-table> renderiza pela propriedade spec', () => {
    document.body.innerHTML = '<ufmt-data-table></ufmt-data-table>';
    const el = document.querySelector('ufmt-data-table');
    el.spec = { columns, rows, caption: 'X' };
    expect(el.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(el.spec.rows).toBe(rows);
  });
});

describe('alertas', () => {
  it('danger é role=alert; demais são status com ícone', () => {
    const root = mount(alert('danger', 'Falhou <x>'));
    expect(getByRole(root, 'alert').textContent).toContain('Falhou <x>');
    expect(
      mount(alert('warning', 'Prazo', { icon: 'fa-calendar' })).querySelector('[role=status] i.fa-calendar'),
    ).toBeTruthy();
  });
  it('<ufmt-alert> embrulha o conteúdo', () => {
    document.body.innerHTML = '<ufmt-alert variant="success"><b>Pronto</b></ufmt-alert>';
    const box = document.querySelector('ufmt-alert .u-alert--success');
    expect(box.querySelector('b').textContent).toBe('Pronto');
    expect(box.querySelector('.fa-circle-check')).toBeTruthy();
  });
});

describe('diálogo', () => {
  it('confirma com motivo obrigatório e devolve o foco', async () => {
    document.body.innerHTML = '<button id="abrir">Indeferir</button>';
    const opener = document.getElementById('abrir');
    opener.focus();
    const p = openDialog({
      title: 'Motivo do indeferimento',
      field: { label: 'Motivo', required: true },
      confirmLabel: 'Indeferir',
      danger: true,
    });
    const dlg = getByRole(document.body, 'dialog', { name: 'Motivo do indeferimento' });
    const textarea = getByRole(dlg, 'textbox', { name: 'Motivo' });
    expect(document.activeElement).toBe(textarea);
    const submit = getByRole(dlg, 'button', { name: 'Indeferir' });
    expect(submit.className).toContain('u-btn--danger');
    dlg.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(textarea.getAttribute('aria-invalid')).toBe('true');
    textarea.value = '  Sem disponibilidade  ';
    dlg.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    dlg.close();
    await expect(p).resolves.toEqual({ confirmed: true, value: 'Sem disponibilidade' });
    expect(queryByRole(document.body, 'dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
  it('cancelar resolve sem confirmar', async () => {
    const p = openDialog({ title: 'Cancelar inscrição?', body: 'Você perde a vaga.' });
    getByText(document.body, 'Cancelar').click();
    await expect(p).resolves.toEqual({ confirmed: false });
  });
});

describe('toast', () => {
  it('anuncia em região aria-live e some sozinho', () => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    toast('Inscrição enviada!');
    const region = document.querySelector('ufmt-toast');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toContain('Inscrição enviada!');
    toast('Outra', { variant: 'danger', timeout: 0 });
    expect(document.querySelectorAll('ufmt-toast')).toHaveLength(1);
    vi.advanceTimersByTime(5000);
    expect(region.textContent).not.toContain('Inscrição enviada!');
    getByRole(region, 'button', { name: 'Fechar aviso' }).click();
    expect(region.children).toHaveLength(0);
    vi.useRealTimers();
  });
});

describe('peças do DS', () => {
  it('chips sempre com texto; pesquisa usa índigo', () => {
    expect(String(situacaoChip('EM_ANDAMENTO'))).toContain('Em andamento');
    expect(String(situacaoChip('INSCRICOES_ABERTAS', 'Abertas até 15/03'))).toContain('Abertas até 15/03');
    expect(String(situacaoChip('XYZ'))).toContain('XYZ');
    expect(String(modalidadeChip('PESQUISA'))).toContain('app-chip--indigo');
    expect(String(modalidadeChip('OUTRA'))).toContain('OUTRA');
  });
  it('trilha começa no Início do perfil e marca a página atual', () => {
    sessionStorage.clear();
    localStorage.clear();
    let root = mount(crumb([{ label: 'Validar certificado' }]));
    expect(root.querySelectorAll('a')).toHaveLength(0);
    setSession({ user: { id: 'u', nome: 'X', email: 'x@x', role: 'COORDENACAO' }, token: 't' });
    root = mount(crumb([{ label: 'Bolsas', href: '#/coordenacao/bolsas' }, { label: 'Detalhe' }]));
    expect(getByRole(root, 'link', { name: 'Início' }).getAttribute('href')).toBe('#/coordenacao/painel');
    expect(getByRole(root, 'link', { name: 'Bolsas' })).toBeTruthy();
    expect(root.querySelector('[aria-current=page]').textContent).toBe('Detalhe');
    clearSession();
  });
  it('paginação desabilita as pontas e some com 1 página', () => {
    expect(pager({ page: 1, pages: 1 })).toBe('');
    const root = mount(pager({ page: 1, pages: 2 }));
    expect(getByRole(root, 'button', { name: /Anterior/ }).disabled).toBe(true);
    expect(getByRole(root, 'button', { name: /Próxima/ }).dataset.page).toBe('2');
  });
  it('cartão de projeto', () => {
    const p = {
      id: 'p-1',
      titulo: 'Robótica',
      modalidade: 'EXTENSAO',
      situacao: 'INSCRICOES_ABERTAS',
      docente: { nome: 'Prof. Ricardo' },
      unidade: 'IC',
      periodo: '2027/1',
      cargaHoraria: 120,
      vagas: 8,
      vagasRestantes: 4,
      inscricoesFim: '2027-03-15',
    };
    const root = mount(projectCard(p, { href: '#/discente/projetos/p-1' }));
    const card = getByRole(root, 'article', { name: 'Robótica' });
    expect(card.textContent).toContain('4 de 8 vagas · até 15/03');
    expect(getByRole(card, 'link', { name: /Ver detalhes/ }).getAttribute('href')).toBe(
      '#/discente/projetos/p-1',
    );
    expect(mount(projectCard({ ...p, docente: null }, { href: '#' })).textContent).toContain('—');
  });
});
