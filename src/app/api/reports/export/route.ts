import { NextResponse, type NextRequest } from 'next/server';
import { requireWorkspacePermission } from '@/lib/auth/context';
import { resolveDateRange } from '@/lib/utils/dates';
import { serializeToCsv } from '@/lib/utils/csv';
import {
  generateWorkspaceReport,
  REPORT_CATALOG,
  type ReportCode,
} from '@/lib/reports/engine';

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireWorkspacePermission('reports.export');
    if (ctx.subscription && !ctx.subscription.limits.allow_exports) {
      return NextResponse.json(
        { error: 'CSV export requires the Business or Enterprise subscription plan.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const codeInput = (searchParams.get('type') || 'daily_sales') as ReportCode;
    const validCode = REPORT_CATALOG.some((r) => r.code === codeInput)
      ? codeInput
      : 'daily_sales';

    const dateRange = resolveDateRange(
      searchParams.get('range'),
      searchParams.get('from'),
      searchParams.get('to')
    );

    const report = await generateWorkspaceReport({
      ctx,
      reportCode: validCode,
      dateRange,
    });

    const csv = serializeToCsv(report.columns, report.rows);
    const filename = `ganacsi-pro-${ctx.tenantSlug}-${validCode}-${dateRange.fromDate}-to-${dateRange.toDate}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Export failed' },
      { status: 403 }
    );
  }
}
