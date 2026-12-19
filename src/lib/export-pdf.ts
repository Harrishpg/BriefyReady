import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ExportDocumentData } from './export-markdown';

const TAMIL_SCRIPT_RE = /[\u0B80-\u0BFF]/;

let cachedTamilFontBase64: string | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function loadTamilFontBase64(): Promise<string> {
  if (cachedTamilFontBase64) return cachedTamilFontBase64;
  const response = await fetch('/fonts/NotoSansTamil-Regular.ttf');
  if (!response.ok) {
    throw new Error('Could not load embedded Tamil font file.');
  }
  const buffer = await response.arrayBuffer();
  cachedTamilFontBase64 = arrayBufferToBase64(buffer);
  return cachedTamilFontBase64;
}

export interface PdfExportResult {
  ok: boolean;
  warning?: string;
  error?: string;
}

/**
 * Exports a clean A4 PDF report with embedded Tamil font support,
 * page numbers, complete untruncated brief sections, and trust footer.
 */
export async function exportBriefPdf(data: ExportDocumentData): Promise<PdfExportResult> {
  const hasTamil =
    TAMIL_SCRIPT_RE.test(data.requestText) ||
    data.items.some((i) => TAMIL_SCRIPT_RE.test(i.quote ?? '') || TAMIL_SCRIPT_RE.test(i.quote_secondary ?? ''));

  let tamilFontLoaded = false;
  let fontWarning: string | undefined;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  try {
    const base64 = await loadTamilFontBase64();
    doc.addFileToVFS('NotoSansTamil-Regular.ttf', base64);
    doc.addFont('NotoSansTamil-Regular.ttf', 'NotoSansTamil', 'normal');
    tamilFontLoaded = true;
  } catch {
    if (hasTamil) {
      return {
        ok: false,
        error:
          'We could not load the Tamil font required to render Tamil quotes accurately in PDF. Please use "Download Markdown" instead or try again.',
      };
    }
    fontWarning = 'Embedded Tamil font could not be loaded; exported using standard Latin font.';
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 18;
    }
  };

  const setBodyFontForText = (text: string, size = 10, style: 'normal' | 'bold' = 'normal') => {
    if (tamilFontLoaded && TAMIL_SCRIPT_RE.test(text)) {
      doc.setFont('NotoSansTamil', 'normal');
    } else {
      doc.setFont('helvetica', style);
    }
    doc.setFontSize(size);
  };

  const drawWrappedText = (text: string, size = 9.5, color: [number, number, number] = [30, 41, 59], lineGap = 4.6, style: 'normal' | 'bold' = 'normal') => {
    doc.setTextColor(...color);
    const paragraphs = text.split('\n');
    for (const para of paragraphs) {
      if (para.trim() === '') {
        y += lineGap * 0.6;
        continue;
      }
      setBodyFontForText(para, size, style);
      const wrapped = doc.splitTextToSize(para, contentWidth) as string[];
      for (const line of wrapped) {
        ensureSpace(lineGap + 2);
        doc.text(line, margin, y);
        y += lineGap;
      }
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('BriefReady 4.1', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(15, 118, 110);
  doc.text('Clear Scope. Confident Start.', margin, y + 6);

  const dateStr = new Date().toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${dateStr}`, pageWidth - margin, y, { align: 'right' });
  doc.text(`Readiness: ${data.readiness.score}/100`, pageWidth - margin, y + 5, { align: 'right' });
  if (data.freelancerPhone?.trim()) {
    doc.text(`Contact: ${data.freelancerPhone.trim()}`, pageWidth - margin, y + 10, { align: 'right' });
    y += 16;
  } else {
    y += 12;
  }
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Language note
  if (data.languageNote) {
    drawWrappedText(`Language note: ${data.languageNote}`, 8.5, [15, 118, 110], 4.2, 'bold');
    y += 2;
  }

  // Original Request
  drawWrappedText('Original Client Request', 12, [29, 78, 216], 5.8, 'bold');
  y += 1;
  drawWrappedText(data.requestText, 9.5, [30, 41, 59], 4.6, 'normal');
  y += 4;

  // Analysis Summary table
  ensureSpace(34);
  drawWrappedText('Analysis Summary', 12, [29, 78, 216], 5.8, 'bold');
  drawWrappedText(data.readiness.formula, 8, [71, 85, 105], 4, 'normal');
  y += 1;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Confirmed', 'Unclear', 'Missing', 'Conflict', 'Risk (separate)', 'Readiness Score']],
    body: [
      [
        String(data.readiness.counts.Confirmed),
        String(data.readiness.counts.Unclear),
        String(data.readiness.counts.Missing),
        String(data.readiness.counts.Conflict),
        String(data.readiness.counts.Risk),
        `${data.readiness.score} / 100`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 9, textColor: [15, 23, 42] },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 8;

  // Evidence items
  drawWrappedText('Requirement Analysis Items', 12, [29, 78, 216], 5.8, 'bold');
  y += 1;
  for (const item of data.items) {
    ensureSpace(16);
    const verifyLabel =
      item.verificationStatus === 'verified' && item.primaryRange
        ? `Quote verified — chars ${item.primaryRange.start}–${item.primaryRange.end}`
        : item.verificationStatus === 'rejected'
          ? 'Evidence rejected'
          : 'No quote required';
    drawWrappedText(
      `[${item.category}] ${item.title} (${item.confidence} confidence · ${verifyLabel})`,
      9.5,
      [15, 23, 42],
      4.5,
      'bold'
    );
    if (item.quote) {
      drawWrappedText(`Quote: "${item.quote}"`, 8.5, [15, 118, 110], 4.2, 'normal');
    }
    if (item.quote_secondary) {
      drawWrappedText(`Opposing quote: "${item.quote_secondary}"`, 8.5, [15, 118, 110], 4.2, 'normal');
    }
    drawWrappedText(`Interpretation: ${item.interpretation}`, 8.8, [51, 65, 85], 4.2, 'normal');
    drawWrappedText(`Why it matters: ${item.why_it_matters}`, 8.5, [71, 85, 105], 4.2, 'normal');
    y += 2;
  }

  // Rejected items panel if any
  if (data.rejected.length > 0) {
    ensureSpace(16);
    y += 2;
    drawWrappedText('Rejected by Verifier (Downgraded to Unclear)', 11, [180, 83, 9], 5.5, 'bold');
    for (const r of data.rejected) {
      drawWrappedText(`${r.title} (${r.originalCategory}): ${r.reason}`, 8.5, [146, 64, 14], 4.2, 'normal');
    }
    y += 3;
  }

  // 12-Section Project Brief (never truncated)
  ensureSpace(18);
  y += 2;
  drawWrappedText('12-Section Project Brief', 12, [29, 78, 216], 5.8, 'bold');
  drawWrappedText(
    `${data.brief.counts.filled} of ${data.brief.counts.total} sections filled from verified quotes. (${data.brief.counts.toBeConfirmed} To be confirmed)`,
    8.5,
    [71, 85, 105],
    4.2,
    'normal'
  );
  y += 2;

  for (const section of data.brief.sections) {
    ensureSpace(14);
    drawWrappedText(`${section.number}. ${section.title}`, 10, [15, 23, 42], 4.8, 'bold');
    drawWrappedText(
      section.content,
      9,
      section.content === 'To be confirmed' ? [100, 116, 139] : [30, 41, 59],
      4.4,
      'normal'
    );
    if (section.evidenceIds.length > 0) {
      drawWrappedText(`Verified evidence IDs: ${section.evidenceIds.join(', ')}`, 7.8, [15, 118, 110], 3.8, 'normal');
    }
    y += 2;
  }

  // Prioritised Questions
  ensureSpace(18);
  y += 2;
  drawWrappedText('Prioritised Client Questions', 12, [29, 78, 216], 5.8, 'bold');
  y += 1;
  if (data.questions.length === 0) {
    drawWrappedText('No unresolved client questions.', 9, [71, 85, 105], 4.4, 'normal');
  } else {
    for (const q of data.questions) {
      ensureSpace(12);
      drawWrappedText(
        `[${q.priority}] ${q.text} (${q.linkedCategory} · ${q.linkedItemId})`,
        9,
        [30, 41, 59],
        4.4,
        'normal'
      );
      y += 1;
    }
  }

  // Add page numbers & trust footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `AI proposes. Code verifies. Human decides. Session-only. No database. Human review required. (${data.modelName})`,
      margin,
      pageHeight - 9
    );
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - margin, pageHeight - 9, { align: 'right' });
  }

  doc.save(`briefready-scope-${new Date().toISOString().slice(0, 10)}.pdf`);
  return { ok: true, warning: fontWarning };
}
