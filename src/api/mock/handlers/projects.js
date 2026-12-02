// @ts-check
import { ApiError } from '../../errors.js';
import { all } from '../db.js';
import { matchesQuery, normalize } from '../../../utils/text.js';
import { SITUACOES_CATALOGO } from '../../../services/labels.js';

export const PAGE_SIZE = 12;
const RANK = /** @type {Record<string, number>} */ ({ INSCRICOES_ABERTAS: 0, EM_ANDAMENTO: 1, ENCERRADO: 2 });
const OCUPA_VAGA = ['APROVADA', 'CONCLUIDA'];

/** Projeto com docente e vagas calculadas, como a API vai devolver. @param {any} p */
export function toDto(p) {
  const docente = all('users').find((/** @type {any} */ u) => u.id === p.docenteId);
  const ocupadas = all('enrollments').filter(
    (/** @type {any} */ e) => e.projectId === p.id && OCUPA_VAGA.includes(e.status),
  ).length;
  return {
    ...p,
    docente: docente ? { id: docente.id, nome: docente.nome } : null,
    vagasOcupadas: ocupadas,
    vagasRestantes: Math.max(0, p.vagas - ocupadas),
  };
}

/** @param {any} user @param {any} project */
const canSee = (user, project) =>
  SITUACOES_CATALOGO.includes(project.situacao) ||
  user.role === 'COORDENACAO' ||
  project.docenteId === user.id;

/** @type {import('../router.js').Route[]} */
export default [
  {
    method: 'GET',
    path: '/projects',
    async handle({ query }) {
      const q = query.get('q') ?? '';
      const f = {
        modalidade: query.get('modalidade') || null,
        situacao: query.get('situacao') || null,
        docente: query.get('docente') || null,
        unidade: query.get('unidade') || null,
      };
      const page = Math.max(1, Number(query.get('page')) || 1);
      const visible = all('projects')
        .filter((/** @type {any} */ p) => SITUACOES_CATALOGO.includes(p.situacao))
        .map(toDto);

      const items = visible
        .filter(
          (p) =>
            (!f.modalidade || p.modalidade === f.modalidade) &&
            (!f.situacao || p.situacao === f.situacao) &&
            (!f.docente || p.docenteId === f.docente) &&
            (!f.unidade || normalize(p.unidade) === normalize(f.unidade)) &&
            matchesQuery(q, [p.titulo, p.descricao, p.palavrasChave, p.docente?.nome, p.unidade]),
        )
        .sort(
          (a, b) =>
            RANK[a.situacao] - RANK[b.situacao] ||
            (a.situacao === 'ENCERRADO'
              ? b.inscricoesFim.localeCompare(a.inscricoesFim)
              : a.inscricoesFim.localeCompare(b.inscricoesFim)) ||
            a.titulo.localeCompare(b.titulo),
        );

      const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
      const current = Math.min(page, pages);
      /** Opções dos filtros a partir do que o discente pode ver. */
      const docentes = [...new Map(visible.map((p) => [p.docente?.id, p.docente])).values()]
        .filter(Boolean)
        .sort((a, b) =>
          a.nome.replace(/^Prof\S* \S+ /, '').localeCompare(b.nome.replace(/^Prof\S* \S+ /, '')),
        );
      const unidades = [...new Set(visible.map((p) => p.unidade))].sort((a, b) => a.localeCompare(b));

      return {
        items: items.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
        total: items.length,
        page: current,
        pages,
        pageSize: PAGE_SIZE,
        facets: { docentes, unidades },
      };
    },
  },
  {
    method: 'GET',
    path: '/projects/:id',
    async handle({ params, user }) {
      const project = all('projects').find((/** @type {any} */ p) => p.id === params.id);
      // Projeto que o perfil não pode ver responde igual a inexistente.
      if (!project || !canSee(user, project)) throw new ApiError(404, 'NOT_FOUND', 'Projeto não encontrado.');
      // A inscrição do próprio usuário vem junto, para o detalhe mostrar o status no lugar do botão.
      const mine = all('enrollments').find(
        (/** @type {any} */ e) =>
          e.projectId === project.id && e.userId === user.id && e.status !== 'CANCELADA',
      );
      return {
        ...toDto(project),
        minhaInscricao: mine ? { id: mine.id, status: mine.status, criadoEm: mine.criadoEm } : null,
      };
    },
  },
];
