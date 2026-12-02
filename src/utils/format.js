// @ts-check
const dateFmt = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});
const shortFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** @param {string | Date} iso */
const toDate = (iso) => (iso instanceof Date ? iso : new Date(iso));

/** 02/03/2027 @param {string | Date} iso */
export const formatDate = (iso) => dateFmt.format(toDate(iso));

/** 15/03 @param {string | Date} iso */
export const formatDayMonth = (iso) => shortFmt.format(toDate(iso));

/** "MAR" e "18" para o selo de data da linha do tempo. @param {string | Date} iso */
export function dateBadge(iso) {
  const d = toDate(iso);
  return { month: MONTHS[d.getUTCMonth()].toUpperCase(), day: String(d.getUTCDate()).padStart(2, '0') };
}

/** 120 h @param {number} hours */
export const formatHours = (hours) => `${Number(hours || 0).toLocaleString('pt-BR')} h`;

/** 6,62 @param {number} value */
export const formatCoef = (value) =>
  Number(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 92% @param {number} ratio 0..1 */
export const formatPercent = (ratio) => `${Math.round(ratio * 100)}%`;

/** 3º @param {number} n */
export const ordinal = (n) => `${n}º`;

/** Fuso do campus Cuiabá: reuniões são marcadas e mostradas no horário local. */
export const TIMEZONE = 'America/Cuiaba';
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TIMEZONE });
const weekdayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: TIMEZONE });
const localDateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE });

/** "14h" ou "14h30" no horário de Cuiabá. @param {string | Date} iso */
export function formatTime(iso) {
  const [h, m] = timeFmt.format(toDate(iso)).split(':');
  return `${Number(h)}h${m === '00' ? '' : m}`;
}

/** "qui, 18/03 às 14h" @param {string | Date} iso */
export const formatMeeting = (iso) =>
  `${weekdayFmt.format(toDate(iso)).replace('.', '')}, ${localDayMonth(iso)} às ${formatTime(iso)}`;

/** Data local (Cuiabá) em AAAA-MM-DD. @param {string | Date} iso */
export const localDate = (iso) => localDateFmt.format(toDate(iso));

/** 18/03 no fuso de Cuiabá. @param {string | Date} iso */
const localDayMonth = (iso) => localDate(iso).slice(5).split('-').reverse().join('/');

/** Data e hora digitadas em Cuiabá (UTC−4, sem horário de verão) → ISO UTC. @param {string} date AAAA-MM-DD @param {string} time HH:MM */
export const cuiabaToIso = (date, time) => new Date(`${date}T${time}:00-04:00`).toISOString();
