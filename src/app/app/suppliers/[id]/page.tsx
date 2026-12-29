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

export default async function SupplierStatementPage({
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
  const [supRes, ledgerRes] = await Promise.all([
    supabase
      .from('suppliers')
      .select('*')
      .eq('id', params.id)
      .eq('tenant_id', ctx.tenantId)
      .maybeSingle(),
    supabase
      .from('supplier_ledger_entries')
      .select('*')
      .eq('supplier_id', params.id)
      .eq('tenant_id', ctx.tenantId)
      .order('created_at', { ascending: false }),
  ]);

  if (!supRes.data) notFound();
  const supplier = supRes.data;
  const ledger = ledgerRes.data || [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="no-print flex items-center justify-between">
        <Link
          href="/app/suppliers"
          className="text-xs font-semibold text-brand-blue hover:underline"
        >
          ← {isSo ? 'Ku laabo Alaab-qeybiyeyaasha' : 'Back to Suppliers'}
        </Link>
        <PrintButton
          label={isSo ? 'Daabac Bayaanka Alaab-qeybiyaha' : 'Print Supplier Statement'}
        />
      </div>

      <Card className="print-surface">
        <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row">
          <div>
            <p className="text-xs font-bold uppercase text-brand-blue">
              {ctx.tenantName} — {isSo ? 'Bayaanka Alaab-qeybiyaha' : 'Supplier Payable Statement'}
            </p>
            <CardTitle className="mt-1 text-xl">{supplier.name}</CardTitle>
            <p className="text-xs text-slate-500">
              {supplier.contact_person} • {supplier.phone}
            </p>
          </div>
          <div className="rounded-xl bg-brand-navy px-5 py-3 text-white">
            <p className="text-[11px] text-slate-300">
              {isSo ? 'Haraaga Lagu Leeyahay' : 'Payable Balance'}
            </p>
            <p className="text-xl font-extrabold text-brand-green tabular-nums">
              {formatCurrency(supplier.outstanding_balance, ctx.currency, locale)}
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isSo ? 'Taariikhda' : 'Date'}</TableHead>
                <TableHead>{isSo ? 'Nooca' : 'Entry Type'}</TableHead>
                <TableHead>{isSo ? 'Qaansheeg (Debit)' : 'Invoiced (+)'}</TableHead>
                <TableHead>{isSo ? 'La Bixiyay (Credit)' : 'Paid (-)'}</TableHead>
                <TableHead>{isSo ? 'Haraaga' : 'Balance After'}</TableHead>
                <TableHead>{isSo ? 'Faahfaahin' : 'Notes'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ledger.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-6 text-center text-xs text-slate-400">
                    {isSo ? 'Wax dhaqdhaqaaq ah weli lama diiwaangelin.' : 'No payable entries recorded.'}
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
        </CardContent>
      </Card>
    </div>
  );
}
