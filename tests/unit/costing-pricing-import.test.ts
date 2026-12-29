import { describe, it, expect } from 'vitest';
import {
  calculateLandedCost,
  allocateBatchAdditionalCosts,
  calculateSmartPricing,
  evaluateSellingPriceControl,
  calculateFifoCogs,
} from '@/lib/finance/costing';
import {
  generateExcelImportTemplate,
  generateCsvImportTemplate,
  generateWordImportTemplate,
} from '@/lib/import-export/templates';
import {
  parseAndValidateBulkImport,
  detectAndValidateImportFile,
} from '@/lib/import-export/parser';
import { generateBulkProductExport } from '@/lib/import-export/exporter';

describe('Advanced Product Costing, Multi-Unit Packaging & Batch Allocation', () => {
  it('computes exact landed cost per carton, dozen, and piece matching the specification example', () => {
    const res = calculateLandedCost({
      cartonsPurchased: 1,
      purchasePricePerCarton: 200,
      loadingFeePerCarton: 10,
      dozensPerCarton: 20,
      piecesPerDozen: 12,
    });

    expect(res.totalPurchaseCost).toBe(200);
    expect(res.totalAdditionalCosts).toBe(10);
    expect(res.totalLandedCost).toBe(210);
    expect(res.costPerCarton).toBe(210);
    expect(res.costPerDozen).toBe(10.5);
    expect(res.costPerPiece).toBe(0.875);
    expect(res.piecesPerCarton).toBe(240);
  });

  it('allocates shared shipment expenses across multiple products with exact cent conservation', () => {
    const equal = allocateBatchAdditionalCosts({
      items: [
        { id: 'A', cartons: 3, purchasePricePerCarton: 100 },
        { id: 'B', cartons: 3, purchasePricePerCarton: 200 },
        { id: 'C', cartons: 3, purchasePricePerCarton: 300 },
      ],
      totalExpense: 100, // 100 / 3 = 33.33, 33.33, 33.34
      method: 'equal_per_carton',
    });
    expect(equal.ok).toBe(true);
    const sumEqual = equal.allocations.reduce((s, a) => s + a.allocatedAmount, 0);
    expect(Number(sumEqual.toFixed(2))).toBe(100);

    const prop = allocateBatchAdditionalCosts({
      items: [
        { id: 'A', cartons: 1, purchasePricePerCarton: 100 },
        { id: 'B', cartons: 1, purchasePricePerCarton: 300 },
      ],
      totalExpense: 80,
      method: 'proportional_by_value',
    });
    expect(prop.allocations[0].allocatedAmount).toBe(20);
    expect(prop.allocations[1].allocatedAmount).toBe(60);

    const invalidManual = allocateBatchAdditionalCosts({
      items: [
        { id: 'A', cartons: 1, purchasePricePerCarton: 100, manualAmount: 20 },
        { id: 'B', cartons: 1, purchasePricePerCarton: 100, manualAmount: 20 },
      ],
      totalExpense: 50,
      method: 'manual',
    });
    expect(invalidManual.ok).toBe(false);
  });

  it('computes FIFO COGS chronologically without overwriting older batch costs', () => {
    const fifo = calculateFifoCogs(
      [
        { id: 'batch-1', remainingUnits: 10, unitCost: 10.0 },
        { id: 'batch-2', remainingUnits: 10, unitCost: 12.0 },
      ],
      15
    );
    // 10 @ 10.00 + 5 @ 12.00 = 100 + 60 = 160
    expect(fifo.totalCogs).toBe(160);
    expect(fifo.consumptions).toHaveLength(2);
    expect(fifo.consumptions[0].consumedUnits).toBe(10);
    expect(fifo.consumptions[1].consumedUnits).toBe(5);
  });
});

describe('Smart Pricing (Fixed Profit, Markup vs Margin, Manual) & Minimum Price Lock', () => {
  it('distinguishes Fixed Profit, Markup %, and Profit Margin % accurately', () => {
    const fixed = calculateSmartPricing({
      unitCost: 10.5,
      pricingMethod: 'fixed_profit',
      desiredProfitValue: 3.0,
      dozensPerCarton: 20,
      totalSellingUnits: 200,
    });
    expect(fixed.sellingPrice).toBe(13.5);
    expect(fixed.profitPerUnit).toBe(3.0);
    expect(fixed.profitPerCarton).toBe(60.0);
    expect(fixed.expectedTotalProfit).toBe(600.0);

    // Markup 20%: 10.00 * (1 + 0.20) = 12.00
    const markup = calculateSmartPricing({
      unitCost: 10.0,
      pricingMethod: 'markup_percent',
      desiredProfitValue: 20,
    });
    expect(markup.sellingPrice).toBe(12.0);
    expect(markup.markupPercent).toBe(20);

    // Profit Margin 20%: 10.00 / (1 - 0.20) = 12.50
    const margin = calculateSmartPricing({
      unitCost: 10.0,
      pricingMethod: 'margin_percent',
      desiredProfitValue: 20,
    });
    expect(margin.sellingPrice).toBe(12.5);
    expect(margin.marginPercent).toBe(20);
  });

  it('warns below Standard Price and blocks unauthorized cashiers below Minimum/Last Price', () => {
    const warn = evaluateSellingPriceControl({
      proposedUnitPrice: 12.0,
      standardSellingPrice: 13.5,
      minimumSellingPrice: 11.0,
      lastSellingPrice: 11.0,
      canOverrideMinimumPrice: false,
    });
    expect(warn.status).toBe('below_standard_warning');

    const blocked = evaluateSellingPriceControl({
      proposedUnitPrice: 10.8,
      standardSellingPrice: 13.5,
      minimumSellingPrice: 11.0,
      lastSellingPrice: 11.0,
      canOverrideMinimumPrice: false,
    });
    expect(blocked.status).toBe('below_minimum_blocked');

    const authorized = evaluateSellingPriceControl({
      proposedUnitPrice: 10.8,
      standardSellingPrice: 13.5,
      minimumSellingPrice: 11.0,
      lastSellingPrice: 11.0,
      canOverrideMinimumPrice: true,
    });
    expect(authorized.status).toBe('below_minimum_authorized');
  });
});

