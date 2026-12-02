// @ts-check
import { html } from '../../utils/dom.js';
import { formatHours } from '../../utils/format.js';
import { crumb, stat } from '../../components/ui.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { toast } from '../../components/ufmt-toast.js';
import { listHours } from '../../services/coordenacao.service.js';
import { toCsv } from '../../services/coordenacao.rules.js';

/** @param {any} data */
const table = (data) =>
  dataTable({
    caption: 'Horas de extensão por aluno',
    empty: 'Nenhum aluno encontrado.',
    rowKey: (r) => r.userId,
    columns: [
      {
        key: 'nome',
        label: 'Discente',
        mobile: 'title',
        render: (r) =>
          html`${r.nome}
            <div class="u-help">${r.rga ?? '—'}</div>`,
      },
      { key: 'extensao', label: 'Extensão', num: true, render: (r) => formatHours(r.extensao) },
      { key: 'pesquisa', label: 'Pesquisa', num: true, render: (r) => formatHours(r.pesquisa) },
      { key: 'emCurso', label: 'Em curso', num: true, render: (r) => formatHours(r.emCurso) },
      {
        key: 'total',
        label: 'Total certificado',
        num: true,
        mobile: 'status',
        render: (r) => html`<b>${formatHours(r.total)}</b>`,
      },
    ],
    rows: data.alunos,
  });

/** @type {any} */
let data = null;

/** Horas de extensão (RF25): certificadas por modalidade + horas em curso ainda não certificadas. */
export async function render() {
  data = await listHours();
  return html`${crumb([{ label: 'Horas de extensão' }])}
    <div class="u-toolbar">
      <h1 class="u-h2" style="margin:0">Horas de extensão</h1>
      <button type="button" class="u-btn u-btn--secondary" data-action="csv">
        <i class="fa-solid fa-file-csv" aria-hidden="true"></i>Baixar CSV
      </button>
    </div>
    <div class="u-grid u-grid--3 app-stats" data-region="totais">
      ${stat('Horas de extensão certificadas', formatHours(data.totais.extensao))}
      ${stat('Horas de pesquisa certificadas', formatHours(data.totais.pesquisa))}
      ${stat('Horas em curso', formatHours(data.totais.emCurso))}
    </div>
    <form class="u-card" role="search" data-form="busca">
      <div class="u-field">
        <label for="q">Buscar por nome ou RGA</label>
        <div class="u-search">
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i
          ><input class="u-input" id="q" name="q" type="search" autocomplete="off" />
        </div>
      </div>
    </form>
    <p class="u-help" style="margin:0">
      Horas certificadas entram aqui automaticamente quando o certificado é emitido. "Em curso" são presenças
      homologadas em projetos ainda ativos.
    </p>
    <section data-region="table" aria-label="Horas por aluno">${table(data)}</section>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const region = /** @type {HTMLElement} */ (root.querySelector('[data-region="table"]'));
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let req = 0;
  root.querySelector('[data-form="busca"]')?.addEventListener('submit', (ev) => ev.preventDefault());
  root.querySelector('#q')?.addEventListener('input', (ev) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const id = ++req;
      const res = await listHours({ q: /** @type {HTMLInputElement} */ (ev.target).value });
      if (id !== req) return;
      data = res;
      region.innerHTML = table(res).value;
    }, 300);
  });
  root.querySelector('[data-action="csv"]')?.addEventListener('click', () => {
    const csv = toCsv(
      ['Discente', 'RGA', 'Curso', 'Extensão (h)', 'Pesquisa (h)', 'Em curso (h)', 'Total certificado (h)'],
      data.alunos.map((/** @type {any} */ r) => [
        r.nome,
        r.rga,
        r.curso,
        r.extensao,
        r.pesquisa,
        r.emCurso,
        r.total,
      ]),
    );
    // BOM para o Excel reconhecer acentos.
    const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'horas-de-extensao.csv' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Planilha de horas baixada.');
  });
  return () => clearTimeout(timer);
}
