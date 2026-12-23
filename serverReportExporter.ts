import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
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
  collegeName: string;
  departmentName: string;
  academicYear: string;
  preparedBy: string;
  certificateText: string;
  overallOutcomes: string;
  conclusion: string;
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

function buildTocEntries(content: ExportReportContent) {
  const entries: Array<{ title: string; page: number }> = [
    { title: 'Certificate', page: 2 },
    { title: 'Table of Contents', page: 3 },
    { title: 'Summary of Activities', page: 4 },
  ];
  let pageCursor = 5;
  content.activities.forEach((act, idx) => {
    entries.push({ title: `${idx + 1}. ${act.title}`, page: pageCursor });
    pageCursor += 1;
  });
  entries.push({ title: 'Consolidated Outcomes', page: pageCursor });
  entries.push({ title: 'Conclusion & Signatories', page: pageCursor });
  return entries;
}

export async function generateReportPdfBuffer(report: ExportableReport): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 64, bottom: 64, left: 60, right: 60 },
      bufferPages: true,
      info: {
        Title: report.content.reportTitle,
        Author: report.content.preparedBy,
        Subject: `${report.content.departmentName} Activity Report (${report.content.academicYear})`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { content } = report;
    const navy = '#1E3A8A';
    const ink = '#1C1917';
    const muted = '#57534E';
    const border = '#D6CEBE';
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const totalParticipants = content.activities.reduce((sum, a) => sum + a.participantCount, 0);

    // ── Page 1: Cover Page ──
    doc.rect(42, 42, doc.page.width - 84, doc.page.height - 84).lineWidth(1).strokeColor(border).stroke();
    doc.rect(48, 48, doc.page.width - 96, doc.page.height - 96).lineWidth(0.5).strokeColor(navy).stroke();

    doc.moveDown(4);
    doc.font('Times-Bold').fontSize(13).fillColor(navy).text(content.collegeName.toUpperCase(), {
      align: 'center',
      characterSpacing: 0.6,
    });
    doc.moveDown(0.6);
    doc.font('Helvetica').fontSize(11).fillColor(muted).text(content.departmentName, {
      align: 'center',
    });

    doc.moveDown(3);
    doc.moveTo(160, doc.y).lineTo(doc.page.width - 160, doc.y).lineWidth(1.5).strokeColor(navy).stroke();
    doc.moveDown(2.2);

    doc.font('Times-Bold').fontSize(26).fillColor(ink).text(content.reportTitle, {
      align: 'center',
      lineGap: 6,
    });
    doc.moveDown(1.2);
    doc.font('Helvetica').fontSize(12).fillColor(muted).text(
      `Academic Year: ${content.academicYear}`,
      { align: 'center' }
    );
    if (report.dateFrom && report.dateTo) {
      doc.moveDown(0.4);
      doc.text(`Reporting Period: ${report.dateFrom} to ${report.dateTo}`, { align: 'center' });
    }
    doc.moveDown(0.4);
    doc.text(`Reference: ${report.reportCode}   |   Version ${report.currentVersion} (${report.status})`, {
      align: 'center',
    });

    doc.moveDown(5);
    doc.moveTo(160, doc.y).lineTo(doc.page.width - 160, doc.y).lineWidth(0.75).strokeColor(border).stroke();
    doc.moveDown(2);

    doc.font('Helvetica-Bold').fontSize(10).fillColor(navy).text('SUBMITTED BY', { align: 'center' });
    doc.moveDown(0.4);
    doc.font('Times-Roman').fontSize(13).fillColor(ink).text(content.preparedBy, { align: 'center' });
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(10).fillColor(muted).text(
      `Total Activities: ${content.activities.length}   ·   Total Participants: ${totalParticipants}`,
      { align: 'center' }
    );
    if (report.approvedBy && report.approvedAt) {
      doc.moveDown(0.8);
      doc.font('Helvetica').fontSize(9.5).fillColor(muted).text(
        `Approved by ${report.approvedBy} on ${report.approvedAt.slice(0, 10)}`,
        { align: 'center' }
      );
    }

    // ── Page 2: Certificate Page ──
    doc.addPage();
    doc.moveDown(3);
    doc.font('Times-Bold').fontSize(20).fillColor(navy).text('CERTIFICATE', { align: 'center' });
    doc.moveDown(0.5);
    doc.moveTo(210, doc.y).lineTo(doc.page.width - 210, doc.y).lineWidth(1).strokeColor(navy).stroke();
    doc.moveDown(2.5);

    doc.font('Times-Roman').fontSize(12.5).fillColor(ink).text(content.certificateText, {
      align: 'justify',
      lineGap: 8,
    });

    doc.moveDown(5);
    const sigY = doc.y;
    const leftX = doc.page.margins.left;
    const rightX = doc.page.margins.left + pageWidth / 2 + 20;
    const sigWidth = pageWidth / 2 - 20;

    doc.moveTo(leftX + 10, sigY).lineTo(leftX + sigWidth - 10, sigY).lineWidth(0.75).strokeColor(ink).stroke();
    doc.moveTo(rightX + 10, sigY).lineTo(rightX + sigWidth - 10, sigY).lineWidth(0.75).strokeColor(ink).stroke();

    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(ink);
    doc.text(content.coordinatorSignatoryName, leftX, sigY + 8, { width: sigWidth, align: 'center' });
    doc.text(content.hodSignatoryName, rightX, sigY + 8, { width: sigWidth, align: 'center' });

    doc.font('Helvetica').fontSize(9.5).fillColor(muted);
    doc.text(content.coordinatorSignatoryTitle, leftX, sigY + 23, { width: sigWidth, align: 'center' });
    doc.text(content.hodSignatoryTitle, rightX, sigY + 23, { width: sigWidth, align: 'center' });

    // ── Page 3: Table of Contents ──
    doc.addPage();
    doc.font('Times-Bold').fontSize(18).fillColor(navy).text('Table of Contents');
    doc.moveDown(0.4);
    doc.moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).lineWidth(0.75).strokeColor(border).stroke();
    doc.moveDown(1.2);

    const tocEntries = buildTocEntries(content);
    tocEntries.forEach((entry) => {
      const rowY = doc.y;
      doc.font('Helvetica').fontSize(11).fillColor(ink).text(entry.title, doc.page.margins.left, rowY, {
        width: pageWidth - 50,
      });
      doc.font('Courier').fontSize(10.5).fillColor(muted).text(
        String(entry.page),
        doc.page.margins.left + pageWidth - 40,
        rowY,
        { width: 40, align: 'right' }
      );
      doc.moveDown(0.65);
    });

    // ── Page 4: Summary Table ──
    doc.addPage();
    doc.font('Times-Bold').fontSize(18).fillColor(navy).text('Summary of Activities');
    doc.moveDown(0.4);
    doc.font('Helvetica').fontSize(10).fillColor(muted).text(
      `Total Events: ${content.activities.length}  |  Total Participants: ${totalParticipants}`
    );
    doc.moveDown(1);

    const colWidths = [32, 68, 155, 72, 92, 56];
    const tableHeaders = ['#', 'Date', 'Activity Title', 'Type', 'Coordinator', 'Count'];
    let tableY = doc.y;

    // Header row
    doc.rect(doc.page.margins.left, tableY, pageWidth, 24).fill(navy);
    let colX = doc.page.margins.left;
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF');
    tableHeaders.forEach((h, i) => {
      doc.text(h, colX + 5, tableY + 7, { width: colWidths[i] - 10, align: i === 5 ? 'right' : 'left' });
      colX += colWidths[i];
    });
    tableY += 24;

    content.activities.forEach((act, idx) => {
      const rowHeight = Math.max(26, Math.ceil(act.title.length / 30) * 14 + 10);
      if (tableY + rowHeight > doc.page.height - 80) {
        doc.addPage();
        tableY = doc.page.margins.top;
      }
      if (idx % 2 === 1) {
        doc.rect(doc.page.margins.left, tableY, pageWidth, rowHeight).fill('#F8F6F1');
      }
      doc.rect(doc.page.margins.left, tableY, pageWidth, rowHeight).lineWidth(0.4).strokeColor(border).stroke();

      colX = doc.page.margins.left;
      const cells = [
        String(idx + 1),
        act.date,
        act.title,
        labelForType(act.type),
        act.coordinator,
        String(act.participantCount),
      ];
      doc.font('Helvetica').fontSize(8.5).fillColor(ink);
      cells.forEach((val, i) => {
        doc.text(val, colX + 5, tableY + 7, { width: colWidths[i] - 10, align: i === 5 ? 'right' : 'left' });
        colX += colWidths[i];
      });
      tableY += rowHeight;
    });

    // ── Activity-wise Details Pages ──
    content.activities.forEach((act, idx) => {
      doc.addPage();
      doc.font('Helvetica').fontSize(9).fillColor(navy).text(
        `ACTIVITY ${idx + 1}  ·  ${labelForType(act.type).toUpperCase()}  ·  ${act.accessionNo}`
      );
      doc.moveDown(0.3);
      doc.font('Times-Bold').fontSize(17).fillColor(ink).text(act.title);
      doc.moveDown(0.6);

      doc.rect(doc.page.margins.left, doc.y, pageWidth, 48).fill('#F8F6F1');
      const boxY = doc.y;
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(muted);
      doc.text('Date', doc.page.margins.left + 10, boxY + 8);
      doc.text('Venue', doc.page.margins.left + 125, boxY + 8);
      doc.text('Participants', doc.page.margins.left + 350, boxY + 8);

      doc.font('Helvetica').fontSize(9.5).fillColor(ink);
      doc.text(act.date, doc.page.margins.left + 10, boxY + 21);
      doc.text(act.venue, doc.page.margins.left + 125, boxY + 21, { width: 215 });
      doc.text(String(act.participantCount), doc.page.margins.left + 350, boxY + 21);
      doc.y = boxY + 56;

      doc.font('Helvetica').fontSize(9.5).fillColor(muted).text(
        `Coordinator: ${act.coordinator}   |   Resource Person: ${act.resourcePerson}`
      );
      doc.moveDown(0.9);

      const addSection = (heading: string, body: string) => {
        doc.font('Times-Bold').fontSize(12).fillColor(navy).text(heading);
        doc.moveDown(0.25);
        doc.font('Helvetica').fontSize(10).fillColor(ink).text(body, { lineGap: 3.5, align: 'justify' });
        doc.moveDown(0.75);
      };

      addSection('Objectives', act.objectives);
      addSection('Detailed Description', act.description);
      addSection('Outcomes', act.outcomes);

      if (act.photos.length > 0) {
        doc.font('Times-Bold').fontSize(12).fillColor(navy).text('Photographic Evidence');
        doc.moveDown(0.4);
        act.photos.forEach((ph, pIdx) => {
          const imgData = resolveLocalImageBuffer(ph.url);
          if (imgData && doc.y + 185 < doc.page.height - 70) {
            try {
              doc.image(imgData.buffer, doc.page.margins.left, doc.y, {
                fit: [pageWidth * 0.72, 165],
              });
              doc.y += 170;
            } catch {
              // Skip unreadable image buffer gracefully
            }
          }
          doc.font('Times-Italic').fontSize(9).fillColor(muted).text(
            `Fig. ${idx + 1}.${pIdx + 1} — ${ph.caption || ph.fileName}`
          );
          doc.moveDown(0.6);
        });
      }
    });

    // ── Final Page: Outcomes, Conclusion & Signatures ──
    doc.addPage();
    doc.font('Times-Bold').fontSize(18).fillColor(navy).text('Consolidated Outcomes');
    doc.moveDown(0.4);
    doc.font('Helvetica').fontSize(10.5).fillColor(ink).text(content.overallOutcomes, {
      align: 'justify',
      lineGap: 4.5,
    });

    doc.moveDown(1.8);
    doc.font('Times-Bold').fontSize(18).fillColor(navy).text('Conclusion');
    doc.moveDown(0.4);
    doc.font('Helvetica').fontSize(10.5).fillColor(ink).text(content.conclusion, {
      align: 'justify',
      lineGap: 4.5,
    });

    doc.moveDown(4.5);
    const endSigY = doc.y;
    doc.moveTo(leftX + 10, endSigY).lineTo(leftX + sigWidth - 10, endSigY).lineWidth(0.75).strokeColor(ink).stroke();
    doc.moveTo(rightX + 10, endSigY).lineTo(rightX + sigWidth - 10, endSigY).lineWidth(0.75).strokeColor(ink).stroke();

    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(ink);
    doc.text(content.coordinatorSignatoryName, leftX, endSigY + 8, { width: sigWidth, align: 'center' });
    doc.text(content.hodSignatoryName, rightX, endSigY + 8, { width: sigWidth, align: 'center' });

    doc.font('Helvetica').fontSize(9.5).fillColor(muted);
    doc.text(content.coordinatorSignatoryTitle, leftX, endSigY + 23, { width: sigWidth, align: 'center' });
    doc.text(content.hodSignatoryTitle, rightX, endSigY + 23, { width: sigWidth, align: 'center' });

    // ── Running Header & Page Numbers on Pages 2..N ──
    const range = doc.bufferedPageRange();
    for (let i = 1; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      doc.font('Helvetica').fontSize(8).fillColor(muted).text(
        `${content.departmentName}  ·  ${content.academicYear}`,
        doc.page.margins.left,
        28,
        { width: pageWidth, align: 'left' }
      );
      doc.moveTo(doc.page.margins.left, 42).lineTo(doc.page.width - doc.page.margins.right, 42).lineWidth(0.4).strokeColor(border).stroke();

      doc.moveTo(doc.page.margins.left, doc.page.height - 46).lineTo(doc.page.width - doc.page.margins.right, doc.page.height - 46).lineWidth(0.4).strokeColor(border).stroke();
      doc.font('Helvetica').fontSize(8.5).fillColor(muted).text(
        `Ref: ${report.reportCode} (v${report.currentVersion})`,
        doc.page.margins.left,
        doc.page.height - 38,
        { width: pageWidth / 2, align: 'left' }
      );
      doc.font('Helvetica').fontSize(8.5).fillColor(muted).text(
        `Page ${i + 1} of ${range.count}`,
        doc.page.margins.left + pageWidth / 2,
        doc.page.height - 38,
        { width: pageWidth / 2, align: 'right' }
      );
    }

    doc.end();
  });
}