describe('Bulk Product Import & Export — Excel (.xlsx), CSV (.csv), Word (.docx)', () => {
  it('generates and server-parses the official Excel (.xlsx) template accurately', async () => {
    const xlsxBuf = await generateExcelImportTemplate();
    expect(xlsxBuf.length).toBeGreaterThan(1000);

    const parsed = await parseAndValidateBulkImport({
      buffer: xlsxBuf,
      fileName: 'Ganacsi_Pro_Product_Import_Template.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      existingSkus: new Set(),
    });

    expect(parsed.ok).toBe(true);
    expect(parsed.preview?.detectedFormat).toBe('xlsx');
    expect(parsed.preview?.totalRows).toBe(1);
    expect(parsed.preview?.rows[0].costPerCarton).toBe(210);
    expect(parsed.preview?.rows[0].costPerDozen).toBe(10.5);
    expect(parsed.preview?.rows[0].costPerPiece).toBe(0.875);
    expect(parsed.preview?.rows[0].sellingPrice).toBe(13.5);
    expect(parsed.preview?.rows[0].status).toBe('valid');
  });

  it('generates and server-parses the official CSV (.csv) template and flags duplicate SKUs', async () => {
    const csvBuf = generateCsvImportTemplate();
    const parsed = await parseAndValidateBulkImport({
      buffer: csvBuf,
      fileName: 'Ganacsi_Pro_Product_Import_Template.csv',
      mimeType: 'text/csv',
      existingSkus: new Set(['GP-SAMPLE-001']),
    });

    expect(parsed.ok).toBe(true);
    expect(parsed.preview?.detectedFormat).toBe('csv');
    expect(parsed.preview?.errorCount).toBe(1);
    expect(parsed.preview?.rows[0].errors[0]).toContain('already exists');
  });

  it('generates and server-parses the official structured Word (.docx) table template', async () => {
    const docxBuf = await generateWordImportTemplate();
    expect(docxBuf.length).toBeGreaterThan(1000);

    const parsed = await parseAndValidateBulkImport({
      buffer: docxBuf,
      fileName: 'Ganacsi_Pro_Product_Import_Template.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      existingSkus: new Set(),
    });

    expect(parsed.ok).toBe(true);
    expect(parsed.preview?.detectedFormat).toBe('docx');
    expect(parsed.preview?.totalRows).toBe(1);
    expect(parsed.preview?.rows[0].costPerDozen).toBe(10.5);
    expect(parsed.preview?.rows[0].costPerPiece).toBe(0.875);
    expect(parsed.preview?.rows[0].sellingPrice).toBe(13.5);
  });

  it('rejects unsupported executable/script files and exports valid .xlsx, .csv, and .docx catalogs', async () => {
    const badFile = detectAndValidateImportFile({
      fileName: 'attack.exe',
      mimeType: 'application/x-msdownload',
      sizeBytes: 512,
    });
    expect(badFile.ok).toBe(false);

    const sampleExportRow = [
      {
        name: 'Sugar 50kg',
        sku: 'SUG-50',
        barcode: '123456',
        category: 'Groceries',
        supplier: 'Baidoa Wholesale',
        status: 'active',
        quantityOnHand: 40,
        dozensPerCarton: 20,
        piecesPerDozen: 12,
        costPerCarton: 210,
        costPerDozen: 10.5,
        costPerPiece: 0.875,
        pricingMethod: 'fixed_profit',
        desiredProfit: 3,
        sellingPrice: 13.5,
        recommendedSellingPrice: 14,
        minimumSellingPrice: 11,
        lastSellingPrice: 11,
        currency: 'USD',
      },
    ];

    const xlsx = await generateBulkProductExport({ tenantName: 'Test Biz', format: 'xlsx', rows: sampleExportRow });
    const csv = await generateBulkProductExport({ tenantName: 'Test Biz', format: 'csv', rows: sampleExportRow });
    const docx = await generateBulkProductExport({ tenantName: 'Test Biz', format: 'docx', rows: sampleExportRow });

    expect(xlsx.buffer.length).toBeGreaterThan(500);
    expect(csv.buffer.toString('utf8')).toContain('SUG-50');
    expect(docx.buffer.length).toBeGreaterThan(500);
  });
});
