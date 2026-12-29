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

export default async function AdminSubscriptionsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let subs: {
    id: string;
    tenant_name: string;
    plan_name: string;
    billing_interval: string;
    status: string;
    unit_price: number;
    currency_code: string;
    current_period_end: string;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('subscriptions')
      .select('*, tenants(name), subscription_plans(name_en)')
      .order('current_period_end', { ascending: true });

    subs = (data || []).map((s) => {
      const ten = Array.isArray(s.tenants) ? s.tenants[0] : s.tenants;
      const pl = Array.isArray(s.subscription_plans)
        ? s.subscription_plans[0]
        : s.subscription_plans;
      return {
        id: s.id,
        tenant_name: ten?.name || '—',
        plan_name: pl?.name_en || '—',
        billing_interval: s.billing_interval,
        status: s.status,
        unit_price: Number(s.unit_price || 0),
        currency_code: s.currency_code || 'USD',
        current_period_end: s.current_period_end,
      };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.subscriptions}</h1>
        <p className="text-xs text-slate-500">
          Monitor active trials, monthly & annual subscriptions, renewal dates, and grace periods.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Cycle</TableHead>
                <TableHead>Rate</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Period End</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No subscriptions found.
                  </TableCell>
                </TableRow>
              ) : (
                subs.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-semibold text-brand-navy">
                      {s.tenant_name}
                    </TableCell>
                    <TableCell className="text-xs font-medium">{s.plan_name}</TableCell>
                    <TableCell className="text-xs capitalize">{s.billing_interval}</TableCell>
                    <TableCell className="tabular-nums text-xs font-bold">
                      {formatCurrency(s.unit_price, s.currency_code, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          s.status === 'active'
                            ? 'success'
                            : s.status === 'trialing'
                              ? 'info'
                              : 'warning'
                        }
                      >
                        {s.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatDate(s.current_period_end, locale)}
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
