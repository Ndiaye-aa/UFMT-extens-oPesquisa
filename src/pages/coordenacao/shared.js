// @ts-check
import { html } from '../../utils/dom.js';
import { formatHours } from '../../utils/format.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { MODALIDADE } from '../../services/labels.js';

/** Chip de bolsas: acúmulo em vermelho, sempre com texto. @param {{ bolsasAtivas: number, acumulo: boolean }} s */
export const bolsasChip = (s) =>
  s.acumulo
    ? html`<span class="u-chip u-chip--danger"
        ><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>${s.bolsasAtivas} ativas ·
        acúmulo</span
      >`
    : s.bolsasAtivas
      ? html`<span class="u-chip u-chip--success"
          >${s.bolsasAtivas} ${s.bolsasAtivas === 1 ? 'ativa' : 'ativas'}</span
        >`
      : html`<span class="u-chip u-chip--neutral">Nenhuma</span>`;

/** Tabela "Alunos e horas" (painel e RF24). @param {any[]} alunos @param {{ detalhado?: boolean }} [opts] */
export const studentsTable = (alunos, { detalhado = false } = {}) =>
  dataTable({
    caption: 'Alunos e horas de extensão',
    empty: 'Nenhum aluno encontrado.',
    rowKey: (s) => s.userId,
    columns: [
      {
        key: 'nome',
        label: 'Discente',
        mobile: 'title',
        render: (s) =>
          html`${s.nome}
            <div class="u-help">${s.rga ?? '—'}</div>`,
      },
      ...(detalhado
        ? [
            /** @type {import('../../components/ufmt-data-table.js').Column} */ ({
              key: 'curso',
              label: 'Curso',
              render: (s) => s.curso ?? '—',
            }),
            /** @type {import('../../components/ufmt-data-table.js').Column} */ ({
              key: 'lista',
              label: 'Projetos',
              render: (s) =>
                s.projetos.length
                  ? html`<ul class="app-plain-list app-compact">
                      ${s.projetos.map((/** @type {any} */ p) => html`<li>${p.titulo}${p.status === 'APROVADA' ? '' : html` <span class="u-help">(${p.status === 'CONCLUIDA' ? 'concluído' : 'desligado'})</span>`}</li>`)}
                    </ul>`
                  : '—',
            }),
          ]
        : [
            /** @type {import('../../components/ufmt-data-table.js').Column} */ ({
              key: 'projetos',
              label: 'Projetos',
              num: true,
              render: (s) => s.projetosAtivos,
            }),
          ]),
      { key: 'horas', label: 'Horas', num: true, render: (s) => formatHours(s.horas.total) },
      { key: 'bolsas', label: 'Bolsas', mobile: 'status', render: bolsasChip },
    ],
    rows: alunos,
  });

/** "Extensão · Prof. Ricardo Lima" @param {any} p */
export const proposalMeta = (p) =>
  `${MODALIDADE[p.modalidade]?.label ?? p.modalidade} · ${p.docente?.nome ?? '—'}`;
