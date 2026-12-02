// @ts-check
/** Vocabulário do domínio: rótulo, cor e ícone de cada estado (status sempre com ícone + palavra). */

/** @typedef {'success' | 'warning' | 'danger' | 'neutral' | 'primary' | 'purple' | 'indigo'} Variant */
/** @typedef {{ label: string, variant: Variant, icon?: string }} StatusInfo */

/** @type {Record<string, StatusInfo>} */
export const MODALIDADE = {
  EXTENSAO: { label: 'Extensão', variant: 'purple' },
  PESQUISA: { label: 'Pesquisa', variant: 'indigo' },
};

/** @type {Record<string, StatusInfo>} */
export const SITUACAO_PROJETO = {
  RASCUNHO: { label: 'Rascunho', variant: 'neutral', icon: 'fa-pen' },
  EM_APROVACAO: { label: 'Em aprovação', variant: 'warning', icon: 'fa-hourglass-half' },
  REPROVADA: { label: 'Não aprovada', variant: 'danger', icon: 'fa-xmark' },
  INSCRICOES_ABERTAS: { label: 'Inscrições abertas', variant: 'success', icon: 'fa-circle-check' },
  EM_ANDAMENTO: { label: 'Em andamento', variant: 'primary', icon: 'fa-spinner' },
  ENCERRADO: { label: 'Encerrado', variant: 'neutral', icon: 'fa-lock' },
};

/** Situações que o discente vê no catálogo (RF06). */
export const SITUACOES_CATALOGO = ['INSCRICOES_ABERTAS', 'EM_ANDAMENTO', 'ENCERRADO'];

const DIAS = /** @type {Record<string, string>} */ ({
  SEG: 'seg',
  TER: 'ter',
  QUA: 'qua',
  QUI: 'qui',
  SEX: 'sex',
  SAB: 'sáb',
});

/** "14:00" → "14h"; "18:30" → "18h30". @param {string} hhmm */
const hora = (hhmm) => {
  const [h, m] = hhmm.split(':');
  return `${Number(h)}h${m === '00' ? '' : m}`;
};

/** @typedef {{ dia: string, inicio: string, fim: string }} Horario */

/** "qui 14h–16h" @param {Horario} h */
export const formatHorario = (h) => `${DIAS[h.dia] ?? h.dia.toLowerCase()} ${hora(h.inicio)}–${hora(h.fim)}`;

/** Turno de um horário, no mesmo código da disponibilidade do discente: "QUI-TARDE". @param {Horario} h */
export function turnoDe(h) {
  const hour = Number(h.inicio.split(':')[0]);
  const turno = hour < 12 ? 'MANHA' : hour < 18 ? 'TARDE' : 'NOITE';
  return `${h.dia}-${turno}`;
}

/** "120 h" ou "20 h/sem" como no catálogo. @param {{ cargaHoraria: number, cargaSemanal?: number | null }} p */
export const cargaLabel = (p) => (p.cargaSemanal ? `${p.cargaSemanal} h/sem` : `${p.cargaHoraria} h`);

/** @type {Record<string, StatusInfo>} */
export const STATUS_INSCRICAO = {
  EM_ANALISE: { label: 'Em análise', variant: 'warning', icon: 'fa-hourglass-half' },
  APROVADA: { label: 'Aprovada', variant: 'success', icon: 'fa-check' },
  INDEFERIDA: { label: 'Indeferida', variant: 'danger', icon: 'fa-xmark' },
  DESLIGADA: { label: 'Desligada', variant: 'danger', icon: 'fa-user-minus' },
  CONCLUIDA: { label: 'Concluída', variant: 'primary', icon: 'fa-award' },
  CANCELADA: { label: 'Cancelada', variant: 'neutral', icon: 'fa-ban' },
};

/** Inscrições que ainda contam (impedem nova inscrição no mesmo projeto). */
export const INSCRICAO_ATIVA = ['EM_ANALISE', 'APROVADA'];

export const DIAS_SEMANA = /** @type {const} */ ([
  ['SEG', 'Seg', 'Segunda'],
  ['TER', 'Ter', 'Terça'],
  ['QUA', 'Qua', 'Quarta'],
  ['QUI', 'Qui', 'Quinta'],
  ['SEX', 'Sex', 'Sexta'],
]);
export const TURNOS = /** @type {const} */ ([
  ['MANHA', 'Manhã'],
  ['TARDE', 'Tarde'],
  ['NOITE', 'Noite'],
]);

/** @type {Record<string, StatusInfo>} */
export const STATUS_RELATORIO = {
  PENDENTE: { label: 'Pendente', variant: 'warning', icon: 'fa-pen' },
  ATRASADO: { label: 'Atrasado', variant: 'danger', icon: 'fa-triangle-exclamation' },
  ENVIADO: { label: 'Enviado', variant: 'primary', icon: 'fa-paper-plane' },
  ACEITO: { label: 'Aceito', variant: 'success', icon: 'fa-check' },
};

/** @type {Record<string, string>} */
export const TIPO_BOLSA = { CNPQ: 'CNPq', PROEC: 'PROEC' };

/** Modalidade padrão de cada fonte de bolsa. */
export const MODALIDADE_BOLSA = /** @type {Record<string, string>} */ ({ CNPQ: 'PIBIC', PROEC: 'PIBEX' });

/** @type {Record<string, { label: string, icon: string }>} */
export const TIPO_AVISO = {
  REUNIAO: { label: 'Reunião', icon: 'fa-calendar-day' },
  PRAZO: { label: 'Prazo', icon: 'fa-hourglass-half' },
  INSCRICAO: { label: 'Inscrição', icon: 'fa-clipboard-check' },
  CERTIFICADO: { label: 'Certificado', icon: 'fa-award' },
  BOLSA: { label: 'Bolsa', icon: 'fa-hand-holding-dollar' },
  PROPOSTA: { label: 'Proposta', icon: 'fa-file-signature' },
};
