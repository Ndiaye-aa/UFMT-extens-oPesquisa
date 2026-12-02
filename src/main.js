// @ts-check
import '@fontsource/ubuntu/400.css';
import '@fontsource/ubuntu/500.css';
import '@fontsource/ubuntu/700.css';
import '@fortawesome/fontawesome-free/css/fontawesome.min.css';
import '@fortawesome/fontawesome-free/css/solid.min.css';
import '@fortawesome/fontawesome-free/css/regular.min.css';
import './styles/tokens.css';
import './styles/components.css';
import './styles/app.css';

import './components/ufmt-header.js';
import './components/ufmt-side-nav.js';
import './components/ufmt-bottom-nav.js';
import './components/ufmt-alert.js';
import './components/ufmt-data-table.js';
import './components/ufmt-dialog.js';
import { toast } from './components/ufmt-toast.js';
import { startRouter, handleRoute } from './router/router.js';
import { resetDemoData } from './services/demo.service.js';

const app = /** @type {HTMLElement} */ (document.getElementById('app'));

// O botão de Libras do DS é o reserva: quando o VLibras carrega, fica só o botão oficial
// (classe has-vlibras no body). Se o widget não carregar, o botão do DS avisa.
document.addEventListener('click', (ev) => {
  if (!(/** @type {Element} */ (ev.target).closest('[data-action="vlibras"]'))) return;
  const widget = /** @type {HTMLElement | null} */ (document.querySelector('[vw-access-button]'));
  if (widget && document.body.classList.contains('has-vlibras')) widget.click();
  else
    toast('O tradutor de Libras (VLibras) não está disponível agora. Verifique a conexão.', {
      variant: 'warning',
    });
});

document.querySelector('[data-action="reset-demo"]')?.addEventListener('click', async () => {
  if (!confirm('Restaurar os dados de demonstração? Inscrições e alterações feitas aqui serão apagadas.'))
    return;
  await resetDemoData();
  handleRoute(app);
});

// VLibras carrega depois, sem bloquear a primeira tela; se falhar, o app segue normal.
window.addEventListener('load', () => {
  const s = document.createElement('script');
  s.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
  s.async = true;
  s.onload = () => {
    try {
      // @ts-ignore widget global do governo federal
      new window.VLibras.Widget('https://vlibras.gov.br/app');
      document.body.classList.add('has-vlibras');
    } catch (err) {
      console.warn('VLibras indisponível', err);
    }
  };
  document.body.append(s);
});

startRouter(app);
