import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import JSZip from 'jszip';
import {
  IMPORT_TEMPLATE_COLUMNS,
  type SupportedBulkFormat,
} from './spec';
import {
  calculateLandedCost,
  calculateSmartPricing,
  type PricingMethod,
} from '@/lib/finance/costing';
import { serializeToCsv } from '@/lib/utils/csv';

export interface ValidatedImportRow {
  rowNumber: number;
  productName: string;
  sku: string;
  barcode: string;
  category: string;
  supplier: string;
  cartonsPurchased: number;
  purchasePricePerCarton: number;
  loadingFeePerCarton: number;
  additionalCosts: number;
  dozensPerCarton: number;
  piecesPerDozen: number;
  // Server-recalculated authoritative values
  totalQuantity: number;
  costPerCarton: number;
  costPerDozen: number;
  costPerPiece: number;
  desiredProfit: number;
  profitType: PricingMethod;
  sellingPrice: number;
  minimumSellingPrice: number;
  expectedProfitPerUnit: number;
  expectedTotalProfit: number;
  currency: string;
  // Validation state
  status: 'valid' | 'warning' | 'error';
  errors: string[];
  warnings: string[];
}

export interface ImportPreviewSummary {
  fileName: string;
  detectedFormat: SupportedBulkFormat;
  totalRows: number;
  validCount: number;
  warningCount: number;
  errorCount: number;
  rows: ValidatedImportRow[];
  errorReportCsv: string;
}

const MAX_IMPORT_BYTES = 10 * 1024 * 1024; // 10MB

const ALLOWED_MIME_BY_FORMAT: Record<SupportedBulkFormat, string[]> = {
  xlsx: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/octet-stream',
    '',
  ],
  csv: [
    'text/csv',
    'application/csv',
    'text/plain',
    'application/vnd.ms-excel',
    'application/octet-stream',
    '',
  ],
  docx: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
    '',
  ],
};

export function detectAndValidateImportFile(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): { ok: boolean; format?: SupportedBulkFormat; error?: string } {
  if (params.sizeBytes <= 0 || params.sizeBytes > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: 'File size must be between 1 byte and 10MB.',
    };
  }

  const ext = params.fileName.toLowerCase().split('.').pop() || '';
  if (ext !== 'xlsx' && ext !== 'csv' && ext !== 'docx') {
    return {
      ok: false,
      error: 'Unsupported file extension. Upload an Excel (.xlsx), CSV (.csv), or Word (.docx) file.',
    };
  }

  const format = ext as SupportedBulkFormat;
  const normalizedMime = (params.mimeType || '').toLowerCase().split(';')[0].trim();
  if (!ALLOWED_MIME_BY_FORMAT[format].includes(normalizedMime)) {
    return {
      ok: false,
      error: `Invalid MIME type "${normalizedMime}" for .${format} upload.`,
    };
  }

  return { ok: true, format };
}

function normalizeHeader(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const REQUIRED_NORMALIZED_HEADERS = [
  'product name',
  'sku',
  'number of cartons',
  'purchase price per carton',
  'dozens per carton',
];

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseWordTableRowsFromXml(xml: string): string[][] {
  const tables = xml.match(/<w:tbl[\s\S]*?<\/w:tbl>/g) || [];
  let bestRows: string[][] = [];

  for (const tbl of tables) {
    const trMatches = tbl.match(/<w:tr[\s\S]*?<\/w:tr>/g) || [];
    const parsedTable: string[][] = [];
    for (const tr of trMatches) {
      const tcMatches = tr.match(/<w:tc[\s\S]*?<\/w:tc>/g) || [];
      const rowCells: string[] = tcMatches.map((tc) => {
        const texts = Array.from(tc.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)).map(
          (m) => decodeXmlEntities(m[1])
        );
        return texts.join('').trim();
      });
      if (rowCells.some((c) => c.length > 0)) {
        parsedTable.push(rowCells);
      }
    }
    if (parsedTable.length > bestRows.length) {
      bestRows = parsedTable;
    }
  }

  return bestRows;
}

