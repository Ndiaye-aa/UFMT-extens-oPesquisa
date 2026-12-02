// @ts-check
/** Regras puras do docente (seleção, proposta, frequência). Usadas pela tela e pelo mock. */
import { today } from '../utils/clock.js';

/** Status que ocupam vaga. */
export const OCUPA_VAGA = ['APROVADA', 'CONCLUIDA'];

/**
 * Quantas aprovações ainda cabem (RF18: aprovações param no limite de vagas).
 * @param {{ vagas: number }} project
 * @param {{ status: string }[]} enrollments inscrições do projeto
 */
export function vagasRestantes(project, enrollments) {
  const ocupadas = enrollments.filter((e) => OCUPA_VAGA.includes(e.status)).length;
  return Math.max(0, project.vagas - ocupadas);
}

/** Motivo de indeferimento/desligamento: o discente lê este texto, então precisa dizer algo. */
export const MOTIVO_MIN = 10;

/** @param {string | null | undefined} motivo */
export const motivoValido = (motivo) => String(motivo ?? '').trim().length >= MOTIVO_MIN;

/** Períodos letivos que a proposta pode escolher, a partir de hoje. @param {string} [on] */
export function periodosDisponiveis(on = today()) {
  const year = Number(on.slice(0, 4));
  const sem = Number(on.slice(5, 7)) <= 6 ? 1 : 2;
  const out = [];
  for (let i = 0, y = year, s = sem; i < 3; i++) {
    out.push(`${y}/${s}`);
    if (s === 2) {
      y++;
      s = 1;
    } else s = 2;
  }
  return out;
}

/**
 * @typedef {{
 *   titulo?: string, modalidade?: string, periodo?: string, unidade?: string, bloco?: string,
 *   descricao?: string, objetivos?: string[], vagas?: number, cargaHoraria?: number,
 *   inscricoesInicio?: string, inscricoesFim?: string,
 *   requisitos?: { semestreMin?: number, coeficienteMin?: number, horarios?: { dia: string, inicio: string, fim: string }[] },
 *   plano?: { etapa: string, periodo: string }[],
 * }} ProposalInput
 */

/**
 * Valida a proposta (RF16). Devolve { campo: mensagem }; vazio = válida.
 * Os nomes dos campos são os do formulário, para a tela marcar cada um.
 * @param {ProposalInput} p
 * @param {string} [on] hoje (ISO)
 */
export function validateProposal(p, on = today()) {
  /** @type {Record<string, string>} */
  const e = {};
  const titulo = String(p.titulo ?? '').trim();
  if (titulo.length < 10) e.titulo = 'Dê um título com pelo menos 10 caracteres.';
  if (!['EXTENSAO', 'PESQUISA'].includes(String(p.modalidade))) e.modalidade = 'Escolha a modalidade.';
  if (!periodosDisponiveis(on).includes(String(p.periodo))) e.periodo = 'Escolha um período letivo.';
  if (!String(p.unidade ?? '').trim()) e.unidade = 'Informe a unidade acadêmica.';
  if (String(p.descricao ?? '').trim().length < 30)
    e.descricao = 'Descreva o projeto em pelo menos 30 caracteres.';
  if (
    !Number.isInteger(p.vagas) ||
    /** @type {number} */ (p.vagas) < 1 ||
    /** @type {number} */ (p.vagas) > 200
  )
    e.vagas = 'Informe um número de vagas entre 1 e 200.';
  if (!Number.isInteger(p.cargaHoraria) || /** @type {number} */ (p.cargaHoraria) < 1)
    e.cargaHoraria = 'Informe a carga horária total em horas.';
  const ini = String(p.inscricoesInicio ?? '');
  const fim = String(p.inscricoesFim ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ini)) e.inscricoesInicio = 'Informe o início das inscrições.';
  else if (ini < on) e.inscricoesInicio = 'O início não pode ser no passado.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fim)) e.inscricoesFim = 'Informe o fim das inscrições.';
  else if (ini && fim < ini) e.inscricoesFim = 'O fim precisa ser depois do início.';
  const r = p.requisitos ?? {};
  if (
    !Number.isInteger(r.semestreMin) ||
    /** @type {number} */ (r.semestreMin) < 1 ||
    /** @type {number} */ (r.semestreMin) > 12
  )
    e.semestreMin = 'Escolha o semestre mínimo.';
  if (
    typeof r.coeficienteMin !== 'number' ||
    Number.isNaN(r.coeficienteMin) ||
    r.coeficienteMin < 0 ||
    r.coeficienteMin > 10
  )
    e.coeficienteMin = 'Use um coeficiente entre 0 e 10.';
  for (const h of r.horarios ?? []) {
    if (!/^\d{2}:\d{2}$/.test(h.inicio) || !/^\d{2}:\d{2}$/.test(h.fim) || h.fim <= h.inicio) {
      e.horarios = 'Cada horário precisa de início antes do fim.';
      break;
    }
  }
  const plano = (p.plano ?? []).filter((s) => String(s.etapa ?? '').trim());
  if (!plano.length) e.plano = 'Inclua pelo menos uma etapa no plano de trabalho.';
  else if (plano.some((s) => !String(s.periodo ?? '').trim())) e.plano = 'Informe o período de cada etapa.';
  return e;
}

/**
 * Resumo da chamada de uma reunião: "3 de 4 presentes".
 * @param {{ presente: boolean | null }[]} rows
 */
export function attendanceSummary(rows) {
  const presentes = rows.filter((r) => r.presente).length;
  return { presentes, total: rows.length };
}
