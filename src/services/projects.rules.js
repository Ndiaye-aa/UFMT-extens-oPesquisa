// @ts-check
/** Regras puras de projeto: usadas pela tela e pelo mock (o "servidor"). Sem dependência de api/. */
import { today } from '../utils/clock.js';
import { formatDayMonth } from '../utils/format.js';

/**
 * Texto do rodapé do cartão: "4 de 8 vagas · até 15/03", "Vagas preenchidas", "Encerrado em 30/06".
 * @param {{ situacao: string, vagas: number, vagasRestantes: number, inscricoesFim: string, encerradoEm?: string }} p
 */
export function vagasLabel(p) {
  if (p.situacao === 'ENCERRADO')
    return p.encerradoEm ? `Encerrado em ${formatDayMonth(p.encerradoEm)}` : 'Encerrado';
  if (p.vagasRestantes === 0) return 'Vagas preenchidas';
  if (p.situacao !== 'INSCRICOES_ABERTAS') return 'Inscrições encerradas';
  return `${p.vagasRestantes} de ${p.vagas} ${p.vagas === 1 ? 'vaga' : 'vagas'} · até ${formatDayMonth(p.inscricoesFim)}`;
}

/**
 * Se dá para se inscrever hoje: inscrições abertas, dentro do prazo e com vaga.
 * @param {{ situacao: string, vagasRestantes: number, inscricoesInicio: string, inscricoesFim: string }} p
 * @param {string} [on] data ISO (padrão: hoje da demonstração)
 */
export function inscricoesAbertas(p, on = today()) {
  return (
    p.situacao === 'INSCRICOES_ABERTAS' &&
    p.vagasRestantes > 0 &&
    on >= p.inscricoesInicio.slice(0, 10) &&
    on <= p.inscricoesFim.slice(0, 10)
  );
}
