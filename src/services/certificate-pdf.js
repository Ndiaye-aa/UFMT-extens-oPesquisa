// @ts-check
/**
 * Certificado em PDF gerado no navegador (modo demonstração do RF14).
 * Reproduz o u-cert do Design System; o PDF oficial e assinado é do back-end.
 */
import { formatDate } from '../utils/format.js';

/** Cores do DS (tokens.css) em RGB, para o jsPDF. */
const PURPLE = [58, 58, 152];
const INK = [38, 42, 45];
const MUTED = [91, 96, 104];

const MODALIDADE_TEXTO = /** @type {Record<string, string>} */ ({
  EXTENSAO: 'de extensão',
  PESQUISA: 'de pesquisa',
});

/** @param {string} url */
async function toDataUrl(url) {
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(/** @type {string} */ (r.result));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Link de validação do código, no mesmo endereço em que o app está publicado. @param {string} code */
export const validationUrl = (code) => `${location.origin}${location.pathname}#/validar/${code}`;

/** Nome do arquivo: certificado-robotica-nas-escolas.pdf @param {string} titulo */
export const fileName = (titulo) =>
  `certificado-${titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50)}.pdf`;

/**
 * Monta o PDF do certificado (sem baixar).
 * @param {{ nome: string, rga: string | null, horas: number, codigoVerificador: string, emitidoEm: string, project: { titulo: string, modalidade: string, periodo: string, docente: string } }} c
 * @returns {Promise<import('jspdf').jsPDF>}
 */
export async function buildCertificate(c) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  doc.setProperties({
    title: `Certificado · ${c.project.titulo}`,
    subject: c.codigoVerificador,
    author: 'UFMT · Pró-Reitoria de Extensão',
  });

  doc.setDrawColor(...PURPLE);
  doc.setLineWidth(2.2);
  doc.rect(10, 10, W - 20, H - 20);
  doc.setLineWidth(0.3);
  doc.rect(14, 14, W - 28, H - 28);

  const emblem = await toDataUrl(`${import.meta.env.BASE_URL}img/ufmt-emblema.png`);
  if (emblem) doc.addImage(emblem, 'PNG', W / 2 - 11, 22, 22, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text('UNIVERSIDADE FEDERAL DE MATO GROSSO · PRÓ-REITORIA DE EXTENSÃO', W / 2, 54, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(...PURPLE);
  doc.text('CERTIFICADO', W / 2, 72, { align: 'center', charSpace: 2 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.setTextColor(...INK);
  const texto =
    `Certificamos que ${c.nome}${c.rga ? `, RGA ${c.rga},` : ''} participou do projeto ` +
    `${MODALIDADE_TEXTO[c.project.modalidade] ?? ''} ${c.project.titulo}, no período de ${c.project.periodo}, ` +
    `com carga horária de ${c.horas} horas.`;
  doc.text(doc.splitTextToSize(texto, W - 90), W / 2, 92, { align: 'center', lineHeightFactor: 1.5 });

  const y = 150;
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.3);
  doc.line(W / 2 - 95, y, W / 2 - 15, y);
  doc.line(W / 2 + 15, y, W / 2 + 95, y);
  doc.setFontSize(10);
  doc.text(c.project.docente, W / 2 - 55, y + 6, { align: 'center' });
  doc.setTextColor(...MUTED);
  doc.text('Coordenador(a) do projeto', W / 2 - 55, y + 11, { align: 'center' });
  doc.setTextColor(...INK);
  doc.text('Pró-Reitoria de Extensão', W / 2 + 55, y + 6, { align: 'center' });

  doc.setFont('courier', 'bold');
  doc.setFontSize(11);
  doc.text(`Código verificador: ${c.codigoVerificador}`, W / 2, H - 34, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const url = validationUrl(c.codigoVerificador);
  doc.textWithLink(`Valide em ${url}`, W / 2 - doc.getTextWidth(`Valide em ${url}`) / 2, H - 27, { url });
  doc.text(`Emitido em ${formatDate(c.emitidoEm)} · versão de demonstração`, W / 2, H - 21, {
    align: 'center',
  });

  return doc;
}

/**
 * Monta e baixa o PDF.
 * @param {Parameters<typeof buildCertificate>[0]} c
 */
export async function downloadCertificate(c) {
  const doc = await buildCertificate(c);
  doc.save(fileName(c.project.titulo));
  return doc;
}
