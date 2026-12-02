// @ts-check
import { html } from '../../utils/dom.js';
import { dateBadge, formatDate, formatTime, localDate, formatHours } from '../../utils/format.js';
import { today } from '../../utils/clock.js';
import { formValues, showErrors, clearErrors, withBusy } from '../../utils/form.js';
import { crumb, chip } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { toast } from '../../components/ufmt-toast.js';
import { getProject } from '../../services/projects.service.js';
import { listMeetings, scheduleMeeting, getAttendance, homologate } from '../../services/docente.service.js';
import { attendanceSummary } from '../../services/selection.rules.js';

/** @typedef {{ project: any, meetings: any[], selectedId: string | null, attendance: any }} View */
/** @type {View | null} */
let view = null;

const ddmm = (/** @type {string} */ iso) => localDate(iso).slice(5).split('-').reverse().join('/');

/** Reunião que abre na chamada: a primeira ainda não homologada, ou a última homologada. @param {any[]} meetings */
const defaultMeeting = (meetings) =>
  meetings.find((m) => !m.homologadaEm)?.id ?? meetings[meetings.length - 1]?.id ?? null;

/** @param {any[]} meetings */
const upcoming = (meetings) => {
  const next = meetings.filter((m) => !m.homologadaEm && localDate(m.inicio) >= today());
  return next.length
    ? html`<ul class="u-timeline">
        ${next.map((m) => {
          const b = dateBadge(localDate(m.inicio));
          return html`<li>
            <div class="u-date" aria-hidden="true">${b.month}<b>${b.day}</b></div>
            <div>
              <b>${m.pauta}</b>
              <div class="u-help">
                <span class="app-sr-only">${formatDate(localDate(m.inicio))}, </span>${formatTime(m.inicio)} ·
                ${m.local}
              </div>
            </div>
            <span></span>
          </li>`;
        })}
      </ul>`
    : html`<p class="u-muted" style="margin:0">Nenhuma reunião agendada.</p>`;
};

