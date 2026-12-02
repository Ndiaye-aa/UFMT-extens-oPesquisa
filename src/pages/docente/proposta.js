// @ts-check
import { html, raw, escapeHtml } from '../../utils/dom.js';
import { formValues, showErrors, clearErrors, withBusy } from '../../utils/form.js';
import { today } from '../../utils/clock.js';
import { crumb } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { toast } from '../../components/ufmt-toast.js';
import { submitProposal, listMyProjects } from '../../services/docente.service.js';
import { validateProposal, periodosDisponiveis } from '../../services/selection.rules.js';
import { formatHorario, MODALIDADE } from '../../services/labels.js';
import { getSession } from '../../state/session.js';
import { navigate } from '../../router/router.js';

const DIAS = [
  ['SEG', 'Segunda'],
  ['TER', 'Terça'],
  ['QUA', 'Quarta'],
  ['QUI', 'Quinta'],
  ['SEX', 'Sexta'],
  ['SAB', 'Sábado'],
];
const AUTOSAVE_MS = 800;

/** @typedef {{ dia: string, inicio: string, fim: string }} Horario */
/** @typedef {{ etapa: string, periodo: string }} Etapa */

/** Rascunho fica neste navegador; nada sensível. */
const draftKey = () => `ufmt:v2:draft:proposta:${getSession()?.user.id ?? 'anon'}`;
function loadDraft() {
  try {
    return JSON.parse(localStorage.getItem(draftKey()) ?? 'null');
  } catch {
    return null;
  }
}

