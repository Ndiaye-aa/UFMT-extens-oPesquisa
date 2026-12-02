import { describe, it, expect, beforeEach } from 'vitest';
import * as auth from '../../src/services/auth.service.js';
import { resetDemoData } from '../../src/services/demo.service.js';
import { getSession } from '../../src/state/session.js';
import { useSeeds } from './setup-mock.js';

beforeEach(useSeeds);

describe('auth.service (via client em modo mock)', () => {
  it('login abre sessão; getMe usa o token; logout limpa', async () => {
    const user = await auth.login({ cpf: '318.204.567-90', senha: 'demo1234', remember: true });
    expect(user.role).toBe('DOCENTE');
    expect(auth.currentUser()?.id).toBe('u-ricardo');
    expect((await auth.getMe()).nome).toBe('Prof. Dr. Ricardo Lima');
    auth.logout();
    expect(getSession()).toBeNull();
  });
  it('cadastro já entra logado; recuperação devolve e-mail mascarado', async () => {
    await auth.register({ cpf: '529.982.247-25', nome: 'Nova', email: 'nova@ufmt.br', senha: 'segura123' });
    expect(auth.currentUser()?.role).toBe('DISCENTE');
    expect((await auth.requestPasswordReset('529.982.247-25')).emailMasked).toBe('no***@ufmt.br');
    await expect(
      auth.confirmPasswordReset({ cpf: '529.982.247-25', codigo: '123456', novaSenha: 'outra1234' }),
    ).resolves.toEqual({ ok: true });
  });
  it('restaurar demo apaga alterações e a sessão', async () => {
    await auth.register({ cpf: '529.982.247-25', nome: 'Nova', email: 'nova@ufmt.br', senha: 'segura123' });
    await resetDemoData();
    expect(getSession()).toBeNull();
    await expect(auth.login({ cpf: '529.982.247-25', senha: 'segura123' })).rejects.toMatchObject({
      status: 401,
    });
  });
});
