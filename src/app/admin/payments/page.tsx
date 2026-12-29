import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AdminConfirmBillingButton } from '@/components/modules/AdminConsoleControls';

export default async function AdminSubscriptionPaymentsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let events: {
    id: string;
    invoice_number: string;
    tenant_name: string;
    billing_interval: string;
    amount: number;
    currency_code: string;
    payment_method: string | null;
    payment_reference: string | null;
    payment_status: string;
    created_at: string;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('billing_events')
      .select('*, tenants(name)')
      .order('created_at', { ascending: false })
      .limit(200);

    events = (data || []).map((ev) => {
      const ten = Array.isArray(ev.tenants) ? ev.tenants[0] : ev.tenants;
      return {
        id: ev.id,
        invoice_number: ev.invoice_number,
        tenant_name: ten?.name || '—',
        billing_interval: ev.billing_interval,
        amount: Number(ev.amount),
        currency_code: ev.currency_code,
        payment_method: ev.payment_method,
        payment_reference: ev.payment_reference,
        payment_status: ev.payment_status,
        created_at: ev.created_at,
      };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.payments}</h1>
        <p className="text-xs text-slate-500">
          Review and confirm SaaS subscription payments (distinct from tenant POS retail transactions).
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Business</TableHead>
                <TableHead>Cycle</TableHead>
                <TableHead>Method / Ref</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    No subscription billing events yet.
                  </TableCell>
                </TableRow>
              ) : (
                events.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {ev.invoice_number}
                    </TableCell>
                    <TableCell className="font-medium">{ev.tenant_name}</TableCell>
                    <TableCell className="text-xs capitalize">{ev.billing_interval}</TableCell>
                    <TableCell className="text-xs">
                      <div>{ev.payment_method || '—'}</div>
                      <div className="font-mono text-slate-400">
                        {ev.payment_reference || ''}
                      </div>
                    </TableCell>
                    <TableCell className="font-bold tabular-nums text-xs">
                      {formatCurrency(ev.amount, ev.currency_code, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          ev.payment_status === 'paid' || ev.payment_status === 'waived'
                            ? 'success'
                            : 'warning'
                        }
                      >
                        {ev.payment_status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatDate(ev.created_at, locale)}
                    </TableCell>
                    <TableCell className="text-right">
                      {ev.payment_status === 'pending' && (
                        <AdminConfirmBillingButton billingEventId={ev.id} />
                      )}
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
