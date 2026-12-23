import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  Footer,
} from 'docx';

export type ExportReportStatus = 'DRAFT' | 'UNDER_REVIEW' | 'FINAL';

export interface ExportPhotoItem {
  id: string;
  fileName: string;
  url: string;
  caption: string;
}

export interface ExportActivityEntry {
  activityId: string;
  accessionNo: string;
  title: string;
  type: string;
  date: string;
  venue: string;
  coordinator: string;
  resourcePerson: string;
  participantCount: number;
  objectives: string;
  description: string;
  outcomes: string;
  photos: ExportPhotoItem[];
}

export interface ExportReportContent {
  reportTitle: string;
  reportSubtitle?: string;
  universityName?: string;
  collegeName: string;
  collegeShortName?: string;
  principalName?: string;
  departmentName: string;
  academicYear: string;
  preparedBy: string;
  usn?: string;
  certificateText: string;
  acknowledgementText?: string;
  abstractText?: string;
  overallOutcomes: string;
  conclusion: string;
  referencesText?: string;
  coordinatorSignatoryName: string;
  coordinatorSignatoryTitle: string;
  hodSignatoryName: string;
  hodSignatoryTitle: string;
  activities: ExportActivityEntry[];
}

export interface ExportableReport {
  id: string;
  reportCode: string;
  dateFrom: string | null;
  dateTo: string | null;
  status: ExportReportStatus;
  currentVersion: number;
  approvedBy: string | null;
  approvedAt: string | null;
  content: ExportReportContent;
}

const VTU_LINE_1 = 'VISVESVARAYA TECHNOLOGICAL UNIVERSITY,';
const VTU_LINE_2 = 'JNANA SANGAMA, BELAGAVI, KARNATAKA';
const COLLEGE_FULL_DEFAULT =
  'B.L.D.E. Association’s VACHANA PITAMAHA DR. P. G. HALAKATTI COLLEGE OF ENGINEERING AND TECHNOLOGY, VIJAYAPURA – 586103';
const COLLEGE_SHORT_DEFAULT =
  'BLDEA’s V. P. Dr. P. G. Halakatti College of Engineering and Technology, Vijayapura';
const PRINCIPAL_DEFAULT = 'Dr. Manjunath P.';

const TYPE_LABEL_MAP: Record<string, string> = {
  WORKSHOP: 'Workshop',
  SEMINAR: 'Seminar',
  FDP: 'FDP',
  HACKATHON: 'Hackathon',
  INDUSTRIAL_VISIT: 'Industrial Visit',
};

function labelForType(raw: string): string {
  return TYPE_LABEL_MAP[raw] ?? raw;
}

