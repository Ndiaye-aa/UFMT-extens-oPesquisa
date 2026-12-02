import { describe, it, expect, vi } from 'vitest';
import { formValues, showErrors, clearErrors, bindCpfInput, withBusy } from '../../src/utils/form.js';

const setup = () => {
  document.body.innerHTML = `<form><input name="cpf" id="cpf"><input name="email"><button type="submit">Enviar</button></form>`;
  return document.querySelector('form');
};

describe('form', () => {
  it('lê valores', () => {
    const form = setup();
    form.elements.cpf.value = '1';
    expect(formValues(form)).toEqual({ cpf: '1', email: '' });
  });
  it('mostra erros acessíveis, foca o primeiro e limpa', () => {
    const form = setup();
    showErrors(form, { email: 'E-mail <ruim>', inexistente: 'x' });
    const input = form.elements.email;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(input);
    expect(document.getElementById(input.getAttribute('aria-describedby')).textContent).toBe('E-mail <ruim>');
    clearErrors(form);
    expect(form.querySelector('.u-error-text')).toBeNull();
    expect(input.classList.contains('is-error')).toBe(false);
  });
  it('máscara e validação do CPF no campo', () => {
    const form = setup();
    const input = form.elements.cpf;
    bindCpfInput(input);
    input.value = '05234179851';
    input.dispatchEvent(new Event('input'));
    expect(input.value).toBe('052.341.798-51');
    input.dispatchEvent(new Event('blur'));
    expect(input.classList.contains('is-error')).toBe(true);
    input.value = '052.341.798-50';
    input.dispatchEvent(new Event('blur'));
    expect(input.classList.contains('is-error')).toBe(false);
  });
  it('withBusy desabilita e restaura o botão mesmo com erro', async () => {
    const btn = setup().querySelector('button');
    let during;
    await withBusy(btn, async () => {
      during = btn.disabled;
    });
    expect(during).toBe(true);
    expect(btn.disabled).toBe(false);
    await expect(withBusy(btn, vi.fn().mockRejectedValue(new Error('x')))).rejects.toThrow('x');
    expect(btn.textContent).toBe('Enviar');
  });
});
