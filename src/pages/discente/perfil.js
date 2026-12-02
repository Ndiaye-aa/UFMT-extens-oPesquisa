// @ts-check
import { html } from '../../utils/dom.js';
import { formatCoef, formatDate, ordinal } from '../../utils/format.js';
import { formatCpf } from '../../utils/cpf.js';
import { formatPhone, isValidPhone } from '../../utils/phone.js';
import { formValues, showErrors, clearErrors, withBusy } from '../../utils/form.js';
import { chip, crumb } from '../../components/ui.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { alert } from '../../components/ufmt-alert.js';
import { toast } from '../../components/ufmt-toast.js';
import { getMe } from '../../services/auth.service.js';
import { saveProfile } from '../../services/profile.service.js';
import { DIAS_SEMANA, TURNOS, TIPO_BOLSA } from '../../services/labels.js';

/** @param {string} id @param {string} label @param {unknown} value */
const readonlyField = (id, label, value) =>
  html`<div class="u-field">
    <label for="${id}"
      >${label} <i class="fa-solid fa-lock u-muted" aria-hidden="true"></i
      ><span class="app-sr-only">(somente leitura)</span></label
    >
    <input class="u-input" id="${id}" readonly value="${value}" />
  </div>`;

/** Grade de disponibilidade: um checkbox por dia e turno, com rótulo completo para leitor de tela. @param {string[]} slots */
const availabilityGrid = (slots) =>
  html`<table class="u-table app-avail">
    <caption class="app-sr-only">
      Disponibilidade por dia e turno
    </caption>
    <thead>
      <tr>
        <td></td>
        ${DIAS_SEMANA.map(([, short, full]) => html`<th scope="col"><abbr title="${full}">${short}</abbr></th>`)}
      </tr>
    </thead>
    <tbody>
      ${TURNOS.map(
        ([t, label]) =>
          html`<tr>
            <th scope="row">${label}</th>
            ${DIAS_SEMANA.map(([d, , full]) => {
              const code = `${d}-${t}`;
              return html`<td>
                <label class="app-avail__cell">
                  <input
                    type="checkbox"
                    name="disponibilidade"
                    value="${code}"
                    ${slots.includes(code) ? html`checked` : ''}
                  />
                  <span class="app-sr-only">${full}, ${label.toLowerCase()}</span>
                </label>
              </td>`;
            })}
          </tr>`,
      )}
    </tbody>
  </table>`;

/** Dados que serão (ou foram) salvos. @param {any} me */
const snapshot = (me) => ({
  contato: { emailAvisos: me.contato.emailAvisos, telefone: me.contato.telefone },
  disponibilidade: me.academicRecord?.disponibilidade ?? [],
});

/** @type {ReturnType<typeof snapshot> | null} */
let loaded = null;

