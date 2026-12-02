// @ts-check
/**
 * Tipos da API (espelho de docs/openapi.yaml, que é a fonte da verdade).
 *
 * @typedef {'DISCENTE' | 'DOCENTE' | 'COORDENACAO'} Role
 * @typedef {'EXTENSAO' | 'PESQUISA'} Modalidade
 * @typedef {'RASCUNHO' | 'EM_APROVACAO' | 'REPROVADA' | 'INSCRICOES_ABERTAS' | 'EM_ANDAMENTO' | 'ENCERRADO'} SituacaoProjeto
 * @typedef {'EM_ANALISE' | 'APROVADA' | 'INDEFERIDA' | 'DESLIGADA' | 'CONCLUIDA' | 'CANCELADA'} StatusInscricao
 * @typedef {{ code: string, message: string, fields?: Record<string, string> }} ApiErrorBody
 * @typedef {{ id: string, nome: string }} PersonRef
 * @typedef {{ id: string, cpf: string, nome: string, email: string, role: Role }} User
 * @typedef {{ userId: string, rga: string, curso: string, semestre: number, coeficiente: number, disponibilidade: string[] }} AcademicRecord
 * @typedef {User & { contato: { emailAvisos: string, telefone: string | null }, academicRecord: AcademicRecord | null, bolsas: Grant[] }} Me
 * @typedef {{ dia: string, inicio: string, fim: string }} Horario
 * @typedef {{
 *   id: string, titulo: string, modalidade: Modalidade, situacao: SituacaoProjeto,
 *   docenteId: string, docente: PersonRef | null, unidade: string, bloco: string | null,
 *   periodo: string, periodoDescricao?: string, cargaHoraria: number, cargaSemanal: number | null,
 *   vagas: number, vagasOcupadas: number, vagasRestantes: number,
 *   inscricoesInicio: string, inscricoesFim: string, encerradoEm?: string,
 *   descricao: string, objetivos: string[], palavrasChave: string[],
 *   plano: { etapa: string, periodo: string }[],
 *   requisitos: { semestreMin: number, coeficienteMin: number, horarios: Horario[] },
 * }} Project
 * @typedef {Project & { minhaInscricao: { id: string, status: StatusInscricao, criadoEm: string } | null }} ProjectDetail
 * @typedef {{ items: Project[], total: number, page: number, pages: number, pageSize: number, facets: { docentes: PersonRef[], unidades: string[] } }} ProjectPage
 * @typedef {{
 *   id: string, projectId: string, userId: string, status: StatusInscricao, motivo: string | null,
 *   criadoEm: string, interesse: string | null,
 *   project: { id: string, titulo: string, modalidade: Modalidade, situacao: SituacaoProjeto, docente: PersonRef | null },
 * }} Enrollment
 * @typedef {{ id: string, projectId: string, userId: string, tipo: 'CNPQ' | 'PROEC', inicio: string, fim: string | null }} Grant
 */
export {};