async function extractRawGrid(
  buffer: Buffer,
  format: SupportedBulkFormat
): Promise<{ headers: string[]; dataRows: Record<string, string>[] }> {
  if (format === 'csv') {
    const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
    });
    const headers = parsed.meta.fields || [];
    return { headers, dataRows: parsed.data || [] };
  }

  if (format === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = wb.getWorksheet('Products') || wb.worksheets[0];
    if (!sheet) {
      throw new Error('Excel workbook contains no worksheets.');
    }

    const headers: string[] = [];
    const headerRow = sheet.getRow(1);
    headerRow.eachCell({ includeEmpty: false }, (cell, colIdx) => {
      headers[colIdx - 1] = String(cell.text || cell.value || '').trim();
    });

    const dataRows: Record<string, string>[] = [];
    sheet.eachRow({ includeEmpty: false }, (row, rowIdx) => {
      if (rowIdx === 1) return;
      const obj: Record<string, string> = {};
      let hasAny = false;
      headers.forEach((h, idx) => {
        if (!h) return;
        const cell = row.getCell(idx + 1);
        let val = '';
        if (cell.value !== null && cell.value !== undefined) {
          if (typeof cell.value === 'object' && 'result' in cell.value) {
            val = String(cell.value.result ?? '');
          } else {
            val = String(cell.text || cell.value || '');
          }
        }
        val = val.trim();
        if (val) hasAny = true;
        obj[h] = val;
      });
      if (hasAny) dataRows.push(obj);
    });

    return { headers: headers.filter(Boolean), dataRows };
  }

  // Word (.docx) structured table parser
  const zip = await JSZip.loadAsync(buffer);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Invalid Word (.docx) file: missing word/document.xml.');
  }
  const xml = await docXmlFile.async('string');
  const grid = parseWordTableRowsFromXml(xml);
  if (grid.length < 2) {
    throw new Error(
      'Word document must contain a structured product table using the official Ganacsi Pro Word template headings.'
    );
  }

  const headers = grid[0].map((h) => h.trim());
  const dataRows: Record<string, string>[] = [];
  for (let i = 1; i < grid.length; i++) {
    const obj: Record<string, string> = {};
    let hasAny = false;
    headers.forEach((h, idx) => {
      const val = (grid[i][idx] || '').trim();
      if (val) hasAny = true;
      obj[h] = val;
    });
    if (hasAny) dataRows.push(obj);
  }
  return { headers, dataRows };
}

function getField(row: Record<string, string>, canonicalName: string): string {
  if (row[canonicalName] !== undefined) return String(row[canonicalName]).trim();
  const target = normalizeHeader(canonicalName);
  for (const [k, v] of Object.entries(row)) {
    if (normalizeHeader(k) === target) return String(v ?? '').trim();
  }
  return '';
}