function resolveLocalImageBuffer(url: string): { buffer: Buffer; ext: 'jpg' | 'png' } | null {
  try {
    if (url.startsWith('data:image/jpeg;base64,')) {
      return { buffer: Buffer.from(url.slice('data:image/jpeg;base64,'.length), 'base64'), ext: 'jpg' };
    }
    if (url.startsWith('data:image/png;base64,')) {
      return { buffer: Buffer.from(url.slice('data:image/png;base64,'.length), 'base64'), ext: 'png' };
    }
    if (url.startsWith('/src/assets/')) {
      const assetsRoot = path.resolve(process.cwd(), 'src', 'assets');
      const relativeSub = url.replace(/^\/src\/assets\//, '');
      const candidate = path.resolve(assetsRoot, relativeSub);
      if (
        candidate.startsWith(assetsRoot + path.sep) &&
        fs.existsSync(candidate) &&
        fs.statSync(candidate).isFile()
      ) {
        const lower = candidate.toLowerCase();
        return {
          buffer: fs.readFileSync(candidate),
          ext: lower.endsWith('.png') ? 'png' : 'jpg',
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function buildDepartmentToc(content: ExportReportContent, hasRefs: boolean) {
  const rows: Array<{ sl: string; title: string; page: number }> = [
    { sl: '1', title: 'Abstract', page: 5 },
    { sl: '2', title: 'Summary of Activities', page: 5 },
  ];
  let cursor = 6;
  content.activities.forEach((act, idx) => {
    rows.push({
      sl: `3.${idx + 1}`,
      title: act.title,
      page: cursor,
    });
    cursor += 1;
  });
  const outSl = '4';
  const conSl = '5';
  const refSl = '6';
  rows.push({ sl: outSl, title: 'Consolidated Outcomes', page: cursor });
  rows.push({ sl: conSl, title: 'Conclusion', page: cursor });
  if (hasRefs) {
    rows.push({ sl: refSl, title: 'References', page: cursor });
  }
  return { rows, hasRefs, outSl, conSl, refSl, finalPage: cursor };
}

export async function generateReportPdfBuffer(report: ExportableReport): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 62, bottom: 72, left: 62, right: 62 },
      bufferPages: true,
      info: {
        Title: report.content.reportTitle,
        Author: report.content.preparedBy,
        Subject: `${report.content.departmentName} — Department Activity Report`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { content } = report;
    const activities = content.activities || [];
    const collegeFull = content.collegeName || COLLEGE_FULL_DEFAULT;
    const collegeShort = content.collegeShortName || COLLEGE_SHORT_DEFAULT;
    const deptUpper = (content.departmentName || 'DEPARTMENT OF CSE (AI & ML)').toUpperCase();
    const hodName = content.hodSignatoryName || 'Dr. Sumangala Biradar';
    const coordName = content.coordinatorSignatoryName || activities[0]?.coordinator || 'Faculty Coordinator';
    const principalName = content.principalName || PRINCIPAL_DEFAULT;
    const totalParticipants = activities.reduce((sum, a) => sum + (a.participantCount || 0), 0);
    const refs = (content.referencesText || '').trim();
    const hasRefs = refs.length > 0;
    const toc = buildDepartmentToc(content, hasRefs);

    const vtuLogo = resolveLocalImageBuffer('/src/assets/images/vtu_logo.png');
    const bldeaLogo = resolveLocalImageBuffer('/src/assets/images/bldea_logo.png');

    const ink = '#111111';
    const red = '#B91C1C';
    const green = '#0F9D58';
    const navy = '#1E3A8A';
    const frameColor = '#555555';
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const rangeLabel =
      report.dateFrom && report.dateTo && report.dateFrom !== report.dateTo
        ? `${report.dateFrom} to ${report.dateTo}`
        : report.dateFrom || content.academicYear;

    // ── Page 1: Cover Page (VTU / BLDEACET Reference Layout) ──
    doc.font('Times-Roman').fontSize(12).fillColor(ink).text(VTU_LINE_1, { align: 'center' });
    doc.moveDown(0.25);
    doc.font('Times-Roman').fontSize(12).fillColor(ink).text(VTU_LINE_2, { align: 'center' });

    doc.moveDown(1.3);
    if (vtuLogo) {
      const logoSize = 86;
      doc.image(vtuLogo.buffer, (doc.page.width - logoSize) / 2, doc.y, { fit: [logoSize, logoSize] });
      doc.y += logoSize + 18;
    }

    doc.font('Times-Roman').fontSize(12).fillColor(ink).text('DEPARTMENT ACTIVITY REPORT', { align: 'center' });
    if (content.reportSubtitle) {
      doc.moveDown(0.3);
      doc.font('Times-Roman').fontSize(11).fillColor(ink).text(content.reportSubtitle, { align: 'center' });
    }

    doc.moveDown(1.6);
    doc.font('Times-Bold').fontSize(17).fillColor(ink).text(content.reportTitle, {
      align: 'center',
      lineGap: 4,
    });
    doc.moveDown(0.8);
    doc.font('Times-Roman').fontSize(11).fillColor(ink).text(
      `Reporting Period: ${rangeLabel}  ·  ${activities.length} ${activities.length === 1 ? 'Activity' : 'Activities'}  ·  ${totalParticipants} Participants`,
      { align: 'center' }
    );
    doc.moveDown(0.35);
    doc.font('Times-Roman').fontSize(10.5).fillColor(ink).text(
      `Ref: ${report.reportCode}  ·  Version ${report.currentVersion} (${report.status})`,
      { align: 'center' }
    );

    doc.moveDown(2.2);
    const metaLabelX = doc.page.margins.left + 44;
    const metaColonX = doc.page.margins.left + 215;
    const metaRows: Array<[string, string]> = [
      ['PREPARED BY', content.preparedBy],
      ['COORDINATOR', coordName],
      ['ACADEMIC YEAR', content.academicYear],
    ];
    metaRows.forEach(([k, v]) => {
      const y = doc.y;
      doc.font('Times-Roman').fontSize(11).fillColor(ink).text(k, metaLabelX, y, { width: 165 });
      doc.text(`: ${v}`, metaColonX, y, { width: 220 });
      doc.y = y + 20;
    });

    doc.moveDown(1.6);
    if (bldeaLogo) {
      const cLogoSize = 88;
      doc.image(bldeaLogo.buffer, (doc.page.width - cLogoSize) / 2, doc.y, { fit: [cLogoSize, cLogoSize] });
      doc.y += cLogoSize + 18;
    }

    doc.font('Times-Roman').fontSize(11).fillColor(ink).text(deptUpper, { align: 'center' });
    doc.moveDown(0.35);
    doc.font('Times-Roman').fontSize(10.5).fillColor(ink).text(collegeFull, {
      align: 'center',
      lineGap: 3,
    });
    doc.moveDown(0.4);
    doc.font('Times-Roman').fontSize(11).fillColor(ink).text(content.academicYear, { align: 'center' });

    // ── Page 2: Certificate Page ──
    doc.addPage();
    doc.moveDown(0.6);
    doc.font('Times-Bold').fontSize(13.5).fillColor(red).text(collegeShort, {
      align: 'center',
      lineGap: 4,
    });
    doc.moveDown(1.2);
    if (bldeaLogo) {
      const cLogoSize = 96;
      doc.image(bldeaLogo.buffer, (doc.page.width - cLogoSize) / 2, doc.y, { fit: [cLogoSize, cLogoSize] });
      doc.y += cLogoSize + 24;
    }
    doc.font('Times-Roman').fontSize(11.5).fillColor(red).text(deptUpper, { align: 'center' });
    doc.moveDown(2);
    doc.font('Times-Bold').fontSize(15).fillColor(green).text('CERTIFICATE', { align: 'center' });
    doc.moveDown(2);
    doc.font('Times-Roman').fontSize(12).fillColor(ink).text(content.certificateText, {
      align: 'justify',
      lineGap: 7,
    });

    const certSigY = doc.page.height - 170;
    const halfW = pageWidth / 2 - 12;
    doc.font('Times-Roman').fontSize(11.5).fillColor(ink);
    doc.text(`${content.coordinatorSignatoryTitle || 'Faculty Coordinator'}: __________`, doc.page.margins.left, certSigY, { width: halfW });
    doc.text('Head of Department: ____________', doc.page.margins.left + pageWidth / 2 + 12, certSigY, {
      width: halfW,
    });
    doc.text(coordName, doc.page.margins.left, certSigY + 22, { width: halfW });
    doc.text(hodName, doc.page.margins.left + pageWidth / 2 + 12, certSigY + 22, { width: halfW });

    // ── Page 3: Acknowledgement Page ──
    doc.addPage();
    doc.moveDown(0.6);
    doc.font('Times-Bold').fontSize(15).fillColor(green).text('ACKNOWLEDGEMENT', { align: 'center' });
    doc.moveDown(2);
    const ackBody =
      content.acknowledgementText?.trim() ||
      `We express our sincere gratitude to the faculty coordinators, Head of the Department ${hodName} (${deptUpper}), Principal ${principalName}, and the management of ${collegeShort} for their guidance and support.`;
    ackBody.split(/\n{2,}/).forEach((para) => {
      doc.font('Times-Roman').fontSize(11.8).fillColor(ink).text(para.trim(), {
        align: 'justify',
        lineGap: 6.5,
      });
      doc.moveDown(1);
    });

    const ackSignY = doc.page.height - 165;
    doc.font('Times-Roman').fontSize(11.5).fillColor(ink).text(
      content.preparedBy,
      doc.page.margins.left,
      ackSignY,
      { width: pageWidth, align: 'right' }
    );
    doc.font('Times-Roman').fontSize(10.5).fillColor(ink).text(
      deptUpper,
      doc.page.margins.left,
      ackSignY + 18,
      { width: pageWidth, align: 'right' }
    );

    // ── Page 4: Index (Table of Contents) ──
    doc.addPage();
    doc.moveDown(0.4);
    doc.font('Times-Bold').fontSize(14).fillColor(ink).text('DEPARTMENT ACTIVITY REPORT', {
      align: 'center',
    });
    doc.moveDown(0.35);
    doc.font('Times-Bold').fontSize(11).fillColor(navy).text(content.reportTitle, { align: 'center' });
    doc.moveDown(1.4);
    doc.font('Times-Bold').fontSize(12.5).fillColor(ink).text('INDEX (TABLE OF CONTENTS)');
    doc.moveDown(0.7);

    const colW = [64, pageWidth - 134, 70];
    let ty = doc.y;
    const drawTocRow = (vals: [string, string, string], isHeader = false) => {
      const rh = isHeader ? 26 : 24;
      if (ty + rh > doc.page.height - 76) {
        doc.addPage();
        ty = doc.page.margins.top;
      }
      if (isHeader) {
        doc.rect(doc.page.margins.left, ty, pageWidth, rh).fill('#EAEAEA');
      }
      doc.rect(doc.page.margins.left, ty, pageWidth, rh).lineWidth(0.6).strokeColor('#777777').stroke();
      doc.moveTo(doc.page.margins.left + colW[0], ty).lineTo(doc.page.margins.left + colW[0], ty + rh).stroke();
      doc
        .moveTo(doc.page.margins.left + colW[0] + colW[1], ty)
        .lineTo(doc.page.margins.left + colW[0] + colW[1], ty + rh)
        .stroke();

      doc.font(isHeader ? 'Times-Bold' : 'Times-Roman').fontSize(10.5).fillColor(ink);
      doc.text(vals[0], doc.page.margins.left + 8, ty + 7, { width: colW[0] - 16, lineBreak: false });
      doc.text(vals[1], doc.page.margins.left + colW[0] + 8, ty + 7, {
        width: colW[1] - 16,
        ellipsis: true,
        lineBreak: false,
      });
      doc.text(vals[2], doc.page.margins.left + colW[0] + colW[1] + 8, ty + 7, {
        width: colW[2] - 16,
        lineBreak: false,
      });
      ty += rh;
    };

    drawTocRow(['Sl. No.', 'Contents', 'Page No.'], true);
    toc.rows.forEach((r) => drawTocRow([r.sl, r.title, String(r.page)]));

    // ── Page 5: 1. Abstract & 2. Summary of Activities ──
    doc.addPage();
    doc.font('Times-Bold').fontSize(13.5).fillColor(ink).text('1. Abstract');
    doc.moveDown(0.5);
    doc.font('Times-Roman').fontSize(11.3).fillColor(ink).text(
      content.abstractText?.trim() || '',
      { align: 'justify', lineGap: 5.5 }
    );

    doc.moveDown(1.3);
    doc.font('Times-Bold').fontSize(13.5).fillColor(ink).text('2. Summary of Activities');
    doc.moveDown(0.6);

    const sCol = [34, 68, pageWidth - 34 - 68 - 66 - 92 - 54, 66, 92, 54];
    const sHeaders = ['#', 'Date', 'Activity Title', 'Type', 'Coordinator', 'Count'];
    let sy = doc.y;
    const drawSumRow = (vals: string[], isHeader = false, isBold = false) => {
      const rh = isHeader ? 26 : 28;
      if (sy + rh > doc.page.height - 76) {
        doc.addPage();
        sy = doc.page.margins.top;
      }
      if (isHeader) {
        doc.rect(doc.page.margins.left, sy, pageWidth, rh).fill('#EAEAEA');
      }
      doc.rect(doc.page.margins.left, sy, pageWidth, rh).lineWidth(0.5).strokeColor('#777777').stroke();
      let x = doc.page.margins.left;
      vals.forEach((val, idx) => {
        if (idx > 0) {
          doc.moveTo(x, sy).lineTo(x, sy + rh).stroke();
        }
        doc.font(isHeader || isBold ? 'Times-Bold' : 'Times-Roman').fontSize(9).fillColor(ink);
        doc.text(val, x + 4, sy + 7, { width: sCol[idx] - 8, height: rh - 8, ellipsis: true });
        x += sCol[idx];
      });
      sy += rh;
    };

    drawSumRow(sHeaders, true);
    activities.forEach((a, idx) => {
      drawSumRow([
        String(idx + 1),
        a.date,
        a.title,
        labelForType(a.type),
        a.coordinator,
        String(a.participantCount),
      ]);
    });
    drawSumRow(['', '', 'Total Recorded Participants', '', '', String(totalParticipants)], false, true);

    // ── Pages 6+: Activity-wise Details & Photos ──
    activities.forEach((act, idx) => {
      doc.addPage();
      doc.font('Times-Bold').fontSize(13.5).fillColor(ink).text(`3.${idx + 1} ${act.title}`);
      doc.moveDown(0.25);
      doc.font('Times-Italic').fontSize(10).fillColor(navy).text(
        `${labelForType(act.type)}  ·  Ref: ${act.accessionNo}`
      );
      doc.moveDown(0.6);

      let dy = doc.y;
      const metaTable: Array<[string, string]> = [
        ['Date', act.date],
        ['Venue', act.venue],
        ['Faculty Coordinator', act.coordinator],
        ['Resource Person', act.resourcePerson],
        ['Participants', String(act.participantCount)],
      ];
      metaTable.forEach(([label, val]) => {
        const rh = 20;
        doc.rect(doc.page.margins.left, dy, pageWidth, rh).lineWidth(0.5).strokeColor('#777777').stroke();
        doc.moveTo(doc.page.margins.left + 140, dy).lineTo(doc.page.margins.left + 140, dy + rh).stroke();
        doc.font('Times-Bold').fontSize(10).fillColor(ink).text(label, doc.page.margins.left + 7, dy + 5, {
          width: 126,
        });
        doc.font('Times-Roman').fontSize(10).fillColor(ink).text(val, doc.page.margins.left + 147, dy + 5, {
          width: pageWidth - 154,
        });
        dy += rh;
      });
      doc.y = dy + 14;

      doc.font('Times-Bold').fontSize(11.5).fillColor(ink).text('Objectives');
      doc.moveDown(0.25);
      doc.font('Times-Roman').fontSize(11).fillColor(ink).text(act.objectives || '', {
        align: 'justify',
        lineGap: 4.5,
      });

      doc.moveDown(0.75);
      doc.font('Times-Bold').fontSize(11.5).fillColor(ink).text('Detailed Description');
      doc.moveDown(0.25);
      doc.font('Times-Roman').fontSize(11).fillColor(ink).text(act.description || '', {
        align: 'justify',
        lineGap: 4.5,
      });

      doc.moveDown(0.75);
      doc.font('Times-Bold').fontSize(11.5).fillColor(ink).text('Outcomes');
      doc.moveDown(0.25);
      doc.font('Times-Roman').fontSize(11).fillColor(ink).text(act.outcomes || '', {
        align: 'justify',
        lineGap: 4.5,
      });

      if (act.photos && act.photos.length > 0) {
        doc.moveDown(0.9);
        doc.font('Times-Bold').fontSize(11.5).fillColor(ink).text('Photographic Evidence');
        doc.moveDown(0.4);
        act.photos.forEach((ph, pIdx) => {
          const imgData = resolveLocalImageBuffer(ph.url);
          if (imgData) {
            if (doc.y + 185 > doc.page.height - 80) {
              doc.addPage();
            }
            try {
              doc.image(imgData.buffer, doc.page.margins.left, doc.y, {
                fit: [pageWidth * 0.8, 165],
                align: 'center',
              });
              doc.y += 172;
            } catch {
              // Skip unreadable image gracefully
            }
          }
          doc.font('Times-Italic').fontSize(9.5).fillColor(ink).text(
            `Figure 3.${idx + 1}.${pIdx + 1}: ${ph.caption || ph.fileName}`,
            { align: 'center' }
          );
          doc.moveDown(0.6);
        });
      }
    });

    // ── Final Page: Consolidated Outcomes, Conclusion, Optional References & Signatures ──
    doc.addPage();
    doc.font('Times-Bold').fontSize(13.5).fillColor(ink).text(`${toc.outSl}. Consolidated Outcomes`);
    doc.moveDown(0.45);
    doc.font('Times-Roman').fontSize(11.2).fillColor(ink).text(content.overallOutcomes || '', {
      align: 'justify',
      lineGap: 5,
    });

    doc.moveDown(1.2);
    doc.font('Times-Bold').fontSize(13.5).fillColor(ink).text(`${toc.conSl}. Conclusion`);
    doc.moveDown(0.45);
    doc.font('Times-Roman').fontSize(11.2).fillColor(ink).text(content.conclusion || '', {
      align: 'justify',
      lineGap: 5,
    });

    if (hasRefs) {
      doc.moveDown(1.2);
      doc.font('Times-Bold').fontSize(13.5).fillColor(ink).text(`${toc.refSl}. References`);
      doc.moveDown(0.45);
      doc.font('Times-Roman').fontSize(10.8).fillColor(ink).text(refs, { lineGap: 4 });
    }

    const endSigY = Math.max(doc.y + 42, doc.page.height - 155);
    if (endSigY + 45 > doc.page.height - 62) {
      doc.addPage();
    }
    const finalSigY = Math.min(Math.max(doc.y + 42, doc.page.height - 155), doc.page.height - 120);
    doc.font('Times-Roman').fontSize(11.2).fillColor(ink);
    doc.text(`${content.coordinatorSignatoryTitle || 'Faculty Coordinator'}: __________`, doc.page.margins.left, finalSigY, { width: halfW });
    doc.text('Head of Department: ____________', doc.page.margins.left + pageWidth / 2 + 12, finalSigY, {
      width: halfW,
    });
    doc.text(coordName, doc.page.margins.left, finalSigY + 20, { width: halfW });
    doc.text(hodName, doc.page.margins.left + pageWidth / 2 + 12, finalSigY + 20, { width: halfW });

    // ── Rectangular Border + Centered Page Number Inside Frame on EVERY Page ──
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      doc
        .rect(36, 36, doc.page.width - 72, doc.page.height - 72)
        .lineWidth(0.9)
        .strokeColor(frameColor)
        .stroke();
      doc.font('Times-Roman').fontSize(10.5).fillColor(ink).text(
        String(i + 1),
        36,
        doc.page.height - 56,
        { width: doc.page.width - 72, align: 'center', lineBreak: false }
      );
    }

    doc.end();
  });
}

export async function generateReportDocxBuffer(report: ExportableReport): Promise<Buffer> {
  const { content } = report;
  const activities = content.activities || [];
  const collegeFull = content.collegeName || COLLEGE_FULL_DEFAULT;
  const collegeShort = content.collegeShortName || COLLEGE_SHORT_DEFAULT;
  const deptUpper = (content.departmentName || 'DEPARTMENT OF CSE (AI & ML)').toUpperCase();
  const hodName = content.hodSignatoryName || 'Dr. Sumangala Biradar';
  const coordName = content.coordinatorSignatoryName || activities[0]?.coordinator || 'Faculty Coordinator';
  const principalName = content.principalName || PRINCIPAL_DEFAULT;
  const totalParticipants = activities.reduce((sum, a) => sum + (a.participantCount || 0), 0);
  const refs = (content.referencesText || '').trim();
  const hasRefs = refs.length > 0;
  const toc = buildDepartmentToc(content, hasRefs);
  const rangeLabel =
    report.dateFrom && report.dateTo && report.dateFrom !== report.dateTo
      ? `${report.dateFrom} to ${report.dateTo}`
      : report.dateFrom || content.academicYear;

  const vtuLogo = resolveLocalImageBuffer('/src/assets/images/vtu_logo.png');
  const bldeaLogo = resolveLocalImageBuffer('/src/assets/images/bldea_logo.png');

  const cellBorder = { style: BorderStyle.SINGLE, size: 6, color: '777777' };
  const borders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };
  const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const noBorders = {
    top: noBorder,
    bottom: noBorder,
    left: noBorder,
    right: noBorder,
    insideHorizontal: noBorder,
    insideVertical: noBorder,
  };

  const coverMetaRows = [
    ['PREPARED BY', `: ${content.preparedBy}`],
    ['COORDINATOR', `: ${coordName}`],
    ['ACADEMIC YEAR', `: ${content.academicYear}`],
  ].map(
    ([label, val]) =>
      new TableRow({
        children: [
          new TableCell({
            borders: noBorders,
            children: [new Paragraph({ children: [new TextRun({ text: label, font: 'Times New Roman', size: 22 })] })],
          }),
          new TableCell({
            borders: noBorders,
            children: [new Paragraph({ children: [new TextRun({ text: val, font: 'Times New Roman', size: 22 })] })],
          }),
        ],
      })
  );

  const tocRows = [
    new TableRow({
      tableHeader: true,
      children: ['Sl. No.', 'Contents', 'Page No.'].map(
        (h) =>
          new TableCell({
            borders,
            shading: { fill: 'EAEAEA' },
            children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, font: 'Times New Roman', size: 22 })] })],
          })
      ),
    }),
    ...toc.rows.map(
      (r) =>
        new TableRow({
          children: [r.sl, r.title, String(r.page)].map(
            (v) =>
              new TableCell({
                borders,
                children: [new Paragraph({ children: [new TextRun({ text: v, font: 'Times New Roman', size: 21 })] })],
              })
          ),
        })
    ),
  ];

  const summaryRows = [
    new TableRow({
      tableHeader: true,
      children: ['#', 'Date', 'Activity Title', 'Type', 'Coordinator', 'Count'].map(
        (h) =>
          new TableCell({
            borders,
            shading: { fill: 'EAEAEA' },
            children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, font: 'Times New Roman', size: 19 })] })],
          })
      ),
    }),
    ...activities.map(
      (a, idx) =>
        new TableRow({
          children: [
            String(idx + 1),
            a.date,
            a.title,
            labelForType(a.type),
            a.coordinator,
            String(a.participantCount),
          ].map(
            (v) =>
              new TableCell({
                borders,
                children: [new Paragraph({ children: [new TextRun({ text: v, font: 'Times New Roman', size: 19 })] })],
              })
          ),
        })
    ),
    new TableRow({
      children: ['', '', 'Total Recorded Participants', '', '', String(totalParticipants)].map(
        (v) =>
          new TableCell({
            borders,
            children: [new Paragraph({ children: [new TextRun({ text: v, bold: true, font: 'Times New Roman', size: 19 })] })],
          })
      ),
    }),
  ];

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: noBorders,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: noBorders,
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${content.coordinatorSignatoryTitle || 'Faculty Coordinator'}: __________`,
                    font: 'Times New Roman',
                    size: 22,
                  }),
                ],
              }),
              new Paragraph({ children: [new TextRun({ text: coordName, font: 'Times New Roman', size: 22 })] }),
            ],
          }),
          new TableCell({
            borders: noBorders,
            children: [
              new Paragraph({
                children: [new TextRun({ text: 'Head of Department: __________', font: 'Times New Roman', size: 22 })],
              }),
              new Paragraph({ children: [new TextRun({ text: hodName, font: 'Times New Roman', size: 22 })] }),
            ],
          }),
        ],
      }),
    ],
  });

  const children: Array<Paragraph | Table> = [
    // Page 1: Cover
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: VTU_LINE_1, font: 'Times New Roman', size: 24 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [new TextRun({ text: VTU_LINE_2, font: 'Times New Roman', size: 24 })],
    }),
    ...(vtuLogo
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 260 },
            children: [new ImageRun({ data: vtuLogo.buffer, transformation: { width: 92, height: 94 }, type: vtuLogo.ext })],
          }),
        ]
      : []),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      children: [new TextRun({ text: 'DEPARTMENT ACTIVITY REPORT', font: 'Times New Roman', size: 24 })],
    }),
    ...(content.reportSubtitle
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 260 },
            children: [new TextRun({ text: content.reportSubtitle, font: 'Times New Roman', size: 22 })],
          }),
        ]
      : []),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 200 },
      children: [new TextRun({ text: content.reportTitle, bold: true, font: 'Times New Roman', size: 32 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: `Reporting Period: ${rangeLabel}  ·  ${activities.length} ${activities.length === 1 ? 'Activity' : 'Activities'}  ·  ${totalParticipants} Participants`,
          font: 'Times New Roman',
          size: 21,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 360 },
      children: [
        new TextRun({
          text: `Ref: ${report.reportCode}  ·  Version ${report.currentVersion} (${report.status})`,
          font: 'Times New Roman',
          size: 20,
        }),
      ],
    }),
    new Table({ width: { size: 78, type: WidthType.PERCENTAGE }, borders: noBorders, rows: coverMetaRows }),
    ...(bldeaLogo
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 340, after: 220 },
            children: [new ImageRun({ data: bldeaLogo.buffer, transformation: { width: 96, height: 96 }, type: bldeaLogo.ext })],
          }),
        ]
      : []),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: deptUpper, font: 'Times New Roman', size: 22 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 80 },
      children: [new TextRun({ text: collegeFull, font: 'Times New Roman', size: 21 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: content.academicYear, font: 'Times New Roman', size: 22 })],
    }),
    new Paragraph({ children: [new PageBreak()] }),

    // Page 2: Certificate
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, after: 280 },
      children: [new TextRun({ text: collegeShort, bold: true, color: 'B91C1C', font: 'Times New Roman', size: 26 })],
    }),
    ...(bldeaLogo
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 280 },
            children: [new ImageRun({ data: bldeaLogo.buffer, transformation: { width: 108, height: 108 }, type: bldeaLogo.ext })],
          }),
        ]
      : []),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [new TextRun({ text: deptUpper, color: 'B91C1C', font: 'Times New Roman', size: 23 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [new TextRun({ text: 'CERTIFICATE', bold: true, color: '0F9D58', font: 'Times New Roman', size: 28 })],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { line: 380, after: 1100 },
      children: [new TextRun({ text: content.certificateText, font: 'Times New Roman', size: 24 })],
    }),
    signatureTable,
    new Paragraph({ children: [new PageBreak()] }),

    // Page 3: Acknowledgement
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 360 },
      children: [new TextRun({ text: 'ACKNOWLEDGEMENT', bold: true, color: '0F9D58', font: 'Times New Roman', size: 28 })],
    }),
    ...(content.acknowledgementText?.trim() ||
      `We sincerely thank the faculty coordinators, ${hodName}, Principal ${principalName}, and ${collegeShort}.`)
      .split(/\n{2,}/)
      .map(
        (para) =>
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { line: 360, after: 220 },
            children: [new TextRun({ text: para.trim(), font: 'Times New Roman', size: 23 })],
          })
      ),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 900 },
      children: [new TextRun({ text: content.preparedBy, font: 'Times New Roman', size: 22 })],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: deptUpper, font: 'Times New Roman', size: 21 })],
    }),
    new Paragraph({ children: [new PageBreak()] }),

    // Page 4: Index
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [new TextRun({ text: 'DEPARTMENT ACTIVITY REPORT', bold: true, font: 'Times New Roman', size: 28 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 320 },
      children: [new TextRun({ text: content.reportTitle, bold: true, color: '1E3A8A', font: 'Times New Roman', size: 22 })],
    }),
    new Paragraph({
      spacing: { after: 180 },
      children: [new TextRun({ text: 'INDEX (TABLE OF CONTENTS)', bold: true, font: 'Times New Roman', size: 24 })],
    }),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: tocRows }),
    new Paragraph({ children: [new PageBreak()] }),

    // Page 5: Abstract & Summary Table
    new Paragraph({
      spacing: { after: 140 },
      children: [new TextRun({ text: '1. Abstract', bold: true, font: 'Times New Roman', size: 26 })],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { line: 330, after: 280 },
      children: [new TextRun({ text: content.abstractText?.trim() || '', font: 'Times New Roman', size: 22 })],
    }),
    new Paragraph({
      spacing: { after: 140 },
      children: [new TextRun({ text: '2. Summary of Activities', bold: true, font: 'Times New Roman', size: 26 })],
    }),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: summaryRows }),
  ];

  // Pages 6+: Activity-wise Details & Photos
  activities.forEach((act, idx) => {
    const metaRows = [
      ['Date', act.date],
      ['Venue', act.venue],
      ['Faculty Coordinator', act.coordinator],
      ['Resource Person', act.resourcePerson],
      ['Participants', String(act.participantCount)],
    ].map(
      ([k, v]) =>
        new TableRow({
          children: [
            new TableCell({
              borders,
              width: { size: 32, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ children: [new TextRun({ text: k, bold: true, font: 'Times New Roman', size: 20 })] })],
            }),
            new TableCell({
              borders,
              width: { size: 68, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ children: [new TextRun({ text: v, font: 'Times New Roman', size: 20 })] })],
            }),
          ],
        })
    );

    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({
        spacing: { after: 60 },
        children: [new TextRun({ text: `3.${idx + 1} ${act.title}`, bold: true, font: 'Times New Roman', size: 26 })],
      }),
      new Paragraph({
        spacing: { after: 180 },
        children: [
          new TextRun({
            text: `${labelForType(act.type)}  ·  Ref: ${act.accessionNo}`,
            italics: true,
            color: '1E3A8A',
            font: 'Times New Roman',
            size: 20,
          }),
        ],
      }),
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: metaRows }),
      new Paragraph({
        spacing: { before: 200, after: 80 },
        children: [new TextRun({ text: 'Objectives', bold: true, font: 'Times New Roman', size: 22 })],
      }),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { line: 310, after: 160 },
        children: [new TextRun({ text: act.objectives || '', font: 'Times New Roman', size: 21 })],
      }),
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: 'Detailed Description', bold: true, font: 'Times New Roman', size: 22 })],
      }),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { line: 310, after: 160 },
        children: [new TextRun({ text: act.description || '', font: 'Times New Roman', size: 21 })],
      }),
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: 'Outcomes', bold: true, font: 'Times New Roman', size: 22 })],
      }),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { line: 310, after: 180 },
        children: [new TextRun({ text: act.outcomes || '', font: 'Times New Roman', size: 21 })],
      })
    );

    if (act.photos && act.photos.length > 0) {
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [new TextRun({ text: 'Photographic Evidence', bold: true, font: 'Times New Roman', size: 22 })],
        })
      );
      act.photos.forEach((ph, pIdx) => {
        const imgData = resolveLocalImageBuffer(ph.url);
        if (imgData) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 80 },
              children: [
                new ImageRun({ data: imgData.buffer, transformation: { width: 390, height: 240 }, type: imgData.ext }),
              ],
            })
          );
        }
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `Figure 3.${idx + 1}.${pIdx + 1}: ${ph.caption || ph.fileName}`,
                italics: true,
                font: 'Times New Roman',
                size: 19,
              }),
            ],
          })
        );
      });
    }
  });

  // Final Page: Outcomes, Conclusion, References, Signatures
  children.push(
    new Paragraph({ children: [new PageBreak()] }),
    new Paragraph({
      spacing: { after: 140 },
      children: [new TextRun({ text: `${toc.outSl}. Consolidated Outcomes`, bold: true, font: 'Times New Roman', size: 26 })],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { line: 330, after: 280 },
      children: [new TextRun({ text: content.overallOutcomes || '', font: 'Times New Roman', size: 22 })],
    }),
    new Paragraph({
      spacing: { after: 140 },
      children: [new TextRun({ text: `${toc.conSl}. Conclusion`, bold: true, font: 'Times New Roman', size: 26 })],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { line: 330, after: 360 },
      children: [new TextRun({ text: content.conclusion || '', font: 'Times New Roman', size: 22 })],
    })
  );
  if (hasRefs) {
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [new TextRun({ text: `${toc.refSl}. References`, bold: true, font: 'Times New Roman', size: 26 })],
      }),
      new Paragraph({
        spacing: { line: 320, after: 420 },
        children: [new TextRun({ text: refs, font: 'Times New Roman', size: 21 })],
      })
    );
  }
  children.push(new Paragraph({ spacing: { before: 420 } }), signatureTable);

  const pageBorder = { style: BorderStyle.SINGLE, size: 8, color: '555555', space: 18 };
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 960, bottom: 960, left: 960, right: 960 },
            borders: {
              pageBorders: {
                display: 'allPages',
                offsetFrom: 'page',
                zOrder: 'front',
              },
              pageBorderTop: pageBorder,
              pageBorderBottom: pageBorder,
              pageBorderLeft: pageBorder,
              pageBorderRight: pageBorder,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ children: [PageNumber.CURRENT], font: 'Times New Roman', size: 21 })],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