const hhmm = (/** @type {Date} */ d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** @param {Horario[]} horarios */
const horarioChips = (horarios) =>
  horarios.length
    ? horarios.map(
        (h, i) =>
          html`<button
            type="button"
            class="u-chip u-chip--primary app-chip-btn"
            data-remove-horario="${i}"
            aria-label="Remover horário ${formatHorario(h)}"
          >
            ${formatHorario(h).replace(/^./, (c) => c.toUpperCase())}
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>`,
      )
    : html`<span class="u-muted" style="font-size:13px">Nenhum horário fixo exigido.</span>`;

/** @param {Etapa[]} plano */
const steps = (plano) =>
  plano.map(
    (s, i) =>
      html`<li class="app-step">
        <span class="app-step__n" aria-hidden="true">${i + 1}</span>
        <div class="u-field">
          <label for="etapa-${i}">Atividades da etapa ${i + 1}</label>
          <input
            class="u-input"
            id="etapa-${i}"
            name="etapa-${i}"
            value="${s.etapa}"
            placeholder="Ex.: Capacitação dos bolsistas em Arduino"
          />
        </div>
        <div class="u-field">
          <label for="periodo-${i}">Período</label>
          <input
            class="u-input"
            id="periodo-${i}"
            name="periodo-${i}"
            value="${s.periodo}"
            placeholder="mar ou abr–jun"
          />
        </div>
        <button
          type="button"
          class="u-btn u-btn--ghost u-btn--sm app-step__rm"
          data-remove-etapa="${i}"
          aria-label="Remover etapa ${i + 1}"
          ${plano.length === 1 ? html`disabled` : ''}
        >
          <i class="fa-solid fa-trash" aria-hidden="true"></i>
        </button>
      </li>`,
  );

/** Valores iniciais: rascunho salvo ou padrões. */
async function initial() {
  const draft = loadDraft();
  if (draft) return { ...draft, restored: true };
  const mine = await listMyProjects().catch(() => []);
  return {
    restored: false,
    savedAt: null,
    values: {
      titulo: '',
      modalidade: 'EXTENSAO',
      periodo: periodosDisponiveis()[0],
      unidade: mine[0]?.unidade ?? '',
      bloco: mine[0]?.bloco ?? '',
      descricao: '',
      objetivos: '',
      vagas: '',
      cargaHoraria: '',
      inscricoesInicio: today(),
      inscricoesFim: '',
      semestreMin: '1',
      coeficienteMin: '0',
    },
    horarios: /** @type {Horario[]} */ ([]),
    plano: /** @type {Etapa[]} */ ([{ etapa: '', periodo: '' }]),
  };
}

/** @type {Awaited<ReturnType<typeof initial>> | null} */
let state = null;

export async function render() {
  state = await initial();
  const v = state.values;
  /** @param {string} name @param {string} label @param {string} [type] @param {string} [extra] */
  const input = (name, label, type = 'text', extra = '') =>
    html`<div class="u-field">
      <label for="${name}">${label}</label
      ><input
        class="u-input"
        id="${name}"
        name="${name}"
        type="${type}"
        value="${v[name] ?? ''}"
        ${raw(extra)}
      />
    </div>`;
  return html`${crumb([{ label: 'Nova proposta' }])}
    <div class="u-toolbar">
      <h1 class="u-h2" style="margin:0">Nova proposta de projeto</h1>
      <span class="u-chip u-chip--neutral" data-region="saved" aria-live="polite"
        >${state.savedAt ? `Rascunho salvo às ${hhmm(new Date(state.savedAt))}` : 'Rascunho não salvo'}</span
      >
    </div>
    ${state.restored ? alert('info', html`Continuamos de onde você parou. <button type="button" class="app-link-btn" data-action="discard-draft">Começar do zero</button>`) : ''}
    <form class="u-main" data-form="proposta" novalidate>
      <section class="u-card" aria-labelledby="s1">
        <h2 class="u-h3" id="s1">1. Identificação</h2>
        <div class="u-grid app-grid-ident">
          <div class="u-field app-span-2">
            <label for="titulo">Título</label
            ><input class="u-input" id="titulo" name="titulo" value="${v.titulo}" maxlength="120" />
          </div>
          <div class="u-field">
            <label for="modalidade">Modalidade</label>
            <select class="u-select" id="modalidade" name="modalidade">
              ${Object.entries(MODALIDADE).map(([k, m]) => html`<option value="${k}" ${v.modalidade === k ? html`selected` : ''}>${m.label}</option>`)}
            </select>
          </div>
          <div class="u-field">
            <label for="periodo">Período letivo</label>
            <select class="u-select" id="periodo" name="periodo">
              ${periodosDisponiveis().map((p) => html`<option ${v.periodo === p ? html`selected` : ''}>${p}</option>`)}
            </select>
          </div>
          <div class="u-field app-span-2">
            <label for="unidade">Unidade acadêmica</label
            ><input
              class="u-input"
              id="unidade"
              name="unidade"
              value="${v.unidade}"
              placeholder="Ex.: Instituto de Computação"
            />
          </div>
          <div class="u-field app-span-2">
            <label for="bloco">Bloco (opcional)</label
            ><input class="u-input" id="bloco" name="bloco" value="${v.bloco}" placeholder="Ex.: IC-2" />
          </div>
          <div class="u-field app-span-4">
            <label for="descricao">Descrição</label
            ><textarea
              class="u-textarea"
              id="descricao"
              name="descricao"
              placeholder="O que o projeto faz, para quem e onde."
            >
${v.descricao}</textarea>
          </div>
          <div class="u-field app-span-4">
            <label for="objetivos">Objetivos (um por linha)</label
            ><textarea class="u-textarea" id="objetivos" name="objetivos">${v.objetivos}</textarea>
          </div>
        </div>
      </section>
      <div class="u-grid u-grid--2" style="align-items:start">
        <section class="u-card" aria-labelledby="s2">
          <h2 class="u-h3" id="s2">2. Vagas e carga horária</h2>
          <div class="u-grid u-grid--2" style="gap:12px">
            ${input('vagas', 'Número de vagas', 'number', 'min="1" max="200" inputmode="numeric"')}
            ${input('cargaHoraria', 'Carga horária total (h)', 'number', 'min="1" inputmode="numeric"')}
            ${input('inscricoesInicio', 'Início das inscrições', 'date')}
            ${input('inscricoesFim', 'Fim das inscrições', 'date')}
          </div>
        </section>
        <section class="u-card" aria-labelledby="s3">
          <h2 class="u-h3" id="s3">3. Requisitos mínimos</h2>
          <div class="u-grid u-grid--2" style="gap:12px">
            <div class="u-field">
              <label for="semestreMin">Semestre mínimo</label>
              <select class="u-select" id="semestreMin" name="semestreMin">
                ${Array.from({ length: 10 }, (_, i) => String(i + 1)).map((s) => html`<option value="${s}" ${v.semestreMin === s ? html`selected` : ''}>${s === '1' ? 'Sem mínimo' : `${s}º`}</option>`)}
              </select>
            </div>
            <div class="u-field">
              <label for="coeficienteMin">Coeficiente mínimo</label
              ><input
                class="u-input"
                id="coeficienteMin"
                name="coeficienteMin"
                inputmode="decimal"
                value="${String(v.coeficienteMin).replace('.', ',')}"
              /><span class="u-help">0 para não exigir.</span>
            </div>
            <fieldset class="app-span-2 app-fieldset" data-region="horarios">
              <legend class="u-field-legend">Disponibilidade exigida</legend>
              <div class="app-chips" data-region="horario-chips" style="margin:0 0 8px">
                ${horarioChips(state.horarios)}
              </div>
              <div class="app-add-horario">
                <div class="u-field">
                  <label for="h-dia">Dia</label
                  ><select class="u-select" id="h-dia">
                    ${DIAS.map(([k, l]) => html`<option value="${k}">${l}</option>`)}
                  </select>
                </div>
                <div class="u-field">
                  <label for="h-ini">Início</label
                  ><input class="u-input" id="h-ini" type="time" value="14:00" />
                </div>
                <div class="u-field">
                  <label for="h-fim">Fim</label><input class="u-input" id="h-fim" type="time" value="16:00" />
                </div>
                <button type="button" class="u-btn u-btn--ghost u-btn--sm" data-action="add-horario">
                  <i class="fa-solid fa-plus" aria-hidden="true"></i>Adicionar horário
                </button>
              </div>
            </fieldset>
          </div>
        </section>
      </div>
      <section class="u-card" aria-labelledby="s4" data-region="plano">
        <h2 class="u-h3" id="s4">4. Plano de trabalho</h2>
        <ol class="app-steps" data-region="steps">
          ${steps(state.plano)}
        </ol>
        <button
          type="button"
          class="u-btn u-btn--ghost u-btn--sm"
          data-action="add-etapa"
          style="margin-top:8px"
        >
          <i class="fa-solid fa-plus" aria-hidden="true"></i>Adicionar etapa
        </button>
      </section>
      <div class="app-form-alert" aria-live="assertive"></div>
      <div class="u-btn-row app-form-actions app-cta-m">
        <button type="button" class="u-btn u-btn--ghost" data-action="save-draft">Salvar rascunho</button>
        <button type="submit" class="u-btn u-btn--primary">
          <i class="fa-solid fa-paper-plane" aria-hidden="true"></i
          ><span class="u-hide-m">Enviar para aprovação da coordenação</span
          ><span class="app-show-m">Enviar</span>
        </button>
      </div>
    </form>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const form = /** @type {HTMLFormElement} */ (root.querySelector('[data-form="proposta"]'));
  const s = /** @type {NonNullable<typeof state>} */ (state);
  const savedChip = /** @type {HTMLElement} */ (root.querySelector('[data-region="saved"]'));
  const alertBox = /** @type {HTMLElement} */ (form.querySelector('.app-form-alert'));
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;

  /** Plano lido dos campos, para não perder o que foi digitado ao adicionar/remover etapa. */
  const readPlano = () =>
    s.plano.map((_, i) => ({
      etapa: /** @type {HTMLInputElement} */ (form.elements.namedItem(`etapa-${i}`))?.value ?? '',
      periodo: /** @type {HTMLInputElement} */ (form.elements.namedItem(`periodo-${i}`))?.value ?? '',
    }));
  const renderSteps = () => {
    /** @type {HTMLElement} */ (root.querySelector('[data-region="steps"]')).innerHTML =
      html`${steps(s.plano)}`.value;
  };
  const renderChips = () => {
    /** @type {HTMLElement} */ (root.querySelector('[data-region="horario-chips"]')).innerHTML =
      html`${horarioChips(s.horarios)}`.value;
  };

  /** Proposta no formato da API. */
  const payload = () => {
    const v = formValues(form);
    return {
      titulo: v.titulo,
      modalidade: v.modalidade,
      periodo: v.periodo,
      unidade: v.unidade,
      bloco: v.bloco,
      descricao: v.descricao,
      objetivos: String(v.objetivos ?? '')
        .split('\n')
        .map((o) => o.trim())
        .filter(Boolean),
      vagas: v.vagas === '' ? NaN : Number(v.vagas),
      cargaHoraria: v.cargaHoraria === '' ? NaN : Number(v.cargaHoraria),
      inscricoesInicio: v.inscricoesInicio,
      inscricoesFim: v.inscricoesFim,
      requisitos: {
        semestreMin: Number(v.semestreMin),
        coeficienteMin: v.coeficienteMin === '' ? 0 : Number(String(v.coeficienteMin).replace(',', '.')),
        horarios: s.horarios,
      },
      plano: readPlano(),
    };
  };

  const saveDraft = () => {
    s.plano = readPlano();
    const values = formValues(form);
    const savedAt = new Date().toISOString();
    try {
      localStorage.setItem(
        draftKey(),
        JSON.stringify({ values, horarios: s.horarios, plano: s.plano, savedAt }),
      );
      savedChip.textContent = `Rascunho salvo às ${hhmm(new Date(savedAt))}`;
    } catch {
      savedChip.textContent = 'Não foi possível salvar o rascunho neste navegador';
    }
  };
  const scheduleSave = () => {
    clearTimeout(timer);
    timer = setTimeout(saveDraft, AUTOSAVE_MS);
  };

  /** Erros de campos que não são <input> (horários, plano) vão para a própria seção. @param {Record<string, string>} fields */
  const showAll = (fields) => {
    root.querySelectorAll('.app-section-error').forEach((el) => el.remove());
    const { horarios, plano, ...rest } = fields;
    for (const [region, msg] of Object.entries({ horarios, plano })) {
      if (!msg) continue;
      root
        .querySelector(`[data-region="${region}"]`)
        ?.insertAdjacentHTML(
          'beforeend',
          `<span class="u-error-text app-section-error" role="alert"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>${escapeHtml(msg)}</span>`,
        );
    }
    if (Object.keys(rest).length) showErrors(form, rest);
    else clearErrors(form);
  };

  const onClick = (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-action], [data-remove-horario], [data-remove-etapa]')
    );
    if (!el || !root.contains(el)) return;
    if (el.dataset.action === 'add-horario') {
      const dia = /** @type {HTMLSelectElement} */ (root.querySelector('#h-dia')).value;
      const inicio = /** @type {HTMLInputElement} */ (root.querySelector('#h-ini')).value;
      const fim = /** @type {HTMLInputElement} */ (root.querySelector('#h-fim')).value;
      if (!inicio || !fim || fim <= inicio)
        return showAll({ horarios: 'O fim precisa ser depois do início.' });
      if (s.horarios.some((h) => h.dia === dia && h.inicio === inicio)) return;
      s.horarios.push({ dia, inicio, fim });
      root.querySelectorAll('.app-section-error').forEach((x) => x.remove());
      renderChips();
      scheduleSave();
    } else if (el.dataset.removeHorario) {
      s.horarios.splice(Number(el.dataset.removeHorario), 1);
      renderChips();
      /** @type {HTMLElement} */ (root.querySelector('[data-action="add-horario"]')).focus();
      scheduleSave();
    } else if (el.dataset.action === 'add-etapa') {
      s.plano = [...readPlano(), { etapa: '', periodo: '' }];
      renderSteps();
      /** @type {HTMLElement} */ (form.elements.namedItem(`etapa-${s.plano.length - 1}`)).focus();
    } else if (el.dataset.removeEtapa) {
      s.plano = readPlano().filter((_, i) => i !== Number(el.dataset.removeEtapa));
      renderSteps();
      /** @type {HTMLElement} */ (root.querySelector('[data-action="add-etapa"]')).focus();
      scheduleSave();
    } else if (el.dataset.action === 'save-draft') {
      clearTimeout(timer);
      saveDraft();
      toast('Rascunho salvo neste navegador.', { variant: 'info' });
    } else if (el.dataset.action === 'discard-draft') {
      localStorage.removeItem(draftKey());
      location.reload();
    }
  };

  form.addEventListener('input', scheduleSave);
  root.addEventListener('click', onClick);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    alertBox.innerHTML = '';
    const data = payload();
    const errors = validateProposal(data);
    if (Object.keys(errors).length) {
      showAll(errors);
      alertBox.innerHTML = alert('danger', 'Confira os campos marcados antes de enviar.').value;
      return;
    }
    showAll({});
    withBusy(/** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]')), async () => {
      try {
        const p = await submitProposal(data);
        clearTimeout(timer);
        localStorage.removeItem(draftKey());
        navigate(`/docente/projetos?enviada=${encodeURIComponent(p.id)}`);
      } catch (/** @type {any} */ err) {
        if (err.fields) showAll(err.fields);
        alertBox.innerHTML = alert('danger', err.message ?? 'Não foi possível enviar a proposta.').value;
      }
    });
  });
  return () => {
    clearTimeout(timer);
    root.removeEventListener('click', onClick);
  };
}
