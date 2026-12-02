// @ts-check
import { html } from '../../utils/dom.js';
import { formatCoef, formatDate, formatDayMonth, ordinal } from '../../utils/format.js';
import { plural } from '../../utils/text.js';
import { chip, crumb, modalidadeChip, situacaoChip, stat } from '../../components/ui.js';
import { dataTable } from '../../components/ufmt-data-table.js';
import { alert } from '../../components/ufmt-alert.js';
import { getProject, inscricoesAbertas } from '../../services/projects.service.js';
import { checkRequirements } from '../../services/requirements.js';
import { cargaLabel, STATUS_INSCRICAO } from '../../services/labels.js';
import { getMe } from '../../services/auth.service.js';
import { enroll } from '../../services/enrollment.service.js';
import { navigate } from '../../router/router.js';

/** @param {any} p */
function situacaoTexto(p) {
  if (p.situacao === 'INSCRICOES_ABERTAS') return `Inscrições abertas até ${formatDayMonth(p.inscricoesFim)}`;
  return undefined;
}

/** @param {ReturnType<typeof checkRequirements>} reqs */
const reqList = (reqs) =>
  reqs.items.length
    ? html`<ul class="u-req">
        ${reqs.items.map(
          (r) =>
            html`<li>
              <i
                class="fa-solid ${r.ok ? 'fa-circle-check ok' : 'fa-circle-xmark no'}"
                aria-hidden="true"
              ></i>
              <span><span class="app-sr-only">${r.ok ? 'Atende: ' : 'Não atende: '}</span>${r.label}</span>
              ${r.you ? html`<span class="u-muted">(você: ${r.you})</span>` : ''}
            </li>`,
        )}
      </ul>`
    : html`<p class="u-muted" style="margin:0">Este projeto não exige requisitos mínimos.</p>`;

/** @param {any} p @param {any} me @param {ReturnType<typeof checkRequirements>} reqs */
function inscricaoCard(p, me, reqs) {
  const r = me.academicRecord;
  const aberta = inscricoesAbertas(p);
  const motivo = !aberta
    ? p.situacao === 'ENCERRADO'
      ? 'Projeto encerrado.'
      : p.vagasRestantes === 0
        ? 'Todas as vagas foram preenchidas.'
        : 'As inscrições deste projeto não estão abertas.'
    : !reqs.ok
      ? 'Você não atende a todos os requisitos mínimos deste projeto.'
      : null;
  return html`<section class="u-card" aria-labelledby="dados-titulo">
      <h2 class="u-h3" id="dados-titulo">Seus dados para a inscrição</h2>
      <p class="u-help" style="margin:-4px 0 10px">
        Preenchidos a partir do seu perfil — você não precisa digitar.
      </p>
      ${
        r
          ? html`<div class="u-grid u-grid--2" style="gap:8px">
              <div class="u-field">
                <label for="d-nome">Nome</label
                ><input class="u-input" id="d-nome" readonly value="${me.nome}" />
              </div>
              <div class="u-field">
                <label for="d-rga">RGA</label><input class="u-input" id="d-rga" readonly value="${r.rga}" />
              </div>
              <div class="u-field">
                <label for="d-curso">Curso</label
                ><input class="u-input" id="d-curso" readonly value="${r.curso}" />
              </div>
              <div class="u-field">
                <label for="d-sem">Semestre · CR</label
                ><input
                  class="u-input"
                  id="d-sem"
                  readonly
                  value="${ordinal(r.semestre)} · ${formatCoef(r.coeficiente)}"
                />
              </div>
            </div>`
          : alert('info', 'Seu registro acadêmico ainda não foi sincronizado.')
      }
      ${
        p.minhaInscricao
          ? html`<div class="app-my-enrollment">
              <p class="u-h3" style="margin:12px 0 6px">Sua inscrição</p>
              <div class="u-mitem__row">
                ${chip(STATUS_INSCRICAO[p.minhaInscricao.status])}
                <span class="u-muted" style="font-size:12px"
                  >desde ${formatDate(p.minhaInscricao.criadoEm)}</span
                >
              </div>
              <a class="u-btn u-btn--secondary app-block-btn" href="#/discente/inscricoes"
                >Ver minhas inscrições</a
              >
            </div>`
          : html`${motivo ? html`<div style="margin-top:12px">${alert(aberta ? 'warning' : 'info', motivo)}</div>` : ''}
            ${
              aberta && reqs.ok && r
                ? html`<form id="inscricao-form" data-form="inscricao" novalidate>
                    <div class="u-field" style="margin-top:8px">
                      <label for="interesse">Por que quer participar? (opcional)</label>
                      <textarea
                        class="u-textarea"
                        id="interesse"
                        name="interesse"
                        maxlength="500"
                        placeholder="Conte brevemente seu interesse"
                      ></textarea>
                    </div>
                    <div class="app-form-alert" aria-live="assertive"></div>
                    <button type="submit" class="u-btn u-btn--primary app-block-btn">
                      <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>Confirmar inscrição
                    </button>
                  </form>`
                : html`<button type="button" class="u-btn u-btn--primary app-block-btn" disabled>
                    <i class="fa-solid fa-paper-plane" aria-hidden="true"></i
                    >${aberta ? 'Confirmar inscrição' : 'Inscrições encerradas'}
                  </button>`
            }`
      }
    </section>
    ${
      !p.minhaInscricao && aberta && reqs.ok && r
        ? html`<div class="u-cta app-cta-m">
            <div class="u-muted" style="font-size:12px;line-height:15px">
              <b style="color:var(--success)"
                ><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Requisitos ok</b
              ><br />${plural(p.vagasRestantes, 'vaga', 'vagas')}
            </div>
            <button type="submit" form="inscricao-form" class="u-btn u-btn--primary">
              <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>Inscrever-se
            </button>
          </div>`
        : ''
    }`;
}

