import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PrintButton } from '@/components/modules/PrintButton';

export default async function CustomerStatementPage({
  params,
}: {
  params: { id: string };
}) {
  const { locale } = getServerI18n();
  const isSo = locale === 'so';
  if (!isSupabaseConfigured()) notFound();

  const ctx = await getVerifiedWorkspaceContext();
  if (!ctx) notFound();

  const supabase = createSupabaseServerClient();
  const [custRes, ledgerRes, salesRes] = await Promise.all([
    supabase
      .from('customers')
      .select('*')
      .eq('id', params.id)
      .eq('tenant_id', ctx.tenantId)
      .maybeSingle(),
    supabase
      .from('customer_ledger_entries')
      .select('*')
      .eq('customer_id', params.id)
      .eq('tenant_id', ctx.tenantId)
      .order('created_at', { ascending: false }),
    supabase
      .from('sales')
      .select('id, invoice_number, total_amount, amount_paid, balance_due, status, sold_at')
      .eq('customer_id', params.id)
      .eq('tenant_id', ctx.tenantId)
      .order('sold_at', { ascending: false })
      .limit(50),
  ]);

  if (!custRes.data) notFound();
  const customer = custRes.data;
  const ledger = ledgerRes.data || [];
  const sales = salesRes.data || [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="no-print flex items-center justify-between">
        <Link
          href="/app/customers"
          className="text-xs font-semibold text-brand-blue hover:underline"
        >
          ← {isSo ? 'Ku laabo Macaamiisha' : 'Back to Customers'}
        </Link>
        <PrintButton
          label={isSo ? 'Daabac Bayaanka Macmiilka' : 'Print Customer Statement'}
        />
      </div>

      <Card className="print-surface">
        <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row">
          <div>
            <p className="text-xs font-bold uppercase text-brand-blue">
              {ctx.tenantName} — {isSo ? 'Bayaanka Xisaabta Macmiilka' : 'Customer Account Statement'}
            </p>
            <CardTitle className="mt-1 text-xl">{customer.full_name}</CardTitle>
            <p className="text-xs text-slate-500">
              {customer.phone} {customer.address ? `• ${customer.address}` : ''}
            </p>
          </div>
          <div className="rounded-xl bg-brand-navy px-5 py-3 text-white">
            <p className="text-[11px] text-slate-300">
              {isSo ? 'Haraaga Deynta Hadda' : 'Current Balance Due'}
            </p>
            <p className="text-xl font-extrabold text-brand-green tabular-nums">
              {formatCurrency(customer.outstanding_balance, ctx.currency, locale)}
            </p>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <div>
            <h4 className="mb-2 text-sm font-bold text-brand-navy">
              {isSo ? 'Diiwaanka Dhaqdhaqaaqa Deynta (Receivable Ledger)' : 'Receivable Ledger Entries'}
            </h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{isSo ? 'Taariikhda' : 'Date'}</TableHead>
                  <TableHead>{isSo ? 'Nooca' : 'Entry Type'}</TableHead>
                  <TableHead>{isSo ? 'Deyn Cusub (Debit)' : 'Debit (+)'}</TableHead>
                  <TableHead>{isSo ? 'La Bixiyay (Credit)' : 'Credit (-)'}</TableHead>
                  <TableHead>{isSo ? 'Haraaga Kadib' : 'Balance After'}</TableHead>
                  <TableHead>{isSo ? 'Faahfaahin' : 'Notes'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ledger.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-6 text-center text-xs text-slate-400">
                      {isSo ? 'Wax diiwaan deyn ah ma jiro.' : 'No credit ledger entries recorded.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  ledger.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs">
                        {formatDate(l.created_at, locale, true)}
                      </TableCell>
                      <TableCell className="text-xs font-medium">{l.entry_type}</TableCell>
                      <TableCell className="tabular-nums text-xs text-amber-700">
                        {Number(l.debit_amount) > 0
                          ? formatCurrency(l.debit_amount, ctx.currency, locale)
                          : '—'}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs text-emerald-700">
                        {Number(l.credit_amount) > 0
                          ? formatCurrency(l.credit_amount, ctx.currency, locale)
                          : '—'}
                      </TableCell>
                      <TableCell className="font-bold tabular-nums text-xs">
                        {formatCurrency(l.balance_after, ctx.currency, locale)}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">{l.notes || '—'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div>
            <h4 className="mb-2 text-sm font-bold text-brand-navy">
              {isSo ? 'Taariikhda Iibka Macmiilka' : 'Purchase History'}
            </h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>{isSo ? 'Taariikhda' : 'Date'}</TableHead>
                  <TableHead>{isSo ? 'Wadarta' : 'Total'}</TableHead>
                  <TableHead>{isSo ? 'La Bixiyay' : 'Paid'}</TableHead>
                  <TableHead>{isSo ? 'Haraaga' : 'Balance'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-semibold">
                      <Link
                        href={`/app/sales/${s.id}`}
                        className="text-brand-blue hover:underline"
                      >
                        {s.invoice_number}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">{formatDate(s.sold_at, locale)}</TableCell>
                    <TableCell className="tabular-nums">
                      {formatCurrency(s.total_amount, ctx.currency, locale)}
                    </TableCell>
                    <TableCell className="tabular-nums text-emerald-700">
                      {formatCurrency(s.amount_paid, ctx.currency, locale)}
                    </TableCell>
                    <TableCell className="tabular-nums text-amber-700">
                      {formatCurrency(s.balance_due, ctx.currency, locale)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
