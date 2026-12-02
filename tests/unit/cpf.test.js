import { describe, it, expect } from 'vitest';
import { isValidCpf, formatCpf, maskCpf, onlyDigits } from '../../src/utils/cpf.js';

describe('cpf', () => {
  it('aceita CPFs com dígitos corretos, com ou sem máscara', () => {
    expect(isValidCpf('05234179850')).toBe(true);
    expect(isValidCpf('052.341.798-50')).toBe(true);
  });
  it('recusa dígito errado, tamanho errado e sequências repetidas', () => {
    expect(isValidCpf('052.341.798-51')).toBe(false);
    expect(isValidCpf('123.456.789-00')).toBe(false);
    expect(isValidCpf('1234567890')).toBe(false);
    expect(isValidCpf('111.111.111-11')).toBe(false);
    expect(isValidCpf('')).toBe(false);
    expect(isValidCpf(/** @type {any} */ (undefined))).toBe(false);
  });
  it('aplica a máscara enquanto digita', () => {
    expect(formatCpf('052')).toBe('052');
    expect(formatCpf('0523')).toBe('052.3');
    expect(formatCpf('0523417')).toBe('052.341.7');
    expect(formatCpf('05234179850')).toBe('052.341.798-50');
    expect(formatCpf('052341798501234')).toBe('052.341.798-50');
  });
  it('mascara o CPF para exibição (RNF03)', () => {
    expect(maskCpf('05234179818')).toBe('052.***.***-18');
    expect(maskCpf('123')).toBe('***.***.***-**');
  });
  it('extrai dígitos', () => expect(onlyDigits('a1.2-3')).toBe('123'));
});
