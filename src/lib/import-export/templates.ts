import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  HeadingLevel,
  ShadingType,
} from 'docx';
import {
  IMPORT_TEMPLATE_COLUMNS,
  SAMPLE_PRODUCT_ROW,
  TEMPLATE_INSTRUCTIONS,
} from './spec';

export async function generateExcelImportTemplate(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Ganacsi Pro — J-Som Tech';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Products', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = IMPORT_TEMPLATE_COLUMNS.map((header) => ({
    header,
    key: header,
    width: Math.max(16, header.length + 4),
  }));

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF002244' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  sheet.addRow(SAMPLE_PRODUCT_ROW);

  // Add Instructions sheet
  const guide = workbook.addWorksheet('Instructions');
  guide.columns = [{ header: 'Ganacsi Pro Bulk Import Instructions (EN / SO)', key: 'note', width: 110 }];
  guide.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  guide.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1769FF' } };
  for (const line of TEMPLATE_INSTRUCTIONS) {
    guide.addRow({ note: line });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generateCsvImportTemplate(): Buffer {
  const csv = Papa.unparse({
    fields: [...IMPORT_TEMPLATE_COLUMNS],
    data: [IMPORT_TEMPLATE_COLUMNS.map((col) => SAMPLE_PRODUCT_ROW[col])],
  });
  return Buffer.from(csv, 'utf8');
}

export async function generateWordImportTemplate(): Promise<Buffer> {
  const headerCells = IMPORT_TEMPLATE_COLUMNS.map(
    (col) =>
      new TableCell({
        shading: { type: ShadingType.SOLID, color: '002244', fill: '002244' },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: col,
                bold: true,
                color: 'FFFFFF',
                size: 16,
              }),
            ],
          }),
        ],
      })
  );

  const sampleCells = IMPORT_TEMPLATE_COLUMNS.map(
    (col) =>
      new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: String(SAMPLE_PRODUCT_ROW[col] ?? ''),
                size: 16,
              }),
            ],
          }),
        ],
      })
  );

  const doc = new Document({
    creator: 'Ganacsi Pro by J-Som Tech',
    title: 'Ganacsi Pro Product Import Template',
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: 'landscape',
            },
          },
        },
        children: [
          new Paragraph({
            text: 'GANACSI PRO — BULK PRODUCT IMPORT TEMPLATE (J-SOM TECH)',
            heading: HeadingLevel.HEADING_1,
          }),
          ...TEMPLATE_INSTRUCTIONS.map(
            (line) =>
              new Paragraph({
                children: [new TextRun({ text: line, size: 18 })],
                spacing: { after: 80 },
              })
          ),
          new Paragraph({
            text: 'Product Data Table (Add one row per product below the sample row):',
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 200, after: 120 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({ tableHeader: true, children: headerCells }),
              new TableRow({ children: sampleCells }),
            ],
          }),
        ],
      },
    ],
  });

  return await Packer.toBuffer(doc);
}