export async function generateReportDocxBuffer(report: ExportableReport): Promise<Buffer> {
  const { content } = report;
  const totalParticipants = content.activities.reduce((sum, a) => sum + a.participantCount, 0);
  const tocEntries = buildTocEntries(content);

  const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: 'D6CEBE' };
  const borders = {
    top: cellBorder,
    bottom: cellBorder,
    left: cellBorder,
    right: cellBorder,
  };

  const summaryRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: ['#', 'Date', 'Activity Title', 'Type', 'Coordinator', 'Participants'].map(
        (headerText) =>
          new TableCell({
            borders,
            shading: { fill: '1E3A8A' },
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: headerText, bold: true, color: 'FFFFFF', size: 18, font: 'Calibri' }),
                ],
              }),
            ],
          })
      ),
    }),
    ...content.activities.map(
      (act, idx) =>
        new TableRow({
          children: [
            String(idx + 1),
            act.date,
            act.title,
            labelForType(act.type),
            act.coordinator,
            String(act.participantCount),
          ].map(
            (val) =>
              new TableCell({
                borders,
                shading: idx % 2 === 1 ? { fill: 'F8F6F1' } : undefined,
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: val, size: 18, font: 'Calibri', color: '1C1917' })],
                  }),
                ],
              })
          ),
        })
    ),
  ];

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            children: [
              new Paragraph({ text: '' }),
              new Paragraph({ text: '_________________________', alignment: AlignmentType.CENTER }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: content.coordinatorSignatoryName, bold: true, font: 'Calibri', size: 22 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: content.coordinatorSignatoryTitle, color: '57534E', font: 'Calibri', size: 18 })],
              }),
            ],
          }),
          new TableCell({
            children: [
              new Paragraph({ text: '' }),
              new Paragraph({ text: '_________________________', alignment: AlignmentType.CENTER }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: content.hodSignatoryName, bold: true, font: 'Calibri', size: 22 })],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: content.hodSignatoryTitle, color: '57534E', font: 'Calibri', size: 18 })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const children: Array<Paragraph | Table> = [
    // Cover Page
    new Paragraph({ text: '', spacing: { before: 1200 } }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: content.collegeName.toUpperCase(),
          bold: true,
          color: '1E3A8A',
          size: 28,
          font: 'Georgia',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: 800 },
      children: [
        new TextRun({ text: content.departmentName, color: '57534E', size: 24, font: 'Calibri' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 280 },
      children: [
        new TextRun({ text: content.reportTitle, bold: true, color: '1C1917', size: 46, font: 'Georgia' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({ text: `Academic Year: ${content.academicYear}`, size: 24, font: 'Calibri', color: '57534E' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: `Ref: ${report.reportCode}  |  Version ${report.currentVersion} (${report.status})`,
          size: 20,
          font: 'Calibri',
          color: '78716C',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1000, after: 80 },
      children: [new TextRun({ text: 'SUBMITTED BY', bold: true, color: '1E3A8A', size: 20, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: content.preparedBy, size: 26, font: 'Georgia', color: '1C1917' })],
    }),
    new Paragraph({ children: [new PageBreak()] }),

    // Certificate Page
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [new TextRun({ text: 'CERTIFICATE', bold: true, color: '1E3A8A', size: 36, font: 'Georgia' })],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { line: 380, after: 800 },
      children: [new TextRun({ text: content.certificateText, size: 24, font: 'Georgia', color: '1C1917' })],
    }),
    signatureTable,
    new Paragraph({ children: [new PageBreak()] }),

    // Table of Contents
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 280 },
      children: [new TextRun({ text: 'Table of Contents', bold: true, color: '1E3A8A', size: 32, font: 'Georgia' })],
    }),
    ...tocEntries.map(
      (entry) =>
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({ text: `${entry.title}  `, size: 22, font: 'Calibri', color: '1C1917' }),
            new TextRun({ text: `— Page ${entry.page}`, size: 20, font: 'Calibri', color: '78716C' }),
          ],
        })
    ),
    new Paragraph({ children: [new PageBreak()] }),

    // Summary Table
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 140 },
      children: [new TextRun({ text: 'Summary of Activities', bold: true, color: '1E3A8A', size: 32, font: 'Georgia' })],
    }),
    new Paragraph({
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: `Total Events: ${content.activities.length}  |  Total Participants: ${totalParticipants}`,
          size: 20,
          color: '57534E',
          font: 'Calibri',
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: summaryRows,
    }),
  ];

  // Activity-wise pages
  content.activities.forEach((act, idx) => {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: `ACTIVITY ${idx + 1} · ${labelForType(act.type)} · ${act.accessionNo}`,
            size: 18,
            color: '1E3A8A',
            bold: true,
            font: 'Calibri',
          }),
        ],
      })
    );
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 180 },
        children: [new TextRun({ text: act.title, bold: true, size: 30, font: 'Georgia', color: '1C1917' })],
      })
    );
    children.push(
      new Paragraph({
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: `Date: ${act.date}  |  Venue: ${act.venue}  |  Participants: ${act.participantCount}  |  Coordinator: ${act.coordinator}  |  Resource Person: ${act.resourcePerson}`,
            size: 19,
            color: '57534E',
            font: 'Calibri',
          }),
        ],
      })
    );

    const pushSub = (heading: string, body: string) => {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 160, after: 80 },
          children: [new TextRun({ text: heading, bold: true, size: 24, color: '1E3A8A', font: 'Georgia' })],
        })
      );
      children.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 140, line: 300 },
          children: [new TextRun({ text: body, size: 21, font: 'Calibri', color: '1C1917' })],
        })
      );
    };

    pushSub('Objectives', act.objectives);
    pushSub('Detailed Description', act.description);
    pushSub('Outcomes', act.outcomes);

    if (act.photos.length > 0) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 160, after: 100 },
          children: [new TextRun({ text: 'Photographic Evidence', bold: true, size: 24, color: '1E3A8A', font: 'Georgia' })],
        })
      );
      act.photos.forEach((ph, pIdx) => {
        const imgData = resolveLocalImageBuffer(ph.url);
        if (imgData) {
          children.push(
            new Paragraph({
              spacing: { after: 60 },
              children: [
                new ImageRun({
                  data: imgData.buffer,
                  transformation: { width: 420, height: 280 },
                  type: imgData.ext,
                }),
              ],
            })
          );
        }
        children.push(
          new Paragraph({
            spacing: { after: 160 },
            children: [
              new TextRun({
                text: `Fig. ${idx + 1}.${pIdx + 1} — ${ph.caption || ph.fileName}`,
                italics: true,
                size: 18,
                color: '57534E',
                font: 'Georgia',
              }),
            ],
          })
        );
      });
    }
  });

  // Final Page: Outcomes, Conclusion, Signatures
  children.push(new Paragraph({ children: [new PageBreak()] }));
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 140 },
      children: [new TextRun({ text: 'Consolidated Outcomes', bold: true, size: 32, color: '1E3A8A', font: 'Georgia' })],
    })
  );
  children.push(
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { after: 320, line: 320 },
      children: [new TextRun({ text: content.overallOutcomes, size: 22, font: 'Calibri', color: '1C1917' })],
    })
  );
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 140 },
      children: [new TextRun({ text: 'Conclusion', bold: true, size: 32, color: '1E3A8A', font: 'Georgia' })],
    })
  );
  children.push(
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { after: 720, line: 320 },
      children: [new TextRun({ text: content.conclusion, size: 22, font: 'Calibri', color: '1C1917' })],
    })
  );
  children.push(signatureTable);

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${content.departmentName}  ·  ${content.academicYear}`,
                    size: 16,
                    color: '78716C',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `Ref: ${report.reportCode} (v${report.currentVersion})   |   Page `,
                    size: 16,
                    color: '78716C',
                    font: 'Calibri',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '78716C', font: 'Calibri' }),
                  new TextRun({ text: ' of ', size: 16, color: '78716C', font: 'Calibri' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '78716C', font: 'Calibri' }),
                ],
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
