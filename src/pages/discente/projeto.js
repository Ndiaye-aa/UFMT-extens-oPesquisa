// @ts-check
import { html } from '../../utils/dom.js';
import {
  dateBadge,
  formatDayMonth,
  formatHours,
  formatPercent,
  formatTime,
  localDate,
} from '../../utils/format.js';
import { chip, crumb, modalidadeChip, situacaoChip, stat } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { tabs, bindTabs } from '../../components/tabs.js';
import { getDashboard } from '../../services/acompanhamento.service.js';
import { STATUS_INSCRICAO, STATUS_RELATORIO, TIPO_BOLSA } from '../../services/labels.js';

const PRESENTE = { label: 'Presente', variant: 'success', icon: 'fa-check' };
const FALTA = { label: 'Falta', variant: 'danger', icon: 'fa-xmark' };

/** @param {any[]} list */
const timeline = (list) =>
  list.length
    ? html`<ul class="u-timeline">
        ${list.map((m) => {
          const b = dateBadge(localDate(m.inicio));
          return html`<li>
            <div class="u-date" aria-hidden="true">${b.month}<b>${b.day}</b></div>
            <div>
              <b>${m.pauta}</b>
              <div class="u-help">
                <span class="app-sr-only">${formatDayMonth(localDate(m.inicio))}, </span
                >${formatTime(m.inicio)} · ${m.local}
              </div>
            </div>
            ${chip({ label: 'Agendada', variant: 'primary' })}
          </li>`;
        })}
      </ul>`
    : html`<p class="u-muted" style="margin:0">Nenhuma reunião agendada.</p>`;

/** @param {any[]} historico */
const frequencia = (historico) =>
  dataTable({
    caption: 'Histórico de frequência',
    empty: 'Nenhuma reunião com frequência homologada ainda.',
    columns: [
      { key: 'data', label: 'Data', render: (h) => formatDayMonth(localDate(h.inicio)) },
      { key: 'pauta', label: 'Tema', mobile: 'title' },
      {
        key: 'presenca',
        label: 'Presença',
        mobile: 'status',
        render: (h) => chip(h.presente ? PRESENTE : FALTA),
      },
      { key: 'horas', label: 'Horas', num: true, render: (h) => formatHours(h.horas) },
    ],
    rows: historico,
  });

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  let d;
  try {
    d = await getDashboard(ctx.params.id);
  } catch (/** @type {any} */ err) {
    if (err.status !== 404) throw err;
    return html`<h1 class="u-h2">Painel do projeto</h1>
      ${alert('info', err.message)}<a href="#/discente/meus-projetos">Ver meus projetos</a>`;
  }
  const p = d.project;
  const ativo = d.inscricao.status === 'APROVADA';
  return html`${crumb([{ label: 'Meus projetos', href: '#/discente/meus-projetos' }, { label: p.titulo }])}
    <a class="app-back app-show-m" href="#/discente/meus-projetos"
      ><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> Meus projetos</a
    >
    <div class="u-toolbar app-dash-head">
      <div>
        <div class="u-project__top">${modalidadeChip(p.modalidade)}${situacaoChip(p.situacao)}</div>
        <h1 class="app-detail-title">${p.titulo}</h1>
      </div>
      <div class="u-btn-row">
        ${d.bolsa ? chip({ label: `Bolsista ${TIPO_BOLSA[d.bolsa.tipo]}`, variant: 'success', icon: 'fa-hand-holding-dollar' }) : ''}
        ${chip(STATUS_INSCRICAO[d.inscricao.status], d.inscricao.status === 'APROVADA' ? 'Inscrição aprovada' : undefined)}
      </div>
    </div>
    ${
      d.inscricao.status === 'DESLIGADA'
        ? alert(
            'danger',
            html`<b>Seu vínculo com o projeto foi encerrado.</b> Justificativa: ${d.inscricao.motivo}`,
          )
        : d.inscricao.status === 'CONCLUIDA'
          ? alert(
              'success',
              html`Projeto concluído. Veja seu certificado em
                <a href="#/discente/certificados">Certificados</a>.`,
            )
          : ''
    }
    ${
      ativo && d.alertas.length
        ? html`<div class="u-alert u-alert--warning" role="status">
            <i class="fa-solid fa-bell" aria-hidden="true"></i>
            <div>
              ${d.alertas.map((/** @type {any} */ a, /** @type {number} */ i) => html`${i ? ' ' : ''}${a.texto}`)}
              Você também recebe estes avisos por e-mail.
            </div>
          </div>`
        : ''
    }
    <div class="u-grid u-grid--4 app-stats">
      <div class="u-stat">
        <div class="u-stat__label">Frequência</div>
        <div class="u-stat__value">${d.frequencia === null ? '—' : formatPercent(d.frequencia)}</div>
        ${d.frequencia === null ? '' : html`<div class="u-progress" role="progressbar" aria-label="Frequência" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(d.frequencia * 100)}"><span style="width:${Math.round(d.frequencia * 100)}%"></span></div>`}
      </div>
      ${stat('Horas cumpridas', formatHours(d.horasCumpridas))}
      ${stat('Reuniões', `${d.reunioes.presentes} / ${d.reunioes.homologadas}`)}
      ${stat('Próxima entrega', d.proximaEntrega ? formatDayMonth(d.proximaEntrega) : '—')}
    </div>
    <section class="u-card" style="padding:0" aria-label="Detalhes do projeto">
      ${tabs(
        'painel',
        [
          {
            key: 'plano',
            label: 'Plano de trabalho',
            panel: dataTable({
              caption: 'Plano de trabalho',
              columns: [
                { key: 'etapa', label: 'Etapa', mobile: 'title' },
                { key: 'periodo', label: 'Período' },
              ],
              rows: p.plano,
            }),
          },
          {
            key: 'reunioes',
            label: 'Reuniões',
            panel: html`<div class="app-dash-split">
              <div>
                <h2 class="u-h3">Próximas reuniões</h2>
                ${timeline(d.proximasReunioes)}
              </div>
              <div>
                <h2 class="u-h3">Histórico de frequência</h2>
                ${frequencia(d.historico.slice(0, 5))}
              </div>
            </div>`,
          },
          { key: 'frequencia', label: 'Minha frequência', panel: frequencia(d.historico) },
          {
            key: 'documentos',
            label: 'Documentos',
            panel: dataTable({
              caption: 'Relatórios do projeto',
              empty: 'Nenhum relatório exigido ainda.',
              columns: [
                { key: 'titulo', label: 'Relatório', mobile: 'title' },
                { key: 'prazo', label: 'Prazo', render: (r) => formatDayMonth(r.prazo) },
                {
                  key: 'status',
                  label: 'Situação',
                  mobile: 'status',
                  render: (r) => chip(STATUS_RELATORIO[r.statusExibido]),
                },
              ],
              rows: d.relatorios,
            }),
          },
        ],
        'reunioes',
      )}
    </section>`;
}

/** @param {HTMLElement} root */
export const mount = (root) => bindTabs(root);
