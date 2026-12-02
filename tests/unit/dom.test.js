import { describe, it, expect, vi } from 'vitest';
import { html, raw, escapeHtml, delegate, qs } from '../../src/utils/dom.js';

describe('dom', () => {
  it('escapa toda interpolação', () => {
    const nome = '<img src=x onerror=alert(1)>';
    expect(html`<p>${nome}</p>`.value).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>');
    expect(escapeHtml(`"'&`)).toBe('&quot;&#39;&amp;');
    expect(escapeHtml(null)).toBe('');
  });
  it('não escapa de novo templates aninhados, listas e raw', () => {
    const items = ['a', '<b>'];
    expect(
      html`<ul>
        ${items.map((i) => html`<li>${i}</li>`)}
      </ul>`.value.replace(/\s+/g, ''),
    ).toBe('<ul><li>a</li><li>&lt;b&gt;</li></ul>');
    expect(html`${raw('<i></i>')}${false}${null}${0}`.value).toBe('<i></i>0');
    expect(String(html`x`)).toBe('x');
  });
  it('delegação chama só para o seletor e permite remover', () => {
    document.body.innerHTML = '<div id="r"><button data-action="ok"><span>x</span></button><p>y</p></div>';
    const root = qs('#r');
    const fn = vi.fn();
    const off = delegate(root, 'click', '[data-action]', fn);
    root.querySelector('span').click();
    root.querySelector('p').click();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0][1].dataset.action).toBe('ok');
    off();
    root.querySelector('span').click();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
