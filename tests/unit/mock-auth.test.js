import { describe, it, expect, beforeEach } from 'vitest';
import { createMockAdapter } from '../../src/api/mock-adapter.js';
import { all } from '../../src/api/mock/db.js';
import { DEMO_RESET_CODE } from '../../src/api/mock/handlers/auth.js';
import { useSeeds } from './setup-mock.js';

let token;
const api = createMockAdapter({ getToken: () => token, latency: [0, 0] });
const THIAGO = '052.341.798-50';

beforeEach(async () => {
  token = undefined;
  await useSeeds();
});

describe('mock · auth', () => {
  it('login com a senha demo devolve token e nunca o hash', async () => {
    const res = await api.request('POST', '/auth/login', { cpf: THIAGO, senha: 'demo1234' });
    expect(res.token).toBe('mock.u-thiago');
    expect(res.user.role).toBe('DISCENTE');
    expect(res.user).not.toHaveProperty('passwordHash');
  });
  it('senha errada e CPF inválido', async () => {
    await expect(api.request('POST', '/auth/login', { cpf: THIAGO, senha: 'x' })).rejects.toMatchObject({
      status: 401,
    });
    await expect(api.request('POST', '/auth/login', { cpf: '123', senha: 'x' })).rejects.toMatchObject({
      status: 422,
      fields: { cpf: expect.any(String) },
    });
  });
  it('rota protegida exige token; /me traz o registro acadêmico', async () => {
    await expect(api.request('GET', '/me')).rejects.toMatchObject({ status: 401 });
    token = 'mock.u-thiago';
    const me = await api.request('GET', '/me');
    expect(me.academicRecord.rga).toBe('202511310001');
    expect(me.academicRecord.coeficiente).toBe(6.62);
  });
  it('cadastro valida, cria discente e recusa CPF repetido', async () => {
    const before = all('users').length;
    await expect(
      api.request('POST', '/auth/register', { cpf: '529.982.247-25', nome: '', email: 'x', senha: '1' }),
    ).rejects.toMatchObject({
      fields: { nome: expect.any(String), email: expect.any(String), senha: expect.any(String) },
    });
    const res = await api.request('POST', '/auth/register', {
      cpf: '52998224725',
      nome: 'Nova Pessoa',
      email: 'n@ufmt.br',
      senha: 'segura123',
    });
    expect(res.user.role).toBe('DISCENTE');
    expect(all('users')).toHaveLength(before + 1);
    await expect(
      api.request('POST', '/auth/register', {
        cpf: '52998224725',
        nome: 'X',
        email: 'n@ufmt.br',
        senha: 'segura123',
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(JSON.stringify(localStorage)).not.toContain('segura123');
  });
  it('recuperação de senha em duas etapas', async () => {
    expect(await api.request('POST', '/auth/password-reset', { cpf: THIAGO })).toEqual({
      emailMasked: 'th***@sou.ufmt.br',
    });
    expect(await api.request('POST', '/auth/password-reset', { cpf: '52998224725' })).toEqual({
      emailMasked: null,
    });
    await expect(
      api.request('POST', '/auth/password-reset/confirm', {
        cpf: THIAGO,
        codigo: '000000',
        novaSenha: 'novasenha1',
      }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      api.request('POST', '/auth/password-reset/confirm', {
        cpf: THIAGO,
        codigo: DEMO_RESET_CODE,
        novaSenha: 'curta',
      }),
    ).rejects.toMatchObject({ status: 422 });
    await api.request('POST', '/auth/password-reset/confirm', {
      cpf: THIAGO,
      codigo: DEMO_RESET_CODE,
      novaSenha: 'novasenha1',
    });
    await expect(
      api.request('POST', '/auth/login', { cpf: THIAGO, senha: 'novasenha1' }),
    ).resolves.toHaveProperty('token');
  });
  it('endpoint inexistente → 404; falha simulada → 503', async () => {
    await expect(api.request('GET', '/nada')).rejects.toMatchObject({ status: 404 });
    const flaky = createMockAdapter({ getToken: () => undefined, latency: [0, 0], failRate: 1 });
    await expect(flaky.request('POST', '/auth/login', {})).rejects.toMatchObject({ status: 503 });
  });
  it('resposta é cópia: alterar não muda o banco', async () => {
    token = 'mock.u-thiago';
    const me = await api.request('GET', '/me');
    me.academicRecord.coeficiente = 10;
    expect((await api.request('GET', '/me')).academicRecord.coeficiente).toBe(6.62);
  });
});
