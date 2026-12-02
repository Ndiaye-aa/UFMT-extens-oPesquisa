// @ts-check
import { html } from '../../utils/dom.js';
import { formatDate, formatDayMonth } from '../../utils/format.js';
import { formValues, showErrors, clearErrors, withBusy } from '../../utils/form.js';
import { chip, crumb } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { openDialog } from '../../components/ufmt-dialog.js';
import { toast } from '../../components/ufmt-toast.js';
import { getProject } from '../../services/projects.service.js';
import { getCandidates } from '../../services/docente.service.js';
import {
  listReports,
  submitReport,
  terminate,
  concludeProject,
} from '../../services/acompanhamento.service.js';
import { STATUS_RELATORIO } from '../../services/labels.js';
import { MOTIVO_MIN } from '../../services/selection.rules.js';
import { plural } from '../../utils/text.js';

/** @typedef {{ project: any, reports: any[], participantes: any[], editing: string | null }} View */
/** @type {View | null} */
let view = null;

/** @param {View} v */
function body(v) {
  const { project, reports, participantes } = v;
  const pendente = reports.find((r) => ['PENDENTE', 'ATRASADO'].includes(r.statusExibido));
  const final = reports.find((r) => r.tipo === 'FINAL');
  const podeConcluir = ['INSCRICOES_ABERTAS', 'EM_ANDAMENTO'].includes(project.situacao);
  const finalOk = final && ['ENVIADO', 'ACEITO'].includes(final.status);
  const editing = reports.find((r) => r.id === v.editing);
  return html`${
      pendente
        ? alert(
            pendente.statusExibido === 'ATRASADO' ? 'danger' : 'warning',
            html`<b>A coordenação solicitou</b> o relatório ${pendente.titulo.toLowerCase()} até
              ${formatDayMonth(pendente.prazo)}${pendente.statusExibido === 'ATRASADO' ? ' — o prazo já passou' : ''}.`,
          )
        : ''
    }
    ${project.situacao === 'ENCERRADO' ? alert('success', `Projeto concluído em ${formatDate(project.encerradoEm)}. Os certificados foram emitidos.`) : ''}
    <div class="u-grid u-grid--2" style="align-items:start">
      <section class="u-card" aria-labelledby="rel-t">
        <h2 class="u-h3" id="rel-t">Relatórios</h2>
        ${dataTable({
          caption: 'Relatórios do projeto',
          empty: 'A coordenação ainda não exigiu relatórios.',
          columns: [
            { key: 'titulo', label: 'Relatório', mobile: 'title' },
            { key: 'prazo', label: 'Prazo', render: (r) => formatDayMonth(r.prazo) },
            {
              key: 'status',
              label: 'Status',
              mobile: 'status',
              render: (r) => chip(STATUS_RELATORIO[r.statusExibido]),
            },
            {
              key: 'acao',
              label: 'Ação',
              render: (r) =>
                ['PENDENTE'].includes(r.status) && project.situacao !== 'ENCERRADO'
                  ? html`<button
                      type="button"
                      class="u-btn u-btn--primary u-btn--sm"
                      data-submit="${r.id}"
                      aria-label="Submeter ${r.titulo}"
                    >
                      Submeter
                    </button>`
                  : r.enviadoEm
                    ? html`<span class="u-help">Enviado em ${formatDate(r.enviadoEm)}</span>`
                    : '',
            },
          ],
          rows: reports,
        })}
        ${
          editing
            ? html`<form
                class="app-stack app-report-form"
                data-form="relatorio"
                novalidate
                aria-labelledby="rf-t"
              >
                <h3 class="u-h3" id="rf-t" tabindex="-1">Submeter: ${editing.titulo}</h3>
                <div class="u-field">
                  <label for="resumo">Resumo das atividades</label>
                  <textarea
                    class="u-textarea"
                    id="resumo"
                    name="resumo"
                    maxlength="2000"
                    placeholder="O que foi feito, resultados e próximos passos."
                  ></textarea>
                </div>
                <div class="u-field">
                  <label for="arquivo">Arquivo (PDF, opcional)</label>
                  <input class="u-input" id="arquivo" name="arquivo" type="file" accept="application/pdf" />
                  <span class="u-help">No modo demonstração só o nome do arquivo é guardado.</span>
                </div>
                <div class="u-btn-row app-form-actions">
                  <button type="button" class="u-btn u-btn--ghost" data-action="cancel-report">
                    Cancelar
                  </button>
                  <button type="submit" class="u-btn u-btn--primary">
                    <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>Enviar relatório
                  </button>
                </div>
              </form>`
            : ''
        }
      </section>
      <section class="u-card" aria-labelledby="concl-t">
        <h2 class="u-h3" id="concl-t">
          <i class="fa-solid fa-flag-checkered u-muted" aria-hidden="true"></i> Concluir projeto
        </h2>
        <p style="margin:0 0 8px">
          Ao concluir, cada participante com frequência de pelo menos 75% recebe o certificado de
          <b>${project.cargaHoraria} horas</b>, com código verificador.
        </p>
        ${
          podeConcluir
            ? html`${finalOk ? '' : html`<p class="u-help" id="concl-req" style="margin:0 0 8px">Disponível depois do envio do relatório final.</p>`}
                <button
                  type="button"
                  class="u-btn u-btn--primary"
                  data-action="conclude"
                  ${finalOk ? '' : html`disabled aria-describedby="concl-req"`}
                >
                  <i class="fa-solid fa-award" aria-hidden="true"></i>Concluir e emitir certificados
                </button>`
            : html`<p class="u-muted" style="margin:0">Este projeto não está em andamento.</p>`
        }
      </section>
    </div>
    ${
      participantes.length && project.situacao !== 'ENCERRADO'
        ? html`<section class="u-card app-danger-card" aria-labelledby="desl-t">
            <h2 class="u-h3" id="desl-t">
              <i class="fa-solid fa-user-minus" aria-hidden="true"></i> Desligar discente
            </h2>
            <form class="app-terminate" data-form="desligar" novalidate>
              <div class="u-field">
                <label for="enrollmentId">Discente</label>
                <select class="u-select" id="enrollmentId" name="enrollmentId">
                  <option value="">Escolha…</option>
                  ${participantes.map((p) => html`<option value="${p.enrollmentId}">${p.nome}</option>`)}
                </select>
              </div>
              <div class="u-field">
                <label for="motivo">Justificativa (obrigatória)</label>
                <input
                  class="u-input"
                  id="motivo"
                  name="motivo"
                  maxlength="300"
                  placeholder="Ex.: quatro faltas consecutivas sem justificativa."
                />
              </div>
              <button type="submit" class="u-btn u-btn--danger">Desligar</button>
            </form>
            <p class="u-help" style="margin:8px 0 0">
              O discente é avisado e vê a justificativa em "Minhas inscrições". A bolsa no projeto, se houver,
              é encerrada.
            </p>
          </section>`
        : ''
    }`;
}

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  let project;
  try {
    project = await getProject(ctx.params.id);
  } catch (/** @type {any} */ err) {
    if (![403, 404].includes(err.status)) throw err;
    return html`<h1 class="u-h2">Relatórios</h1>
      ${alert('danger', err.message)}`;
  }
  let reports;
  try {
    reports = await listReports(ctx.params.id);
  } catch (/** @type {any} */ err) {
    if (err.status !== 403) throw err;
    return html`<h1 class="u-h2">Relatórios</h1>
      ${alert('danger', err.message)}`;
  }
  const { candidates } = await getCandidates(ctx.params.id);
  view = {
    project,
    reports,
    participantes: candidates.filter((/** @type {any} */ c) => c.status === 'APROVADA'),
    editing: null,
  };
  return html`${crumb([{ label: project.titulo, href: '#/docente/projetos' }, { label: 'Relatórios' }])}
    <h1 class="u-h2" style="margin:0" tabindex="-1">Relatórios e desligamento · ${project.titulo}</h1>
    <div class="u-main" data-region="body">${body(view)}</div>`;
}

