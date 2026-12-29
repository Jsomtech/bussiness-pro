import ExcelJS from 'exceljs';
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
import { serializeToCsv } from '@/lib/utils/csv';
import type { SupportedBulkFormat } from './spec';

export interface ExportableProductRow {
  name: string;
  sku: string;
  barcode: string;
  category: string;
  supplier: string;
  status: string;
  quantityOnHand: number;
  dozensPerCarton: number;
  piecesPerDozen: number;
  costPerCarton: number;
  costPerDozen: number;
  costPerPiece: number;
  pricingMethod: string;
  desiredProfit: number;
  sellingPrice: number;
  recommendedSellingPrice: number;
  minimumSellingPrice: number;
  lastSellingPrice: number;
  currency: string;
}

const EXPORT_COLUMNS: { key: keyof ExportableProductRow; label: string }[] = [
  { key: 'name', label: 'Product Name' },
  { key: 'sku', label: 'SKU' },
  { key: 'barcode', label: 'Barcode' },
  { key: 'category', label: 'Category' },
  { key: 'supplier', label: 'Supplier' },
  { key: 'status', label: 'Status' },
  { key: 'quantityOnHand', label: 'Stock Qty' },
  { key: 'dozensPerCarton', label: 'Dozens/Carton' },
  { key: 'piecesPerDozen', label: 'Pieces/Dozen' },
  { key: 'costPerCarton', label: 'Cost/Carton' },
  { key: 'costPerDozen', label: 'Cost/Dozen' },
  { key: 'costPerPiece', label: 'Cost/Piece' },
  { key: 'pricingMethod', label: 'Pricing Method' },
  { key: 'desiredProfit', label: 'Desired Profit' },
  { key: 'sellingPrice', label: 'Selling Price' },
  { key: 'recommendedSellingPrice', label: 'Recommended Price' },
  { key: 'minimumSellingPrice', label: 'Min Selling Price' },
  { key: 'lastSellingPrice', label: 'Last Price' },
  { key: 'currency', label: 'Currency' },
];

export async function generateBulkProductExport(params: {
  tenantName: string;
  format: SupportedBulkFormat;
  rows: ExportableProductRow[];
}): Promise<{ buffer: Buffer; contentType: string; extension: SupportedBulkFormat }> {
  if (params.format === 'csv') {
    const csv = serializeToCsv(
      EXPORT_COLUMNS.map((c) => ({ key: String(c.key), label: c.label })),
      params.rows as unknown as Record<string, unknown>[]
    );
    return {
      buffer: Buffer.from(csv, 'utf8'),
      contentType: 'text/csv; charset=utf-8',
      extension: 'csv',
    };
  }

  if (params.format === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    wb.creator = `${params.tenantName} — Ganacsi Pro`;
    const ws = wb.addWorksheet('Products & Costing', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    ws.columns = EXPORT_COLUMNS.map((col) => ({
      header: col.label,
      key: String(col.key),
      width: Math.max(14, col.label.length + 4),
    }));

    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF002244' },
    };

    for (const r of params.rows) {
      ws.addRow(r);
    }

    const buf = await wb.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(buf),
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      extension: 'xlsx',
    };
  }

  // Word (.docx) export
  const docCols = EXPORT_COLUMNS.filter((c) =>
    [
      'name',
      'sku',
      'category',
      'supplier',
      'quantityOnHand',
      'costPerCarton',
      'costPerDozen',
      'costPerPiece',
      'sellingPrice',
      'minimumSellingPrice',
      'currency',
    ].includes(String(c.key))
  );

  const tableRows = [
    new TableRow({
      tableHeader: true,
      children: docCols.map(
        (c) =>
          new TableCell({
            shading: { type: ShadingType.SOLID, color: '002244', fill: '002244' },
            children: [
              new Paragraph({
                children: [new TextRun({ text: c.label, bold: true, color: 'FFFFFF', size: 16 })],
              }),
            ],
          })
      ),
    }),
    ...params.rows.map(
      (r) =>
        new TableRow({
          children: docCols.map(
            (c) =>
              new TableCell({
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: String(r[c.key] ?? ''), size: 16 })],
                  }),
                ],
              })
          ),
        })
    ),
  ];

  const doc = new Document({
    creator: 'Ganacsi Pro by J-Som Tech',
    sections: [
      {
        properties: { page: { size: { orientation: 'landscape' } } },
        children: [
          new Paragraph({
            text: `${params.tenantName} — Product Costing & Pricing Catalog`,
            heading: HeadingLevel.HEADING_1,
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Exported on ${new Date().toISOString().slice(0, 10)} • Total Products: ${params.rows.length} • Ganacsi Pro by J-Som Tech`,
                size: 18,
              }),
            ],
            spacing: { after: 180 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return {
    buffer,
    contentType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    extension: 'docx',
  };
}
