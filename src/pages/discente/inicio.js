// @ts-check
import { html } from '../../utils/dom.js';
import { formatCoef, formatHours } from '../../utils/format.js';
import { stat } from '../../components/ui.js';
import { alert } from '../../components/ufmt-alert.js';
import { getMe } from '../../services/auth.service.js';
import { listMyEnrollments } from '../../services/enrollment.service.js';
import { listNotifications, listCertificates } from '../../services/acompanhamento.service.js';

const MAX_PRAZOS = 3;

/** @param {any} me */
const academicCard = (me) => {
  const r = me.academicRecord;
  return r
    ? html`<section class="u-card app-profile-card" aria-label="Seus dados acadêmicos">
        <p class="u-card__title">${r.curso}</p>
        <p class="u-card__sub">${me.nome} - ${r.rga}</p>
        <div class="u-kv">
          <div><b>Coeficiente:</b> ${formatCoef(r.coeficiente)}</div>
          <div><b>Campus:</b> ${r.campus}</div>
          <div><b>Último Período:</b> ${r.ultimoPeriodo}</div>
          <div><b>Situação:</b> ${r.situacao}</div>
          <div><b>E-mail institucional:</b> ${me.email}</div>
        </div>
      </section>`
    : alert(
        'info',
        'Seu registro acadêmico ainda não foi sincronizado. Os dados aparecem aqui assim que a coordenação confirmar o cadastro.',
      );
};

/** Início do discente: dados acadêmicos, situação, e próximos prazos. */
export async function render() {
  const [me, enrollments, avisos, certs] = await Promise.all([
    getMe(),
    listMyEnrollments(),
    listNotifications(),
    listCertificates(),
  ]);
  const emAnalise = enrollments.filter((/** @type {any} */ e) => e.status === 'EM_ANALISE').length;
  const ativos = enrollments.filter((/** @type {any} */ e) => e.status === 'APROVADA').length;
  const primeiroNome = me.nome.split(' ')[0];
  return html`<h1 class="u-h2" style="margin:0" tabindex="-1">Olá, ${primeiroNome}</h1>
    ${academicCard(me)}
    <div class="u-grid u-grid--3 app-stats">
      ${stat('Inscrições em análise', emAnalise)} ${stat('Projetos em andamento', ativos)}
      ${stat('Horas certificadas', formatHours(certs.totalHoras))}
    </div>
    ${
      avisos.prazos.length
        ? html`<section class="u-card" aria-labelledby="prox-t">
            <div class="u-toolbar" style="margin-bottom:8px">
              <h2 class="u-h3" id="prox-t" style="margin:0">Próximos prazos e reuniões</h2>
              <a href="#/discente/avisos" style="font-size:12px">Ver todos os avisos</a>
            </div>
            <ul class="app-notices">
              ${avisos.prazos.slice(0, MAX_PRAZOS).map(
                (/** @type {any} */ p) =>
                  html`<li class="app-notice app-notice--plain">
                    <i
                      class="fa-solid ${p.tipo === 'REUNIAO' ? 'fa-calendar-day' : 'fa-hourglass-half'} app-notice__icon"
                      aria-hidden="true"
                    ></i>
                    <div>
                      <a href="${p.link}">${p.texto}</a>
                      <div class="u-help">${p.projeto}</div>
                    </div>
                  </li>`,
              )}
            </ul>
          </section>`
        : ''
    }`;
}