/** @param {HTMLElement} root @param {import('../../router/router.js').RouteCtx} ctx */
export function mount(root, ctx) {
  if (!view) return;
  const v = view;
  const region = /** @type {HTMLElement | null} */ (root.querySelector('[data-region="body"]'));
  if (!region) return;
  const paint = () => {
    region.innerHTML = body(v).value;
  };
  const reload = async () => {
    v.project = await getProject(ctx.params.id);
    v.reports = await listReports(ctx.params.id);
    v.participantes = (await getCandidates(ctx.params.id)).candidates.filter(
      (/** @type {any} */ c) => c.status === 'APROVADA',
    );
    paint();
  };

  const onClick = async (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-submit], [data-action]')
    );
    if (!el || !root.contains(el)) return;
    if (el.dataset.submit) {
      v.editing = el.dataset.submit;
      paint();
      /** @type {HTMLElement} */ (region.querySelector('#resumo')).focus();
    } else if (el.dataset.action === 'cancel-report') {
      v.editing = null;
      paint();
    } else if (el.dataset.action === 'conclude') {
      const res = await openDialog({
        title: 'Concluir o projeto?',
        body: html`<p style="margin:0">
          ${plural(v.participantes.length, 'participante será avaliado', 'participantes serão avaliados')}
          para o certificado. Inscrições ainda em análise serão encerradas. Depois disso o projeto não recebe
          mais reuniões nem relatórios.
        </p>`,
        confirmLabel: 'Concluir e emitir certificados',
      });
      if (!res.confirmed) return;
      try {
        const r = await concludeProject(ctx.params.id);
        toast(
          `Projeto concluído. ${plural(r.certificadosEmitidos, 'certificado emitido', 'certificados emitidos')}.`,
        );
        if (r.semCertificado.length)
          toast(`Sem certificado (frequência abaixo de 75%): ${r.semCertificado.join(', ')}.`, {
            variant: 'warning',
            timeout: 10000,
          });
        await reload();
      } catch (/** @type {any} */ err) {
        toast(err.message, { variant: 'danger' });
      }
    }
  };

  const onSubmit = (/** @type {Event} */ ev) => {
    const form = /** @type {HTMLFormElement} */ (ev.target);
    ev.preventDefault();
    if (form.matches('[data-form="relatorio"]')) {
      const resumo = /** @type {HTMLTextAreaElement} */ (form.elements.namedItem('resumo')).value.trim();
      const file = /** @type {HTMLInputElement} */ (form.elements.namedItem('arquivo')).files?.[0];
      if (resumo.length < 20)
        return showErrors(form, { resumo: 'Escreva um resumo com pelo menos 20 caracteres.' });
      if (file && file.type && file.type !== 'application/pdf')
        return showErrors(form, { arquivo: 'Envie um arquivo PDF.' });
      clearErrors(form);
      withBusy(/** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]')), async () => {
        try {
          const r = await submitReport(/** @type {string} */ (v.editing), {
            resumo,
            arquivoNome: file?.name ?? null,
          });
          v.editing = null;
          toast(`Relatório "${r.titulo}" enviado à coordenação.`);
          await reload();
        } catch (/** @type {any} */ err) {
          if (err.fields) return showErrors(form, err.fields);
          toast(err.message, { variant: 'danger' });
        }
      });
    } else if (form.matches('[data-form="desligar"]')) {
      const f = formValues(form);
      /** @type {Record<string, string>} */
      const errors = {};
      if (!f.enrollmentId) errors.enrollmentId = 'Escolha o discente.';
      if ((f.motivo ?? '').trim().length < MOTIVO_MIN)
        errors.motivo = `Escreva a justificativa em pelo menos ${MOTIVO_MIN} caracteres.`;
      if (Object.keys(errors).length) return showErrors(form, errors);
      clearErrors(form);
      const nome = v.participantes.find((p) => p.enrollmentId === f.enrollmentId)?.nome;
      openDialog({
        title: `Desligar ${nome}?`,
        body: html`<p style="margin:0">Justificativa: ${f.motivo}</p>`,
        confirmLabel: 'Desligar',
        danger: true,
      }).then(async (res) => {
        if (!res.confirmed) return;
        try {
          await terminate(f.enrollmentId, f.motivo);
          toast(`${nome}: vínculo encerrado. O discente foi avisado.`);
          await reload();
        } catch (/** @type {any} */ err) {
          if (err.fields) return showErrors(form, err.fields);
          toast(err.message, { variant: 'danger' });
        }
      });
    }
  };
  region.addEventListener('click', onClick);
  region.addEventListener('submit', onSubmit);
}
