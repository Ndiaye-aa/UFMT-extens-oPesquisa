// @ts-check
import { ApiError } from '../../errors.js';
import { all, save, newId } from '../db.js';
import { sha256 } from '../crypto.js';
import { isValidCpf, onlyDigits } from '../../../utils/cpf.js';

/** Código fixo de recuperação no modo demonstração. */
export const DEMO_RESET_CODE = '123456';

/** @param {any} user */
const publicUser = ({ passwordHash: _omit, ...user }) => user;

/** @param {string} email */
const maskEmail = (email) => email.replace(/^(.{2}).*(@.*)$/, '$1***$2');

/** @param {any} body */
function requireCpf(body) {
  if (!isValidCpf(body?.cpf))
    throw new ApiError(422, 'VALIDATION', 'Confira o CPF.', { cpf: 'CPF inválido. Confira os dígitos.' });
  return onlyDigits(body.cpf);
}

/** @type {import('../router.js').Route[]} */
export default [
  {
    method: 'POST',
    path: '/auth/login',
    public: true,
    async handle({ body }) {
      const cpf = requireCpf(body);
      const user = all('users').find((/** @type {any} */ u) => u.cpf === cpf);
      if (!user || user.passwordHash !== (await sha256(String(body.senha ?? '')))) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'CPF ou senha incorretos.');
      }
      return { token: `mock.${user.id}`, user: publicUser(user) };
    },
  },
  {
    method: 'POST',
    path: '/auth/register',
    public: true,
    async handle({ body }) {
      const cpf = requireCpf(body);
      /** @type {Record<string, string>} */
      const fields = {};
      if (!String(body.nome ?? '').trim()) fields.nome = 'Informe seu nome completo.';
      if (!/^\S+@\S+\.\S+$/.test(String(body.email ?? ''))) fields.email = 'Informe um e-mail válido.';
      if (String(body.senha ?? '').length < 8) fields.senha = 'A senha precisa de pelo menos 8 caracteres.';
      if (Object.keys(fields).length) throw new ApiError(422, 'VALIDATION', 'Confira os campos.', fields);
      const users = all('users');
      if (users.some((/** @type {any} */ u) => u.cpf === cpf)) {
        throw new ApiError(409, 'CPF_TAKEN', 'Já existe cadastro com este CPF.', {
          cpf: 'CPF já cadastrado. Use "Esqueci minha senha".',
        });
      }
      const user = {
        id: newId('u'),
        cpf,
        nome: String(body.nome).trim(),
        email: String(body.email).trim(),
        role: 'DISCENTE',
        passwordHash: await sha256(body.senha),
      };
      save('users', [...users, user]);
      return { token: `mock.${user.id}`, user: publicUser(user) };
    },
  },
  {
    method: 'POST',
    path: '/auth/password-reset',
    public: true,
    async handle({ body }) {
      const cpf = requireCpf(body);
      const user = all('users').find((/** @type {any} */ u) => u.cpf === cpf);
      // Resposta igual com ou sem cadastro, para não revelar quais CPFs existem.
      return { emailMasked: user ? maskEmail(user.email) : null };
    },
  },
  {
    method: 'POST',
    path: '/auth/password-reset/confirm',
    public: true,
    async handle({ body }) {
      const cpf = requireCpf(body);
      if (body.codigo !== DEMO_RESET_CODE)
        throw new ApiError(422, 'VALIDATION', 'Código inválido.', { codigo: 'Código inválido ou expirado.' });
      if (String(body.novaSenha ?? '').length < 8) {
        throw new ApiError(422, 'VALIDATION', 'Senha curta.', {
          novaSenha: 'A senha precisa de pelo menos 8 caracteres.',
        });
      }
      const users = all('users');
      const user = users.find((/** @type {any} */ u) => u.cpf === cpf);
      if (!user)
        throw new ApiError(422, 'VALIDATION', 'Código inválido.', { codigo: 'Código inválido ou expirado.' });
      user.passwordHash = await sha256(body.novaSenha);
      save('users', users);
      return { ok: true };
    },
  },
];