/** @param {View} v */
function attendanceCard(v) {
  if (!v.selectedId || !v.attendance) {
    return html`<section class="u-card app-attendance" aria-labelledby="freq-t">
      <h2 class="u-h3" id="freq-t">Homologar frequência</h2>
      <p class="u-muted" style="margin:0">Agende a primeira reunião para registrar a frequência.</p>
    </section>`;
  }
  const { meeting, rows } = v.attendance;
  const done = !!meeting.homologadaEm;
  const sum = attendanceSummary(rows);
  return html`<section class="u-card app-attendance" aria-labelledby="freq-t">
    <div class="u-toolbar" style="margin-bottom:10px">
      <h2 class="u-h3" id="freq-t" style="margin:0" tabindex="-1">
        Homologar frequência · Reunião de ${ddmm(meeting.inicio)}
      </h2>
      <div class="u-field app-inline-field">
        <label for="reuniao" class="app-sr-only">Reunião</label>
        <select class="u-select" id="reuniao" data-meeting>
          ${v.meetings.map(
            (m) =>
              html`<option value="${m.id}" ${m.id === v.selectedId ? html`selected` : ''}>
                ${ddmm(m.inicio)} — ${m.pauta}${m.homologadaEm ? ' (homologada)' : ''}
              </option>`,
          )}
        </select>
      </div>
    </div>
    ${
      done
        ? alert(
            'success',
            `Frequência homologada em ${formatDate(meeting.homologadaEm)}. Ela não pode mais ser alterada.`,
            { icon: 'fa-stamp' },
          )
        : ''
    }
    <div class="u-mitem__row" style="font-size:13px;margin:8px 0">
      <span class="u-muted" data-region="sum" aria-live="polite"
        >${sum.presentes} de ${sum.total} presentes</span
      >
      ${done || !rows.length ? '' : html`<button type="button" class="app-link-btn" data-action="all-present">Marcar todos presentes</button>`}
    </div>
    ${
      rows.length
        ? html`<form data-form="chamada" novalidate>
            <table class="u-table app-attendance-table">
              <caption class="app-sr-only">
                Chamada da reunião de ${ddmm(meeting.inicio)}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Discente</th>
                  <th scope="col">Presença</th>
                  <th scope="col" class="u-num">Horas</th>
                  <th scope="col">Observação</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(
                  (/** @type {any} */ r) =>
                    html`<tr data-user="${r.userId}" class="${r.presente === false ? 'is-absent' : ''}">
                      <th scope="row" class="app-att-name">${r.nome}</th>
                      <td>
                        ${
                          done
                            ? chip(
                                r.presente
                                  ? { label: 'Presente', variant: 'success', icon: 'fa-check' }
                                  : { label: 'Falta', variant: 'danger', icon: 'fa-xmark' },
                              )
                            : html`<label class="app-switch"
                                ><input
                                  type="checkbox"
                                  role="switch"
                                  name="presente"
                                  value="${r.userId}"
                                  ${r.presente ? html`checked` : ''}
                                />
                                <span class="app-switch__label" aria-hidden="true"
                                  >${r.presente ? 'Presente' : 'Falta'}</span
                                ><span class="app-sr-only">Presença de ${r.nome}</span></label
                              >`
                        }
                      </td>
                      <td class="u-num" data-hours>
                        ${formatHours(done ? r.horas : r.presente ? meeting.duracaoHoras : 0)}
                      </td>
                      <td>
                        ${
                          done
                            ? (r.observacao ?? html`<span class="u-muted">—</span>`)
                            : html`<input
                                class="u-input u-input--sm"
                                name="obs-${r.userId}"
                                aria-label="Observação sobre ${r.nome}"
                                placeholder="Justificativa (opcional)"
                                maxlength="200"
                              />`
                        }
                      </td>
                    </tr>`,
                )}
              </tbody>
            </table>
            ${
              done
                ? ''
                : html`<div class="u-btn-row app-form-actions app-cta-m" style="margin-top:12px">
                    <button type="submit" class="u-btn u-btn--primary">
                      <i class="fa-solid fa-stamp" aria-hidden="true"></i>Homologar frequência
                    </button>
                  </div>`
            }
          </form>`
        : html`<p class="u-muted">
            Ninguém aprovado neste projeto ainda. Aprove candidatos em
            <a href="#/docente/projetos/${v.project.id}/selecao">Seleção</a>.
          </p>`
    }
  </section>`;
}

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  let project;
  try {
    project = await getProject(ctx.params.id);
  } catch (/** @type {any} */ err) {
    if (![403, 404].includes(err.status)) throw err;
    return html`<h1 class="u-h2">Reuniões e frequência</h1>
      ${alert('danger', err.message)}`;
  }
  const meetings = await listMeetings(ctx.params.id);
  const selectedId = ctx.query.get('reuniao') ?? defaultMeeting(meetings);
  const attendance = selectedId ? await getAttendance(selectedId) : null;
  view = { project, meetings, selectedId, attendance };
  return html`${crumb([{ label: project.titulo, href: '#/docente/projetos' }, { label: 'Reuniões e frequência' }])}
    <h1 class="u-h2" style="margin:0" tabindex="-1">Reuniões e frequência · ${project.titulo}</h1>
    <div class="app-meetings-grid">
      <div class="u-main app-meetings-side">
        <section class="u-card" aria-labelledby="agendar-t">
          <h2 class="u-h3" id="agendar-t">Agendar reunião</h2>
          <form class="u-grid" style="gap:10px" data-form="agendar" novalidate>
            <div class="u-field">
              <label for="pauta">Pauta</label
              ><input class="u-input" id="pauta" name="pauta" maxlength="120" />
            </div>
            <div class="u-grid u-grid--2" style="gap:10px">
              <div class="u-field">
                <label for="data">Data</label
                ><input class="u-input" id="data" name="data" type="date" min="${today()}" />
              </div>
              <div class="u-field">
                <label for="hora">Horário</label
                ><input class="u-input" id="hora" name="hora" type="time" value="14:00" />
              </div>
            </div>
            <div class="u-grid u-grid--2" style="gap:10px">
              <div class="u-field">
                <label for="local">Local ou link</label><input class="u-input" id="local" name="local" />
              </div>
              <div class="u-field">
                <label for="duracaoHoras">Duração (h)</label
                ><input
                  class="u-input"
                  id="duracaoHoras"
                  name="duracaoHoras"
                  type="number"
                  min="1"
                  max="12"
                  value="4"
                />
              </div>
            </div>
            <label class="u-check"
              ><input type="checkbox" name="avisar" checked /> Avisar participantes por e-mail (24h
              antes)</label
            >
            <button type="submit" class="u-btn u-btn--primary">
              <i class="fa-solid fa-calendar-plus" aria-hidden="true"></i>Agendar
            </button>
          </form>
        </section>
        <section class="u-card" aria-labelledby="prox-t">
          <h2 class="u-h3" id="prox-t">Próximas</h2>
          <div data-region="upcoming">${upcoming(meetings)}</div>
        </section>
      </div>
      <div data-region="attendance">${attendanceCard(view)}</div>
    </div>`;
}

