// @ts-check
import { ApiError } from '../../errors.js';
import { all, save } from '../db.js';
import { DIAS_SEMANA, TURNOS } from '../../../services/labels.js';
import { grantActive } from '../../../services/progress.rules.js';

const VALID_SLOTS = DIAS_SEMANA.flatMap(([d]) => TURNOS.map(([t]) => `${d}-${t}`));
const EMAIL = /^\S+@\S+\.\S+$/;
const PHONE = /^\(\d{2}\) \d \d{4}-\d{4}$/;

/** Usuário como a API devolve: sem hash, com contato e registro acadêmico. @param {any} user */
export function meDto(user) {
  const { passwordHash: _omit, ...rest } = user;
  const record = all('academic-records').find((/** @type {any} */ r) => r.userId === user.id) ?? null;
  return {
    ...rest,
    contato: {
      emailAvisos: user.contato?.emailAvisos ?? user.email,
      telefone: user.contato?.telefone ?? null,
    },
    academicRecord: record,
    bolsas: all('grants')
      .filter((/** @type {any} */ g) => g.userId === user.id)
      .map((/** @type {any} */ g) => ({
        id: g.id,
        tipo: g.tipo,
        modalidade: g.modalidade,
        inicio: g.inicio,
        fim: g.fim,
        ativa: grantActive(g),
        projeto: all('projects').find((/** @type {any} */ p) => p.id === g.projectId)?.titulo ?? '—',
      }))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => b.inicio.localeCompare(a.inicio)),
  };
}

/** @type {import('../router.js').Route[]} */
export default [
  {
    method: 'GET',
    path: '/me',
    async handle({ user }) {
      return meDto(user);
    },
  },
  {
    // RF04: só e-mail de avisos e telefone. Qualquer outro campo é ignorado (RNF10).
    method: 'PATCH',
    path: '/me/contact',
    async handle({ user, body }) {
      const emailAvisos = String(body?.emailAvisos ?? '').trim();
      const telefone = body?.telefone ? String(body.telefone).trim() : null;
      /** @type {Record<string, string>} */
      const fields = {};
      if (!EMAIL.test(emailAvisos)) fields.emailAvisos = 'Informe um e-mail válido.';
      if (telefone && !PHONE.test(telefone)) fields.telefone = 'Use o formato (65) 9 9999-0000.';
      if (Object.keys(fields).length) throw new ApiError(422, 'VALIDATION', 'Confira os campos.', fields);
      const users = all('users');
      const me = users.find((/** @type {any} */ u) => u.id === user.id);
      me.contato = { emailAvisos, telefone };
      save('users', users);
      return meDto(me);
    },
  },
  {
    // RF05: grade de disponibilidade. Dados acadêmicos continuam fora do alcance do discente.
    method: 'PATCH',
    path: '/me/availability',
    async handle({ user, body }) {
      if (user.role !== 'DISCENTE')
        throw new ApiError(403, 'FORBIDDEN', 'Só discentes informam disponibilidade.');
      const slots = Array.isArray(body?.disponibilidade) ? body.disponibilidade : null;
      if (!slots || slots.some((/** @type {unknown} */ s) => !VALID_SLOTS.includes(String(s)))) {
        throw new ApiError(422, 'VALIDATION', 'Disponibilidade inválida.', {
          disponibilidade: 'Horário inválido.',
        });
      }
      const records = all('academic-records');
      const record = records.find((/** @type {any} */ r) => r.userId === user.id);
      if (!record)
        throw new ApiError(409, 'NO_ACADEMIC_RECORD', 'Seu registro acadêmico ainda não foi sincronizado.');
      record.disponibilidade = [...new Set(slots.map(String))].sort(
        (a, b) => VALID_SLOTS.indexOf(a) - VALID_SLOTS.indexOf(b),
      );
      save('academic-records', records);
      return meDto(user);
    },
  },
];
