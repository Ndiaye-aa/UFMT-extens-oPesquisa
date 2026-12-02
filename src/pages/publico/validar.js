// @ts-check
import { html } from '../../utils/dom.js';
import { formatDate } from '../../utils/format.js';
import { alert } from '../../components/ufmt-alert.js';
import { verifyCertificate } from '../../services/acompanhamento.service.js';
import { normalizeCode } from '../../services/progress.rules.js';
import { navigate } from '../../router/router.js';

/** @param {string | null} code */
async function result(code) {
  if (code === null) return '';
  const normalized = normalizeCode(code);
  if (!normalized)
    return alert('danger', 'O código tem o formato UFMT-EXT-XXXX-XXXX-XXXX. Confira o que foi digitado.');
  try {
    const c = await verifyCertificate(normalized);
    return html`<div class="u-alert u-alert--success" role="status">
      <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
      <div>
        <b>Certificado válido.</b>
        <dl class="app-dl">
          <dt>Nome</dt>
          <dd>${c.nome}</dd>
          ${
            c.rgaMascarado
              ? html`<dt>RGA</dt>
                  <dd>${c.rgaMascarado}</dd>`
              : ''
          }
          <dt>Projeto</dt>
          <dd>${c.project.titulo} (${c.project.periodo})</dd>
          <dt>Carga horária</dt>
          <dd>${c.horas} horas</dd>
          <dt>Emitido em</dt>
          <dd>${formatDate(c.emitidoEm)}</dd>
          <dt>Código</dt>
          <dd><code>${c.codigoVerificador}</code></dd>
        </dl>
      </div>
    </div>`;
  } catch (/** @type {any} */ err) {
    if (err.status === 404)
      return alert(
        'danger',
        html`<b>Código não encontrado.</b> Nenhum certificado foi emitido com <code>${normalized}</code>.`,
      );
    throw err;
  }
}

/** Validação pública do código verificador (RNF07). Não precisa de login. @param {import('../../router/router.js').RouteCtx} ctx */
export async function render(ctx) {
  const code = ctx.params.codigo ?? null;
  return html`<div class="app-center">
    <div class="u-login__box app-validate">
      <div>
        <h1 class="u-h2" style="margin:0">Validar certificado</h1>
        <p class="u-muted" style="margin:4px 0 0;font-size:13px">
          Digite o código verificador impresso no certificado.
        </p>
      </div>
      <form class="app-stack" data-form="validar" novalidate role="search">
        <div class="u-field">
          <label for="codigo">Código verificador</label>
          <input
            class="u-input"
            id="codigo"
            name="codigo"
            placeholder="UFMT-EXT-0000-0000-0000"
            autocomplete="off"
            spellcheck="false"
            value="${code ?? ''}"
          />
        </div>
        <button type="submit" class="u-btn u-btn--primary" style="justify-content:center">Validar</button>
      </form>
      <div aria-live="polite">${await result(code)}</div>
    </div>
  </div>`;
}

/** @param {HTMLElement} root */
export function mount(root) {
  root.querySelector('[data-form="validar"]')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const raw = /** @type {HTMLInputElement} */ (root.querySelector('#codigo')).value;
    navigate(`/validar/${encodeURIComponent(normalizeCode(raw) ?? raw.trim())}`);
  });
}
