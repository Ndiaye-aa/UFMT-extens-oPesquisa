// @ts-check
import { html } from '../../utils/dom.js';
import { formatHours } from '../../utils/format.js';
import { crumb } from '../../components/ui.js';
import { toast } from '../../components/ufmt-toast.js';
import { listCertificates } from '../../services/acompanhamento.service.js';
import { downloadCertificate, validationUrl } from '../../services/certificate-pdf.js';

const MOD = /** @type {Record<string, string>} */ ({ EXTENSAO: 'de extensão', PESQUISA: 'de pesquisa' });

/** Prévia do certificado (u-cert do DS). @param {any} c */
const preview = (c) =>
  html`<figure class="u-cert app-cert" aria-label="Prévia do certificado de ${c.project.titulo}">
    <img
      src="${import.meta.env.BASE_URL}img/ufmt-emblema.png"
      alt=""
      style="width:56px;height:56px;border-radius:999px"
    />
    <div class="u-muted" style="font-size:12px;letter-spacing:1px">
      UNIVERSIDADE FEDERAL DE MATO GROSSO · PRÓ-REITORIA DE EXTENSÃO
    </div>
    <p class="u-cert__title">Certificado</p>
    <p style="margin:0;max-width:440px">
      Certificamos que <b>${c.nome}</b>${c.rga ? `, RGA ${c.rga},` : ''} participou do projeto
      ${MOD[c.project.modalidade] ?? ''} <b>${c.project.titulo}</b>, no período de ${c.project.periodo}, com
      carga horária de <b>${c.horas} horas</b>.
    </p>
    <div class="app-cert__sign">
      <div>Coordenador(a) do projeto</div>
      <div>Pró-Reitoria de Extensão</div>
    </div>
    <div class="u-cert__code">Código verificador: ${c.codigoVerificador}</div>
    <div class="u-help">
      Valide em <a href="#/validar/${c.codigoVerificador}">${location.host}/validar</a>
    </div>
  </figure>`;

/** @type {any} */
let data = null;

export async function render() {
  data = await listCertificates();
  const first = data.certificados[0];
  return html`${crumb([{ label: 'Certificados' }])}
    <div class="u-toolbar">
      <h1 class="u-h2" style="margin:0">Certificados</h1>
      <div class="u-stat app-total">
        <span class="u-stat__label">Total acumulado</span> <b>${formatHours(data.totalHoras)}</b>
        <span class="u-muted">de extensão e pesquisa</span>
      </div>
    </div>
    <div class="app-cert-grid">
      <ul class="u-mlist app-cert-list" aria-label="Seus certificados">
        ${data.certificados.map(
          (/** @type {any} */ c) =>
            html`<li class="u-mitem ${c.id === first?.id ? 'is-hl' : ''}" data-cert="${c.id}">
              <div class="u-mitem__row">
                <p class="u-mitem__title">${c.project.titulo}</p>
                <b>${formatHours(c.horas)}</b>
              </div>
              <div class="u-help">${c.project.periodo} · homologado · código ${c.codigoVerificador}</div>
              <div class="u-btn-row">
                <button type="button" class="u-btn u-btn--primary u-btn--sm" data-pdf="${c.id}">
                  <i class="fa-solid fa-file-pdf" aria-hidden="true"></i>Baixar PDF<span class="app-sr-only">
                    de ${c.project.titulo}</span
                  >
                </button>
                <button
                  type="button"
                  class="u-btn u-btn--ghost u-btn--sm u-hide-m"
                  data-preview="${c.id}"
                  aria-controls="cert-preview"
                >
                  Ver<span class="app-sr-only"> certificado de ${c.project.titulo}</span>
                </button>
                <button type="button" class="u-btn u-btn--ghost u-btn--sm" data-share="${c.id}">
                  <i class="fa-solid fa-share-nodes" aria-hidden="true"></i>Compartilhar<span
                    class="app-sr-only"
                  >
                    link de validação</span
                  >
                </button>
              </div>
            </li>`,
        )}
        ${data.emCurso.map(
          (/** @type {any} */ e) =>
            html`<li class="u-mitem">
              <div class="u-mitem__row">
                <p class="u-mitem__title">${e.titulo}</p>
                <span class="u-chip u-chip--neutral">Em curso</span>
              </div>
              <div class="u-help">
                O certificado é gerado quando o docente concluir o projeto e sua frequência for de pelo menos
                75%.
              </div>
            </li>`,
        )}
        ${data.certificados.length || data.emCurso.length ? '' : html`<li class="u-mitem"><p class="u-muted" style="margin:0">Você ainda não tem certificados.</p></li>`}
      </ul>
      <div class="u-hide-m" id="cert-preview" aria-live="polite">${first ? preview(first) : ''}</div>
    </div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  const box = /** @type {HTMLElement} */ (root.querySelector('#cert-preview'));
  const byId = (/** @type {string} */ id) => data.certificados.find((/** @type {any} */ c) => c.id === id);
  const onClick = async (/** @type {Event} */ ev) => {
    const el = /** @type {HTMLButtonElement | null} */ (
      /** @type {Element} */ (ev.target).closest('[data-pdf], [data-preview], [data-share]')
    );
    if (!el) return;
    const c = byId(/** @type {string} */ (el.dataset.pdf ?? el.dataset.preview ?? el.dataset.share));
    if (el.dataset.preview) {
      box.innerHTML = preview(c).value;
      root
        .querySelectorAll('[data-cert]')
        .forEach((li) => li.classList.toggle('is-hl', /** @type {HTMLElement} */ (li).dataset.cert === c.id));
    } else if (el.dataset.pdf) {
      el.disabled = true;
      try {
        await downloadCertificate(c);
        toast('Certificado baixado.');
      } catch {
        toast('Não foi possível gerar o PDF. Tente de novo.', { variant: 'danger' });
      } finally {
        el.disabled = false;
      }
    } else {
      const url = validationUrl(c.codigoVerificador);
      try {
        if (navigator.share) await navigator.share({ title: `Certificado · ${c.project.titulo}`, url });
        else {
          await navigator.clipboard.writeText(url);
          toast('Link de validação copiado.');
        }
      } catch {
        toast(`Link de validação: ${url}`, { variant: 'info', timeout: 10000 });
      }
    }
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