function parseNumeric(raw: string, fallback = NaN): number {
  if (!raw) return fallback;
  const cleaned = raw.replace(/[$,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

function normalizeProfitType(raw: string): PricingMethod | null {
  const v = raw.toLowerCase().replace(/[^a-z]+/g, '_').trim();
  if (!v || v === 'fixed' || v === 'fixed_profit') return 'fixed_profit';
  if (v === 'markup' || v === 'markup_percent' || v === 'markup_percentage') return 'markup_percent';
  if (v === 'margin' || v === 'margin_percent' || v === 'profit_margin') return 'margin_percent';
  if (v === 'manual' || v === 'custom') return 'manual';
  return null;
}

export async function parseAndValidateBulkImport(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  existingSkus: Set<string>;
  defaultCurrency?: string;
}): Promise<{ ok: boolean; error?: string; preview?: ImportPreviewSummary }> {
  const fileCheck = detectAndValidateImportFile({
    fileName: params.fileName,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.length,
  });

  if (!fileCheck.ok || !fileCheck.format) {
    return { ok: false, error: fileCheck.error };
  }

  let headers: string[];
  let dataRows: Record<string, string>[];
  try {
    const extracted = await extractRawGrid(params.buffer, fileCheck.format);
    headers = extracted.headers;
    dataRows = extracted.dataRows;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse uploaded file.',
    };
  }

  const normalizedHeaders = new Set(headers.map(normalizeHeader));
  const missingHeaders = REQUIRED_NORMALIZED_HEADERS.filter((req) => !normalizedHeaders.has(req));
  if (missingHeaders.length > 0) {
    return {
      ok: false,
      error: `Missing required template columns: ${missingHeaders.join(', ')}. Download the official ${fileCheck.format.toUpperCase()} template and keep the header row intact.`,
    };
  }

  const seenSkusInFile = new Set<string>();
  const validatedRows: ValidatedImportRow[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const raw = dataRows[i];
    const rowNumber = i + 2; // 1-indexed header row
    const errors: string[] = [];
    const warnings: string[] = [];

    const productName = getField(raw, 'Product Name');
    const sku = getField(raw, 'SKU');
    const barcode = getField(raw, 'Barcode');
    const category = getField(raw, 'Category');
    const supplier = getField(raw, 'Supplier');

    if (productName.length < 2) errors.push('Missing or invalid Product Name.');
    if (!sku) errors.push('Missing SKU.');
    else {
      const skuKey = sku.toUpperCase();
      if (seenSkusInFile.has(skuKey)) {
        errors.push(`Duplicate SKU "${sku}" inside uploaded file.`);
      }
      seenSkusInFile.add(skuKey);
      if (params.existingSkus.has(skuKey)) {
        errors.push(`SKU "${sku}" already exists in your catalog (skipped to prevent duplicate stock).`);
      }
    }

    const cartons = parseNumeric(getField(raw, 'Number of Cartons'));
    const pricePerCarton = parseNumeric(getField(raw, 'Purchase Price Per Carton'));
    const loadingFee = parseNumeric(getField(raw, 'Loading Fee Per Carton'), 0);
    const additionalCosts = parseNumeric(getField(raw, 'Additional Costs'), 0);
    const dozensPerCarton = parseNumeric(getField(raw, 'Dozens Per Carton'), 1);
    const piecesPerDozen = parseNumeric(getField(raw, 'Pieces Per Dozen'), 12);
    const desiredProfit = parseNumeric(getField(raw, 'Desired Profit'), 0);
    const rawSellingPrice = parseNumeric(getField(raw, 'Selling Price'), NaN);
    const rawMinPrice = parseNumeric(getField(raw, 'Minimum Selling Price'), NaN);

    const profitTypeRaw = getField(raw, 'Profit Type');
    const profitType = normalizeProfitType(profitTypeRaw);

    const currency = (getField(raw, 'Currency') || params.defaultCurrency || 'USD').toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      errors.push(`Invalid currency "${currency}" (expected 3-letter ISO code like USD, SOS).`);
    }

    if (Number.isNaN(cartons) || cartons <= 0) errors.push('Number of Cartons must be > 0.');
    if (Number.isNaN(pricePerCarton) || pricePerCarton < 0) errors.push('Purchase Price Per Carton must be >= 0.');
    if (Number.isNaN(loadingFee) || loadingFee < 0) errors.push('Loading Fee Per Carton must be >= 0.');
    if (Number.isNaN(additionalCosts) || additionalCosts < 0) errors.push('Additional Costs must be >= 0.');
    if (Number.isNaN(dozensPerCarton) || dozensPerCarton <= 0) errors.push('Dozens Per Carton must be > 0.');
    if (Number.isNaN(piecesPerDozen) || piecesPerDozen <= 0) errors.push('Pieces Per Dozen must be > 0.');
    if (!profitType) errors.push(`Invalid Profit Type "${profitTypeRaw}". Use fixed_profit, markup_percent, margin_percent, or manual.`);
    if (profitType === 'margin_percent' && desiredProfit >= 100) {
      errors.push('Profit Margin percentage must be less than 100%.');
    }

    // Authoritative Server-Side Recalculation (never trust uploaded formulas)
    const landed = calculateLandedCost({
      cartonsPurchased: Number.isFinite(cartons) && cartons > 0 ? cartons : 1,
      purchasePricePerCarton: Number.isFinite(pricePerCarton) && pricePerCarton >= 0 ? pricePerCarton : 0,
      loadingFeePerCarton: Number.isFinite(loadingFee) && loadingFee >= 0 ? loadingFee : 0,
      otherAdditionalCost: Number.isFinite(additionalCosts) && additionalCosts >= 0 ? additionalCosts : 0,
      dozensPerCarton: Number.isFinite(dozensPerCarton) && dozensPerCarton > 0 ? dozensPerCarton : 1,
      piecesPerDozen: Number.isFinite(piecesPerDozen) && piecesPerDozen > 0 ? piecesPerDozen : 12,
    });

    const pricing = calculateSmartPricing({
      unitCost: landed.costPerDozen,
      pricingMethod: profitType || 'fixed_profit',
      desiredProfitValue: Number.isFinite(desiredProfit) ? desiredProfit : 0,
      manualSellingPrice: Number.isFinite(rawSellingPrice) ? rawSellingPrice : landed.costPerDozen,
      dozensPerCarton: landed.dozensPerCarton,
      totalSellingUnits: landed.totalDozens,
      customMinimumSellingPrice: Number.isFinite(rawMinPrice) ? rawMinPrice : undefined,
    });

    // Detect calculation discrepancies between spreadsheet and server recalculation
    const uploadedCostDozen = parseNumeric(getField(raw, 'Cost Per Dozen'), NaN);
    if (Number.isFinite(uploadedCostDozen) && Math.abs(uploadedCostDozen - landed.costPerDozen) > 0.02) {
      warnings.push(
        `Spreadsheet Cost/Dozen (${uploadedCostDozen}) differed from server landed cost (${landed.costPerDozen}); server value will be used.`
      );
    }

    const uploadedTotalQty = parseNumeric(getField(raw, 'Total Quantity'), NaN);
    if (Number.isFinite(uploadedTotalQty) && Math.abs(uploadedTotalQty - landed.totalDozens) > 0.01) {
      warnings.push(
        `Spreadsheet Total Quantity (${uploadedTotalQty}) differed from Cartons × Dozens (${landed.totalDozens}); recalculated.`
      );
    }

    if (pricing.minimumSellingPrice > pricing.sellingPrice) {
      errors.push('Minimum Selling Price cannot exceed Selling Price.');
    }
    if (pricing.sellingPrice < landed.costPerDozen && errors.length === 0) {
      warnings.push('Selling Price is below landed Cost Per Dozen (negative profit margin).');
    }

    const status = errors.length > 0 ? 'error' : warnings.length > 0 ? 'warning' : 'valid';

    validatedRows.push({
      rowNumber,
      productName,
      sku,
      barcode,
      category,
      supplier,
      cartonsPurchased: landed.cartonsPurchased,
      purchasePricePerCarton: Number.isFinite(pricePerCarton) ? pricePerCarton : 0,
      loadingFeePerCarton: Number.isFinite(loadingFee) ? loadingFee : 0,
      additionalCosts: Number.isFinite(additionalCosts) ? additionalCosts : 0,
      dozensPerCarton: landed.dozensPerCarton,
      piecesPerDozen: landed.piecesPerDozen,
      totalQuantity: landed.totalDozens,
      costPerCarton: landed.costPerCarton,
      costPerDozen: landed.costPerDozen,
      costPerPiece: landed.costPerPiece,
      desiredProfit: Number.isFinite(desiredProfit) ? desiredProfit : 0,
      profitType: profitType || 'fixed_profit',
      sellingPrice: pricing.sellingPrice,
      minimumSellingPrice: pricing.minimumSellingPrice,
      expectedProfitPerUnit: pricing.profitPerUnit,
      expectedTotalProfit: pricing.expectedTotalProfit,
      currency,
      status,
      errors,
      warnings,
    });
  }

  const errorRows = validatedRows.filter((r) => r.status === 'error');
  const warningRows = validatedRows.filter((r) => r.status === 'warning');
  const validRows = validatedRows.filter((r) => r.status === 'valid');

  const errorReportCsv = serializeToCsv(
    [
      { key: 'rowNumber', label: 'Row #' },
      { key: 'productName', label: 'Product Name' },
      { key: 'sku', label: 'SKU' },
      { key: 'status', label: 'Status' },
      { key: 'issues', label: 'Errors & Warnings' },
    ],
    validatedRows
      .filter((r) => r.errors.length > 0 || r.warnings.length > 0)
      .map((r) => ({
        rowNumber: r.rowNumber,
        productName: r.productName,
        sku: r.sku,
        status: r.status,
        issues: [...r.errors, ...r.warnings].join(' | '),
      }))
  );

  return {
    ok: true,
    preview: {
      fileName: params.fileName,
      detectedFormat: fileCheck.format,
      totalRows: validatedRows.length,
      validCount: validRows.length,
      warningCount: warningRows.length,
      errorCount: errorRows.length,
      rows: validatedRows,
      errorReportCsv,
    },
  };
}

export { IMPORT_TEMPLATE_COLUMNS };
