import {
  Building,
  CheckCircle2,
  Ban,
  Users,
  Crown,
  Clock,
  DollarSign,
  TrendingUp,
  UserPlus,
  Percent,
} from 'lucide-react';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { formatCurrency, formatNumber } from '@/lib/utils/format';
import { roundMoney } from '@/lib/finance/calculations';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default async function SuperAdminOverviewPage() {
  const { locale } = getServerI18n();
  const isSo = locale === 'so';
  const configured = isSupabaseConfigured();

  let totalBusinesses = 0;
  let activeBusinesses = 0;
  let suspendedBusinesses = 0;
  let totalUsers = 0;
  let activeSubscriptions = 0;
  let expiredSubscriptions = 0;
  let mrr = 0;
  let arr = 0;
  let newRegistrations30d = 0;
  let conversionRate = 0;
  let recentTenants: {
    id: string;
    name: string;
    city: string;
    status: string;
    created_at: string;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();

    const [tenantsRes, usersRes, subsRes] = await Promise.all([
      supabase
        .from('tenants')
        .select('id, name, city, status, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase
        .from('subscriptions')
        .select('status, billing_interval, unit_price'),
    ]);

    const tenants = tenantsRes.data || [];
    recentTenants = tenants.slice(0, 8);
    totalBusinesses = tenants.length;
    activeBusinesses = tenants.filter(
      (t) => t.status === 'active' || t.status === 'trial'
    ).length;
    suspendedBusinesses = tenants.filter((t) => t.status === 'suspended').length;
    newRegistrations30d = tenants.filter((t) => t.created_at >= thirtyDaysAgo).length;

    totalUsers = usersRes.count || 0;

    const subs = subsRes.data || [];
    const paidSubs = subs.filter((s) => s.status === 'active');
    activeSubscriptions = subs.filter(
      (s) => s.status === 'active' || s.status === 'trialing'
    ).length;
    expiredSubscriptions = subs.filter((s) =>
      ['expired', 'suspended', 'cancelled'].includes(s.status)
    ).length;

    for (const s of paidSubs) {
      const price = Number(s.unit_price || 0);
      if (s.billing_interval === 'annual') {
        mrr = roundMoney(mrr + price / 12);
      } else {
        mrr = roundMoney(mrr + price);
      }
    }
    arr = roundMoney(mrr * 12);

    if (totalBusinesses > 0) {
      conversionRate = roundMoney((paidSubs.length / totalBusinesses) * 100);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {isSo
            ? 'Guudmarka Maamulka Sare ee J-Som Tech'
            : 'J-Som Tech Platform Executive Overview'}
        </h1>
        <p className="text-xs text-slate-500">
          {isSo
            ? 'Xogta guud ee ganacsiyada ka diiwaangashan Ganacsi Pro, rukumada, iyo dakhliga SaaS.'
            : 'Live aggregate SaaS KPIs across all registered Ganacsi Pro business workspaces.'}
        </p>
      </div>

      {/* All 10 Required Super Admin KPIs (Section 20) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total Registered Businesses"
          value={formatNumber(totalBusinesses, locale, 0)}
          icon={Building}
          tone="blue"
        />
        <StatCard
          label="Active Businesses"
          value={formatNumber(activeBusinesses, locale, 0)}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Suspended Businesses"
          value={formatNumber(suspendedBusinesses, locale, 0)}
          icon={Ban}
          tone={suspendedBusinesses > 0 ? 'danger' : 'default'}
        />
        <StatCard
          label="Total Users"
          value={formatNumber(totalUsers, locale, 0)}
          icon={Users}
        />
        <StatCard
          label="Active Subscriptions"
          value={formatNumber(activeSubscriptions, locale, 0)}
          icon={Crown}
          tone="blue"
        />
        <StatCard
          label="Expired / Suspended Subs"
          value={formatNumber(expiredSubscriptions, locale, 0)}
          icon={Clock}
          tone={expiredSubscriptions > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label="Monthly Recurring Revenue"
          value={formatCurrency(mrr, 'USD', locale)}
          icon={DollarSign}
          tone="green"
        />
        <StatCard
          label="Annual Recurring Revenue"
          value={formatCurrency(arr, 'USD', locale)}
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label="New Registrations (30d)"
          value={formatNumber(newRegistrations30d, locale, 0)}
          icon={UserPlus}
          tone="blue"
        />
        <StatCard
          label="Subscription Conversion"
          value={`${conversionRate}%`}
          icon={Percent}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recently Onboarded Businesses</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          {recentTenants.length === 0 ? (
            <p className="py-6 text-center text-slate-400">
              No businesses registered yet.
            </p>
          ) : (
            recentTenants.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 p-3"
              >
                <div>
                  <p className="font-bold text-brand-navy">{t.name}</p>
                  <p className="text-slate-500">{t.city}</p>
                </div>
                <Badge
                  variant={
                    t.status === 'active'
                      ? 'success'
                      : t.status === 'suspended'
                        ? 'danger'
                        : 'info'
                  }
                >
                  {t.status}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