/** @param {HTMLElement} root @param {import('../../router/router.js').RouteCtx} ctx */
export function mount(root, ctx) {
  if (!view) return;
  const v = view;
  const attRegion = /** @type {HTMLElement | null} */ (root.querySelector('[data-region="attendance"]'));
  const upRegion = /** @type {HTMLElement | null} */ (root.querySelector('[data-region="upcoming"]'));
  const agendar = /** @type {HTMLFormElement | null} */ (root.querySelector('[data-form="agendar"]'));
  if (!attRegion || !upRegion || !agendar) return;

  const paintAttendance = () => {
    attRegion.innerHTML = attendanceCard(v).value;
  };
  /** @param {string | null} [selectId] */
  const reload = async (selectId) => {
    v.meetings = await listMeetings(ctx.params.id);
    v.selectedId = selectId ?? v.selectedId ?? defaultMeeting(v.meetings);
    v.attendance = v.selectedId ? await getAttendance(v.selectedId) : null;
    upRegion.innerHTML = upcoming(v.meetings).value;
    paintAttendance();
  };
  /** Atualiza rótulo, horas e resumo sem redesenhar a tabela (o foco fica onde está). */
  const syncRow = (/** @type {HTMLInputElement} */ box) => {
    const tr = /** @type {HTMLElement} */ (box.closest('tr'));
    /** @type {HTMLElement} */ (tr.querySelector('.app-switch__label')).textContent = box.checked
      ? 'Presente'
      : 'Falta';
    /** @type {HTMLElement} */ (tr.querySelector('[data-hours]')).textContent = formatHours(
      box.checked ? v.attendance.meeting.duracaoHoras : 0,
    );
    tr.classList.toggle('is-absent', !box.checked);
    const boxes = [...attRegion.querySelectorAll('input[name="presente"]')];
    /** @type {HTMLElement} */ (attRegion.querySelector('[data-region="sum"]')).textContent =
      `${boxes.filter((b) => /** @type {HTMLInputElement} */ (b).checked).length} de ${boxes.length} presentes`;
  };

  agendar.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = formValues(agendar);
    /** @type {Record<string, string>} */
    const errors = {};
    if ((f.pauta ?? '').trim().length < 3) errors.pauta = 'Informe a pauta.';
    if (!f.data) errors.data = 'Informe a data.';
    else if (f.data < today()) errors.data = 'A reunião não pode ser no passado.';
    if (!f.hora) errors.hora = 'Informe o horário.';
    if (!(f.local ?? '').trim()) errors.local = 'Informe o local ou o link.';
    if (Object.keys(errors).length) return showErrors(agendar, errors);
    clearErrors(agendar);
    withBusy(/** @type {HTMLButtonElement} */ (agendar.querySelector('[type="submit"]')), async () => {
      try {
        await scheduleMeeting(ctx.params.id, {
          pauta: f.pauta,
          data: f.data,
          hora: f.hora,
          local: f.local,
          duracaoHoras: Number(f.duracaoHoras),
          avisarPorEmail: f.avisar === 'on',
        });
        agendar.reset();
        toast('Reunião agendada. Os participantes foram avisados.');
        await reload();
      } catch (/** @type {any} */ err) {
        if (err.fields) return showErrors(agendar, err.fields);
        toast(err.message ?? 'Não foi possível agendar.', { variant: 'danger' });
      }
    });
  });

  const onChange = async (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLInputElement} */ (ev.target);
    if (el.matches('[data-meeting]')) {
      await reload(el.value);
      history.replaceState(
        null,
        '',
        `#/docente/projetos/${ctx.params.id}/reunioes?reuniao=${encodeURIComponent(el.value)}`,
      );
      /** @type {HTMLElement | null} */ (attRegion.querySelector('[data-meeting]'))?.focus();
    } else if (el.name === 'presente') syncRow(el);
  };
  const onClick = (/** @type {Event} */ ev) => {
    if (!(/** @type {Element} */ (ev.target).closest('[data-action="all-present"]'))) return;
    attRegion.querySelectorAll('input[name="presente"]').forEach((b) => {
      const box = /** @type {HTMLInputElement} */ (b);
      box.checked = true;
      syncRow(box);
    });
  };
  const onSubmit = (/** @type {Event} */ ev) => {
    const form = /** @type {HTMLFormElement} */ (ev.target);
    if (!form.matches('[data-form="chamada"]')) return;
    ev.preventDefault();
    const presencas = [...form.querySelectorAll('tr[data-user]')].map((tr) => {
      const userId = /** @type {string} */ (/** @type {HTMLElement} */ (tr).dataset.user);
      return {
        userId,
        presente: /** @type {HTMLInputElement} */ (tr.querySelector('input[name="presente"]')).checked,
        observacao:
          /** @type {HTMLInputElement} */ (
            tr.querySelector(`[name="obs-${CSS.escape(userId)}"]`)
          ).value.trim() || null,
      };
    });
    withBusy(/** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]')), async () => {
      try {
        await homologate(/** @type {string} */ (v.selectedId), presencas);
        toast(`Frequência da reunião de ${ddmm(v.attendance.meeting.inicio)} homologada.`);
        await reload(v.selectedId);
        /** @type {HTMLElement | null} */ (attRegion.querySelector('h2'))?.focus();
      } catch (/** @type {any} */ err) {
        toast(err.message ?? 'Não foi possível homologar.', { variant: 'danger' });
      }
    });
  };
  attRegion.addEventListener('change', onChange);
  attRegion.addEventListener('click', onClick);
  attRegion.addEventListener('submit', onSubmit);
}
