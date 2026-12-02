import { describe, it, expect, vi, beforeEach } from 'vitest';

const patch = vi.fn(async (path, body) => ({ path, body }));
vi.mock('../../src/api/client.js', () => ({ api: { patch: (...a) => patch(...a) } }));
const { saveProfile, updateContact } = await import('../../src/services/profile.service.js');
const { formatPhone, isValidPhone } = await import('../../src/utils/phone.js');

const base = {
  contato: { emailAvisos: 'a@b.br', telefone: null },
  disponibilidade: ['QUI-TARDE', 'SEX-MANHA'],
};
beforeEach(() => patch.mockClear());

describe('profile.service (RNF10)', () => {
  it('nada mudou: nenhuma chamada', async () => {
    expect(await saveProfile(base, { ...base, disponibilidade: ['SEX-MANHA', 'QUI-TARDE'] })).toEqual({
      changed: false,
      me: undefined,
    });
    expect(patch).not.toHaveBeenCalled();
  });
  it('chama só o endpoint do que mudou', async () => {
    await saveProfile(base, { ...base, contato: { emailAvisos: 'novo@b.br', telefone: '' } });
    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch.mock.calls[0][0]).toBe('/me/contact');
    patch.mockClear();
    await saveProfile(base, { ...base, disponibilidade: ['SEG-MANHA'] });
    expect(patch.mock.calls.map((c) => c[0])).toEqual(['/me/availability']);
  });
  it('payload de contato nunca leva dado acadêmico', async () => {
    await updateContact({ emailAvisos: ' a@b.br ', telefone: '  ', rga: '1', coeficiente: 10 });
    expect(patch.mock.calls[0][1]).toEqual({ emailAvisos: 'a@b.br', telefone: null });
  });
});

describe('telefone', () => {
  it('máscara progressiva', () => {
    expect(formatPhone('')).toBe('');
    expect(formatPhone('6')).toBe('(6');
    expect(formatPhone('659')).toBe('(65) 9');
    expect(formatPhone('6599999')).toBe('(65) 9 9999');
    expect(formatPhone('65999990000123')).toBe('(65) 9 9999-0000');
  });
  it('validação', () => {
    expect(isValidPhone('(65) 9 9999-0000')).toBe(true);
    expect(isValidPhone('(65) 9 9999-000')).toBe(false);
  });
});