/** @param {HTMLElement} root @param {import('../../router/router.js').RouteCtx} ctx */
export function mount(root, ctx) {
  const form = /** @type {HTMLFormElement | null} */ (root.querySelector('[data-form="inscricao"]'));
  if (!form) return;
  const alertBox = /** @type {HTMLElement} */ (form.querySelector('.app-form-alert'));
  /** @type {HTMLButtonElement[]} */
  const buttons = [
    ...document.querySelectorAll('button[type="submit"][form="inscricao-form"]'),
    /** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]')),
  ];
  let sending = false;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (sending) return;
    sending = true;
    alertBox.innerHTML = '';
    buttons.forEach((b) => (b.disabled = true));
    try {
      const interesse = /** @type {HTMLTextAreaElement} */ (form.elements.namedItem('interesse')).value;
      const e = await enroll(ctx.params.id, { interesse });
      navigate(`/discente/inscricoes?enviada=${encodeURIComponent(e.id)}`);
    } catch (/** @type {any} */ err) {
      alertBox.innerHTML = alert('danger', err.message ?? 'Não foi possível enviar a inscrição.').value;
      buttons.forEach((b) => (b.disabled = false));
      sending = false;
    }
  });
}

/** @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  let p;
  try {
    p = await getProject(ctx.params.id);
  } catch (/** @type {any} */ err) {
    if (err.status !== 404) throw err;
    return html`${crumb([{ label: 'Catálogo', href: '#/discente/catalogo' }, { label: 'Projeto não encontrado' }])}
      <div class="u-card app-empty-state">
        <h1 class="u-h2">Projeto não encontrado</h1>
        <p class="u-muted">Ele pode ter sido removido ou ainda não foi aprovado pela coordenação.</p>
        <a class="u-btn u-btn--secondary" href="#/discente/catalogo">Voltar ao catálogo</a>
      </div>`;
  }
  const me = await getMe();
  const reqs = checkRequirements(me.academicRecord, p);

  return html`${crumb([{ label: 'Catálogo', href: '#/discente/catalogo' }, { label: p.titulo }])}
    <a class="app-back app-show-m" href="#/discente/catalogo"
      ><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> Catálogo</a
    >
    <header class="u-card">
      <div class="u-project__top">
        ${modalidadeChip(p.modalidade)}${situacaoChip(p.situacao, situacaoTexto(p))}
      </div>
      <h1 class="app-detail-title">${p.titulo}</h1>
      <div class="u-project__meta">
        <span
          ><i class="fa-solid fa-user-tie" aria-hidden="true"></i
          ><span class="app-sr-only">Docente: </span>${p.docente?.nome ?? '—'}</span
        >
        <span
          ><i class="fa-solid fa-building-columns" aria-hidden="true"></i
          ><span class="app-sr-only">Local: </span>${p.unidade}${p.bloco ? ` · Bloco ${p.bloco}` : ''}</span
        >
        <span
          ><i class="fa-solid fa-calendar" aria-hidden="true"></i
          ><span class="app-sr-only">Período: </span
          >${p.periodo}${p.periodoDescricao ? ` (${p.periodoDescricao})` : ''}</span
        >
      </div>
    </header>
    <div class="app-detail-grid">
      <div class="u-main">
        <section class="u-card" aria-labelledby="desc-t">
          <h2 class="u-h3" id="desc-t">Descrição</h2>
          <p style="margin:0 0 12px">${p.descricao}</p>
          ${
            p.objetivos.length
              ? html`<h2 class="u-h3">Objetivos</h2>
                  <ul style="margin:0;padding-left:18px">
                    ${p.objetivos.map((/** @type {string} */ o) => html`<li>${o}</li>`)}
                  </ul>`
              : ''
          }
        </section>
        <section class="u-card" aria-labelledby="crono-t">
          <h2 class="u-h3" id="crono-t">Cronograma</h2>
          ${dataTable({
            caption: 'Cronograma do projeto',
            columns: [
              { key: 'etapa', label: 'Etapa', mobile: 'title' },
              { key: 'periodo', label: 'Período' },
            ],
            rows: p.plano,
            empty: 'O docente ainda não publicou o cronograma.',
          })}
        </section>
      </div>
      <div class="u-main">
        <div class="u-grid u-grid--2 app-stats">
          ${stat('Vagas', `${p.vagasRestantes} / ${p.vagas}`)} ${stat('Carga horária', cargaLabel(p))}
        </div>
        <section class="u-card" aria-labelledby="req-t">
          <h2 class="u-h3" id="req-t">Requisitos mínimos</h2>
          ${reqList(reqs)}
        </section>
        ${inscricaoCard(p, me, reqs)}
      </div>
    </div>`;
}
