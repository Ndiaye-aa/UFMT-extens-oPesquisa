import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as svc from '../../src/services/enrollment.service.js';
import { emit } from '../../src/state/store.js';
import { useSeeds } from './setup-mock.js';
import { setSession } from '../../src/state/session.js';

beforeEach(async () => {
  await useSeeds();
  setSession({
    user: { id: 'u-thiago', nome: 'Thiago', email: 'a@x', role: 'DISCENTE' },
    token: 'mock.u-thiago',
  });
});

describe('enrollment.service', () => {
  it('inscreve, lista e cancela pelo client', async () => {
    const e = await svc.enroll('p-robotica', { interesse: '   ' });
    expect(e.interesse).toBeNull();
    expect((await svc.listMyEnrollments())[0].id).toBe(e.id);
    expect((await svc.cancelEnrollment(e.id)).status).toBe('CANCELADA');
    expect((await svc.enroll('p-robotica')).status).toBe('EM_ANALISE');
  });
  it('ouve mudanças na mesma aba e em outra aba (evento storage)', () => {
    const fn = vi.fn();
    const off = svc.onEnrollmentsChanged(fn);
    emit('data:enrollments');
    window.dispatchEvent(new StorageEvent('storage', { key: 'ufmt:v2:enrollments' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'ufmt:v2:users' }));
    expect(fn).toHaveBeenCalledTimes(2);
    off();
    emit('data:enrollments');
    window.dispatchEvent(new StorageEvent('storage', { key: 'ufmt:v2:enrollments' }));
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
