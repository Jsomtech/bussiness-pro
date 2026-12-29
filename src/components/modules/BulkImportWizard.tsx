'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  FileSpreadsheet,
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  ArrowRight,
} from 'lucide-react';
import { confirmBulkProductImportAction } from '@/actions/costing';
import {
  calculateLandedCost,
  calculateSmartPricing,
  type PricingMethod,
} from '@/lib/finance/costing';
import type {
  ImportPreviewSummary,
  ValidatedImportRow,
} from '@/lib/import-export/parser';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils/cn';
import type { SupportedLocale } from '@/i18n';

export function BulkImportWizard({
  locale,
  activeBranchId,
  activeBranchName,
}: {
  locale: SupportedLocale;
  activeBranchId: string;
  activeBranchName: string;
}) {
  const isSo = locale === 'so';
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreviewSummary | null>(null);
  const [editableRows, setEditableRows] = useState<ValidatedImportRow[]>([]);
  const [idemKey, setIdemKey] = useState('');
  const [result, setResult] = useState<{
    importedCount: number;
    skippedCount: number;
    errorCount: number;
    rowResults: { sku: string; productName: string; outcome: string; detail: string }[];
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleFileUpload = async (file: File) => {
    setUploadError(null);
    setResult(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/products/import/preview', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setUploadError(data.error || 'Could not parse uploaded file.');
        setPreview(null);
      } else {
        setPreview(data.preview);
        setEditableRows(data.preview.rows);
        setIdemKey(`imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
      }
    } catch {
      setUploadError('Network error while validating file.');
    } finally {
      setUploading(false);
    }
  };

  // Inline correction helper on preview table (Step 8)
  const updatePreviewRow = (index: number, patch: Partial<ValidatedImportRow>) => {
    setEditableRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const next = { ...row, ...patch };
        const errors: string[] = [];
        if (next.productName.trim().length < 2) errors.push('Product Name required.');
        if (!next.sku.trim()) errors.push('SKU required.');
        if (next.cartonsPurchased <= 0) errors.push('Cartons must be > 0.');
        if (next.dozensPerCarton <= 0) errors.push('Dozens/Carton must be > 0.');

        const landed = calculateLandedCost({
          cartonsPurchased: Math.max(0.01, next.cartonsPurchased),
          purchasePricePerCarton: Math.max(0, next.purchasePricePerCarton),
          loadingFeePerCarton: Math.max(0, next.loadingFeePerCarton),
          otherAdditionalCost: Math.max(0, next.additionalCosts),
          dozensPerCarton: Math.max(0.01, next.dozensPerCarton),
          piecesPerDozen: Math.max(0.01, next.piecesPerDozen),
        });
        const pricing = calculateSmartPricing({
          unitCost: landed.costPerDozen,
          pricingMethod: next.profitType as PricingMethod,
          desiredProfitValue: next.desiredProfit,
          manualSellingPrice: next.sellingPrice,
          dozensPerCarton: landed.dozensPerCarton,
          totalSellingUnits: landed.totalDozens,
          customMinimumSellingPrice: next.minimumSellingPrice,
        });

        if (pricing.minimumSellingPrice > pricing.sellingPrice) {
          errors.push('Min Price cannot exceed Selling Price.');
        }

        return {
          ...next,
          totalQuantity: landed.totalDozens,
          costPerCarton: landed.costPerCarton,
          costPerDozen: landed.costPerDozen,
          costPerPiece: landed.costPerPiece,
          sellingPrice: pricing.sellingPrice,
          expectedProfitPerUnit: pricing.profitPerUnit,
          expectedTotalProfit: pricing.expectedTotalProfit,
          errors,
          status: errors.length > 0 ? 'error' : next.warnings.length > 0 ? 'warning' : 'valid',
        };
      })
    );
  };

  const downloadErrorReport = () => {
    if (!preview?.errorReportCsv) return;
    const blob = new Blob([preview.errorReportCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Ganacsi_Pro_Import_Errors_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importableCount = editableRows.filter((r) => r.status !== 'error').length;
  const currentErrorCount = editableRows.filter((r) => r.status === 'error').length;

  return (
    <div className="space-y-6">
      {/* STEP 1: Official Downloadable Templates */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isSo
              ? 'Tallaabada 1: Soo Degso Qaabka Rasmiga ah (Templates)'
              : 'Step 1: Download Official Import Templates'}
          </CardTitle>
          <CardDescription>
            {isSo
              ? 'Mid kasta wuxuu leeyahay 20 tiir oo cad, tusaale dhab ah ($200 + $10 = $210 / 20 = $10.50), iyo tilmaamaha buuxinta.'
              : 'Each template includes all 20 validated columns, a realistic sample product row, and bilingual instructions.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <a
            href="/api/products/templates/xlsx"
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-brand-blue"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-brand-navy">Excel Template (.xlsx)</p>
                <p className="text-[11px] text-slate-500">Ganacsi_Pro_Product_Import_Template.xlsx</p>
              </div>
            </div>
            <Download className="h-4 w-4 text-brand-blue" />
          </a>

          <a
            href="/api/products/templates/csv"
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-brand-blue"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-brand-blue">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-brand-navy">CSV Template (.csv)</p>
                <p className="text-[11px] text-slate-500">Ganacsi_Pro_Product_Import_Template.csv</p>
              </div>
            </div>
            <Download className="h-4 w-4 text-brand-blue" />
          </a>

          <a
            href="/api/products/templates/docx"
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-brand-blue"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-brand-navy">Word Template (.docx)</p>
                <p className="text-[11px] text-slate-500">Ganacsi_Pro_Product_Import_Template.docx</p>
              </div>
            </div>
            <Download className="h-4 w-4 text-brand-blue" />
          </a>
        </CardContent>
      </Card>

      {/* STEPS 2–4: Upload & Server Validation */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isSo
              ? 'Tallaabooyinka 2–5: Soo Geli Faylka (Excel, CSV, ama Word)'
              : 'Steps 2–5: Upload Completed File for Preview & Validation'}
          </CardTitle>
          <CardDescription>
            {isSo
              ? 'Alaabta isla markiiba lama keydinayo. Nidaamku wuxuu marka hore hubinayaa tiirarka, xisaabinta qiimaha, iyo SKU-yada is-daba-galay.'
              : `Target Branch: ${activeBranchName}. Files are validated and recalculated on the server first — nothing is imported until you confirm.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {uploadError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700">
              {uploadError}
            </div>
          )}

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition-colors hover:border-brand-blue hover:bg-blue-50/30">
            <Upload className="h-8 w-8 text-brand-blue" />
            <p className="mt-3 text-sm font-bold text-brand-navy">
              {uploading
                ? isSo
                  ? 'Waa la akhrinayaa lana hubinayaa faylka...'
                  : 'Parsing & validating file on server...'
                : isSo
                  ? 'Guji si aad u doorato fayl .xlsx, .csv, ama .docx'
                  : 'Click to upload Excel (.xlsx), CSV (.csv), or Word (.docx)'}
            </p>
            <p className="mt-1 text-xs text-slate-500">Max 10MB • Auto-detects format & validates Word table headings</p>
            <input
              type="file"
              accept=".xlsx,.csv,.docx"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }}
            />
          </label>
        </CardContent>
      </Card>

      {/* STEPS 6–9: Preview & Validation Table with Inline Editing + Error Report */}
      {preview && !result && (
        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>
                {isSo ? 'Tallaabooyinka 6–9: Hubinta & Xaqiijinta Soo Gelinta' : 'Steps 6–9: Import Preview & Validation'}
              </CardTitle>
              <CardDescription>
                File: <strong>{preview.fileName}</strong> ({preview.detectedFormat.toUpperCase()}) •{' '}
                {editableRows.length} rows detected
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">Ready: {importableCount}</Badge>
              <Badge variant="danger">Errors: {currentErrorCount}</Badge>
              {preview.errorReportCsv && (
                <Button size="sm" variant="outline" onClick={downloadErrorReport}>
                  <Download className="h-3.5 w-3.5" />
                  {isSo ? 'Soo Degso Warbixinta Khaladaadka' : 'Download Error Report'}
                </Button>
              )}
              <Button
                size="sm"
                variant="primary"
                disabled={isPending || importableCount === 0 || !activeBranchId}
                onClick={() => {
                  startTransition(async () => {
                    const res = await confirmBulkProductImportAction({
                      branchId: activeBranchId,
                      fileName: preview.fileName,
                      fileFormat: preview.detectedFormat,
                      idempotencyKey: idemKey,
                      rows: editableRows,
                    });
                    if (res.ok) {
                      setResult({
                        importedCount: res.importedCount || 0,
                        skippedCount: res.skippedCount || 0,
                        errorCount: res.errorCount || 0,
                        rowResults: res.rowResults || [],
                      });
                    } else {
                      setUploadError(res.error || 'Import failed.');
                    }
                  });
                }}
              >
                {isPending
                  ? isSo
                    ? 'Waa la kaydinayaa...'
                    : 'Importing Products...'
                  : `${isSo ? 'Xaqiiji Soo Gelinta' : 'Confirm Import'} (${importableCount})`}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>

          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Row</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Product Name</th>
                  <th className="px-3 py-2.5">SKU</th>
                  <th className="px-3 py-2.5">Cartons</th>
                  <th className="px-3 py-2.5">Price/Ctn</th>
                  <th className="px-3 py-2.5">Cost/Doz</th>
                  <th className="px-3 py-2.5">Cost/Pc</th>
                  <th className="px-3 py-2.5">Sell Price</th>
                  <th className="px-3 py-2.5">Min Price</th>
                  <th className="px-3 py-2.5">Validation Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {editableRows.map((r, idx) => (
                  <tr
                    key={`${r.rowNumber}-${idx}`}
                    className={
                      r.status === 'error'
                        ? 'bg-red-50/70'
                        : r.status === 'warning'
                          ? 'bg-amber-50/60'
                          : ''
                    }
                  >
                    <td className="px-3 py-2 font-mono">{r.rowNumber}</td>
                    <td className="px-3 py-2">
                      {r.status === 'error' ? (
                        <Badge variant="danger">
                          <XCircle className="mr-1 h-3 w-3" /> Error
                        </Badge>
                      ) : r.status === 'warning' ? (
                        <Badge variant="warning">
                          <AlertTriangle className="mr-1 h-3 w-3" /> Recalculated
                        </Badge>
                      ) : (
                        <Badge variant="success">
                          <CheckCircle2 className="mr-1 h-3 w-3" /> Valid
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        value={r.productName}
                        onChange={(e) => updatePreviewRow(idx, { productName: e.target.value })}
                        className="w-40 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        value={r.sku}
                        onChange={(e) => updatePreviewRow(idx, { sku: e.target.value })}
                        className="w-28 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        value={r.cartonsPurchased}
                        onChange={(e) =>
                          updatePreviewRow(idx, { cartonsPurchased: Number(e.target.value) })
                        }
                        className="w-16 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2 tabular-nums">${r.purchasePricePerCarton.toFixed(2)}</td>
                    <td className="px-3 py-2 font-bold tabular-nums text-brand-navy">
                      ${r.costPerDozen.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 tabular-nums">${r.costPerPiece.toFixed(3)}</td>
                    <td className="px-3 py-2 font-bold tabular-nums text-brand-blue">
                      ${r.sellingPrice.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 tabular-nums">
                      <input
                        type="number"
                        step="0.01"
                        value={r.minimumSellingPrice}
                        onChange={(e) =>
                          updatePreviewRow(idx, { minimumSellingPrice: Number(e.target.value) })
                        }
                        className="w-20 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs tabular-nums"
                      />
                    </td>
                    <td className="max-w-xs px-3 py-2 text-[11px]">
                      {r.errors.map((err, i) => (
                        <p key={i} className="font-semibold text-red-700">
                          • {err}
                        </p>
                      ))}
                      {r.warnings.map((w, i) => (
                        <p key={i} className="text-amber-800">
                          • {w}
                        </p>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* STEP 11: Import Results Summary */}
      {result && (
        <Card className="border-emerald-200">
          <CardHeader>
            <CardTitle className="text-emerald-800">
              {isSo ? 'Natiijada Soo Gelinta Alaabta' : 'Bulk Import Results Summary'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="rounded-xl bg-emerald-50 p-4">
                <p className="text-xs text-emerald-700">Imported Successfully</p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-800">
                  {result.importedCount}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 p-4">
                <p className="text-xs text-amber-800">Skipped (Duplicates)</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-800">
                  {result.skippedCount}
                </p>
              </div>
              <div className="rounded-xl bg-red-50 p-4">
                <p className="text-xs text-red-700">Errors</p>
                <p className="mt-1 text-2xl font-extrabold text-red-700">
                  {result.errorCount}
                </p>
              </div>
            </div>

            <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
              {result.rowResults.map((rr, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
                >
                  <div>
                    <strong className="text-brand-navy">{rr.productName}</strong>{' '}
                    <span className="font-mono text-slate-400">({rr.sku})</span>
                    <p className="text-[11px] text-slate-500">{rr.detail}</p>
                  </div>
                  <Badge
                    variant={
                      rr.outcome === 'imported'
                        ? 'success'
                        : rr.outcome === 'skipped'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {rr.outcome}
                  </Badge>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/app/products"
                className={cn(buttonVariants({ variant: 'primary', size: 'sm' }))}
              >
                {isSo ? 'Eeg Liiska Alaabta' : 'View Products Catalog'}
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPreview(null);
                  setEditableRows([]);
                  setResult(null);
                }}
              >
                {isSo ? 'Soo Geli Fayl Kale' : 'Import Another File'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
