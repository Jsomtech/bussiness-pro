import Link from 'next/link';
import { Plus, Printer } from 'lucide-react';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { resolveDateRange } from '@/lib/utils/dates';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { cn } from '@/lib/utils/cn';

export default async function SalesListPage({
  searchParams,
}: {
  searchParams?: { range?: string; from?: string; to?: string; status?: string };
}) {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';
  const dateRange = resolveDateRange(
    searchParams?.range,
    searchParams?.from,
    searchParams?.to
  );

  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;
  const currency = ctx?.currency || 'USD';

  let sales: {
    id: string;
    invoice_number: string;
    customer_name: string | null;
    branch_name: string | null;
    total_amount: number;
    amount_paid: number;
    balance_due: number;
    status: string;
    sold_at: string;
  }[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    let q = supabase
      .from('sales')
      .select(
        `
        id, invoice_number, total_amount, amount_paid, balance_due, status, sold_at,
        customers(full_name),
        branches(name)
      `
      )
      .eq('tenant_id', ctx.tenantId)
      .gte('sold_at', dateRange.from)
      .lte('sold_at', dateRange.to)
      .order('sold_at', { ascending: false })
      .limit(200);

    if (ctx.selectedBranchFilterId) {
      q = q.eq('branch_id', ctx.selectedBranchFilterId);
    }
    if (searchParams?.status && searchParams.status !== 'all') {
      q = q.eq('status', searchParams.status);
    }

    const { data } = await q;
    sales = (data || []).map((s) => {
      const cust = Array.isArray(s.customers) ? s.customers[0] : s.customers;
      const br = Array.isArray(s.branches) ? s.branches[0] : s.branches;
      return {
        id: s.id,
        invoice_number: s.invoice_number,
        customer_name: cust?.full_name || null,
        branch_name: br?.name || null,
        total_amount: Number(s.total_amount),
        amount_paid: Number(s.amount_paid),
        balance_due: Number(s.balance_due),
        status: s.status,
        sold_at: s.sold_at,
      };
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
            {t.workspaceNav.sales}
          </h1>
          <p className="text-xs text-slate-500">
            {isSo
              ? 'Dhammaan iibka, qaansheegyada, rasiidyada, iyo alaab-celinta.'
              : 'All POS invoices, credit balances, printable receipts, and customer returns.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangeFilter
            t={t}
            currentPreset={dateRange.preset}
            fromDate={dateRange.fromDate}
            toDate={dateRange.toDate}
          />
          <Link
            href="/app/pos"
            className={cn(buttonVariants({ variant: 'primary', size: 'sm' }))}
          >
            <Plus className="h-4 w-4" />
            {isSo ? 'Iib Cusub (POS)' : 'Open POS'}
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>{t.common.date}</TableHead>
                <TableHead>{isSo ? 'Macmiilka' : 'Customer'}</TableHead>
                <TableHead>{isSo ? 'Laanta' : 'Branch'}</TableHead>
                <TableHead>{isSo ? 'Wadarta' : 'Total'}</TableHead>
                <TableHead>{isSo ? 'La Bixiyay' : 'Paid'}</TableHead>
                <TableHead>{isSo ? 'Haraaga' : 'Balance'}</TableHead>
                <TableHead>{t.common.status}</TableHead>
                <TableHead className="text-right">{isSo ? 'Rasiidka' : 'Receipt'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sales.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-xs text-slate-400">
                    {t.common.noData}
                  </TableCell>
                </TableRow>
              ) : (
                sales.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-bold">
                      <Link
                        href={`/app/sales/${s.id}`}
                        className="text-brand-blue hover:underline"
                      >
                        {s.invoice_number}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(s.sold_at, locale, true)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {s.customer_name || t.pos.walkInCustomer}
                    </TableCell>
                    <TableCell className="text-xs">{s.branch_name || '—'}</TableCell>
                    <TableCell className="font-semibold tabular-nums">
                      {formatCurrency(s.total_amount, currency, locale)}
                    </TableCell>
                    <TableCell className="tabular-nums text-emerald-700">
                      {formatCurrency(s.amount_paid, currency, locale)}
                    </TableCell>
                    <TableCell className="tabular-nums font-medium text-amber-700">
                      {formatCurrency(s.balance_due, currency, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          s.status === 'completed'
                            ? 'success'
                            : s.status === 'credit'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {s.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/app/sales/${s.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {isSo ? 'Rasiid' : 'View'}
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
