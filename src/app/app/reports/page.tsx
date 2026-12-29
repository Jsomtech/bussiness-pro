import Link from 'next/link';
import { Download } from 'lucide-react';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { resolveDateRange } from '@/lib/utils/dates';
import {
  generateWorkspaceReport,
  REPORT_CATALOG,
  type GeneratedReportResult,
  type ReportCode,
} from '@/lib/reports/engine';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DateRangeFilter } from '@/components/modules/DateRangeFilter';
import { PrintButton } from '@/components/modules/PrintButton';
import { ReportBarChart } from '@/components/charts/ReportBarChart';
import { cn } from '@/lib/utils/cn';

export default async function ReportsPage({
  searchParams,
}: {
  searchParams?: { type?: string; range?: string; from?: string; to?: string };
}) {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';
  const selectedCode = (
    REPORT_CATALOG.some((r) => r.code === searchParams?.type)
      ? searchParams?.type
      : 'daily_sales'
  ) as ReportCode;

  const dateRange = resolveDateRange(
    searchParams?.range,
    searchParams?.from,
    searchParams?.to
  );

  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let report: GeneratedReportResult = {
    code: selectedCode,
    titleEn: REPORT_CATALOG[0].titleEn,
    titleSo: REPORT_CATALOG[0].titleSo,
    columns: [],
    rows: [],
    summaryMetrics: [],
    chartPoints: [],
  };
  let accessError: string | null = null;

  if (configured && ctx) {
    try {
      report = await generateWorkspaceReport({
        ctx,
        reportCode: selectedCode,
        dateRange,
      });
    } catch (err) {
      accessError = err instanceof Error ? err.message : 'Unable to generate report.';
    }
  }

  const exportQuery = new URLSearchParams({
    type: selectedCode,
    range: dateRange.preset,
    from: dateRange.fromDate,
    to: dateRange.toDate,
  }).toString();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
            {t.workspaceNav.reports}
          </h1>
          <p className="text-xs text-slate-500">
            {dateRange.fromDate} → {dateRange.toDate} •{' '}
            {ctx?.selectedBranchFilterId === null
              ? t.common.allBranches
              : ctx?.activeBranch.name || 'Main Branch'}{' '}
            • {ctx?.currency || 'USD'}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <DateRangeFilter
            t={t}
            currentPreset={dateRange.preset}
            fromDate={dateRange.fromDate}
            toDate={dateRange.toDate}
          />
          <a
            href={`/api/reports/export?${exportQuery}`}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <Download className="h-4 w-4" />
            {t.common.exportCsv}
          </a>
          <PrintButton label={t.common.printPdf} />
        </div>
      </div>

      {/* 15 Report Selector Grid */}
      <div className="no-print grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {REPORT_CATALOG.map((item) => {
          const active = item.code === selectedCode;
          return (
            <Link
              key={item.code}
              href={`/app/reports?type=${item.code}&range=${dateRange.preset}&from=${dateRange.fromDate}&to=${dateRange.toDate}`}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors',
                active
                  ? 'border-brand-blue bg-brand-navy text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-brand-blue'
              )}
            >
              {isSo ? item.titleSo : item.titleEn}
            </Link>
          );
        })}
      </div>

      {/* Management Estimate Disclosure */}
      <p className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[11px] text-slate-500">
        {t.common.managementEstimateNote}
      </p>

      {accessError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {accessError}
        </div>
      ) : (
        <div className="print-surface space-y-6">
          <Card>
            <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle>{isSo ? report.titleSo : report.titleEn}</CardTitle>
                <CardDescription>
                  {ctx?.tenantName} • {dateRange.fromDate} → {dateRange.toDate}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-3">
                {report.summaryMetrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs"
                  >
                    <span className="text-slate-500">{m.label}: </span>
                    <strong className="text-brand-navy tabular-nums">{m.value}</strong>
                  </div>
                ))}
              </div>
            </CardHeader>
            <CardContent className="no-print">
              <ReportBarChart data={report.chartPoints} emptyLabel={t.common.noData} />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    {report.columns.map((col) => (
                      <TableHead key={col.key}>{col.label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.rows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={Math.max(1, report.columns.length)}
                        className="py-10 text-center text-xs text-slate-400"
                      >
                        {t.common.noData}
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.rows.map((row, idx) => (
                      <TableRow key={idx}>
                        {report.columns.map((col) => (
                          <TableCell key={col.key} className="text-xs tabular-nums">
                            {typeof row[col.key] === 'number'
                              ? Number(row[col.key]).toLocaleString(undefined, {
                                  maximumFractionDigits: 2,
                                })
                              : String(row[col.key] ?? '—')}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