export async function render() {
  const me = await getMe();
  loaded = snapshot(me);
  const r = me.academicRecord;
  return html`${crumb([{ label: 'Meu perfil' }])}
    <h1 class="u-h2" style="margin:0">Meu perfil</h1>
    <div class="app-profile-grid">
      <section class="u-card" aria-labelledby="acad-t">
        <h2 class="u-h3" id="acad-t">
          <i class="fa-solid fa-lock u-muted" aria-hidden="true"></i> Dados acadêmicos
        </h2>
        <p class="u-help" style="margin:-4px 0 12px">
          Somente leitura. Correções são feitas pela coordenação.
        </p>
        <div class="u-grid u-grid--2" style="gap:10px">
          ${readonlyField('p-nome', 'Nome', me.nome)} ${readonlyField('p-cpf', 'CPF', formatCpf(me.cpf))}
          ${
            r
              ? [
                  readonlyField('p-rga', 'RGA', r.rga),
                  readonlyField('p-curso', 'Curso', r.curso),
                  readonlyField('p-sem', 'Semestre atual', ordinal(r.semestre)),
                  readonlyField('p-coef', 'Coeficiente', formatCoef(r.coeficiente)),
                ]
              : ''
          }
        </div>
        ${r ? '' : html`<div style="margin-top:12px">${alert('info', 'Seu registro acadêmico ainda não foi sincronizado.')}</div>`}
        <h2 class="u-h3" style="margin-top:16px">Histórico de bolsas</h2>
        ${dataTable({
          caption: 'Histórico de bolsas',
          empty: 'Nenhuma bolsa registrada.',
          columns: [
            {
              key: 'bolsa',
              label: 'Bolsa',
              mobile: 'title',
              render: (b) => `${TIPO_BOLSA[b.tipo]} · ${b.modalidade}`,
            },
            { key: 'projeto', label: 'Projeto' },
            {
              key: 'periodo',
              label: 'Período',
              render: (b) => `${formatDate(b.inicio)}${b.fim ? ` a ${formatDate(b.fim)}` : ' – atual'}`,
            },
            {
              key: 'situacao',
              label: 'Situação',
              mobile: 'status',
              render: (b) =>
                chip(
                  b.ativa
                    ? { label: 'Ativa', variant: 'success' }
                    : { label: 'Encerrada', variant: 'neutral' },
                ),
            },
          ],
          rows: me.bolsas,
        })}
      </section>
      <form class="u-main" data-form="perfil" novalidate>
        <section class="u-card" aria-labelledby="contato-t">
          <h2 class="u-h3" id="contato-t">Contato</h2>
          <div class="u-grid" style="gap:10px">
            <div class="u-field">
              <label for="emailAvisos">E-mail para avisos</label>
              <input
                class="u-input"
                id="emailAvisos"
                name="emailAvisos"
                type="email"
                autocomplete="email"
                value="${me.contato.emailAvisos}"
                required
              />
            </div>
            <div class="u-field">
              <label for="telefone">Telefone / WhatsApp</label>
              <input
                class="u-input"
                id="telefone"
                name="telefone"
                type="tel"
                inputmode="numeric"
                autocomplete="tel"
                placeholder="(65) 9 9999-0000"
                value="${me.contato.telefone ?? ''}"
              />
              <span class="u-help">Opcional.</span>
            </div>
          </div>
        </section>
        <section class="u-card" aria-labelledby="disp-t">
          <h2 class="u-h3" id="disp-t">Disponibilidade de horário</h2>
          <p class="u-help" style="margin:-4px 0 10px">Usada para conferir os requisitos dos projetos.</p>
          ${r ? availabilityGrid(r.disponibilidade) : html`<p class="u-muted" style="margin:0">Disponível depois da sincronização do registro acadêmico.</p>`}
        </section>
        <div class="app-form-alert" aria-live="assertive"></div>
        <div class="u-btn-row app-form-actions app-cta-m">
          <button type="reset" class="u-btn u-btn--ghost">Descartar</button>
          <button type="submit" class="u-btn u-btn--primary">Salvar alterações</button>
        </div>
      </form>
    </div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const form = /** @type {HTMLFormElement} */ (root.querySelector('[data-form="perfil"]'));
  const alertBox = /** @type {HTMLElement} */ (form.querySelector('.app-form-alert'));
  const phone = /** @type {HTMLInputElement} */ (form.elements.namedItem('telefone'));
  let saved = /** @type {NonNullable<typeof loaded>} */ (loaded);
  const hasGrid = !!form.querySelector('input[name="disponibilidade"]');

  phone.addEventListener('input', () => {
    phone.value = formatPhone(phone.value);
  });

  const read = () => {
    const v = formValues(form);
    return {
      contato: { emailAvisos: (v.emailAvisos ?? '').trim(), telefone: (v.telefone ?? '').trim() || null },
      disponibilidade: hasGrid
        ? [...form.querySelectorAll('input[name="disponibilidade"]:checked')].map(
            (i) => /** @type {HTMLInputElement} */ (i).value,
          )
        : saved.disponibilidade,
    };
  };

  // "Descartar" volta ao último estado salvo (o reset nativo voltaria ao HTML original).
  form.addEventListener('reset', (ev) => {
    ev.preventDefault();
    /** @type {HTMLInputElement} */ (form.elements.namedItem('emailAvisos')).value =
      saved.contato.emailAvisos;
    phone.value = saved.contato.telefone ?? '';
    form.querySelectorAll('input[name="disponibilidade"]').forEach((el) => {
      const i = /** @type {HTMLInputElement} */ (el);
      i.checked = saved.disponibilidade.includes(i.value);
    });
    clearErrors(form);
    alertBox.innerHTML = '';
    toast('Alterações descartadas.', { variant: 'info' });
  });

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    alertBox.innerHTML = '';
    const next = read();
    /** @type {Record<string, string>} */
    const errors = {};
    if (!/^\S+@\S+\.\S+$/.test(next.contato.emailAvisos)) errors.emailAvisos = 'Informe um e-mail válido.';
    if (next.contato.telefone && !isValidPhone(next.contato.telefone))
      errors.telefone = 'Use o formato (65) 9 9999-0000.';
    if (Object.keys(errors).length) return showErrors(form, errors);
    clearErrors(form);
    withBusy(/** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]')), async () => {
      try {
        const { changed } = await saveProfile(saved, next);
        saved = next;
        toast(changed ? 'Perfil atualizado.' : 'Nada mudou desde o último salvamento.', {
          variant: changed ? 'success' : 'info',
        });
      } catch (/** @type {any} */ err) {
        if (err.fields) return showErrors(form, err.fields);
        alertBox.innerHTML = alert('danger', err.message ?? 'Não foi possível salvar.').value;
      }
    });
  });
}
