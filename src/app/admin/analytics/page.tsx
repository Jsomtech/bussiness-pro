import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ReportBarChart } from '@/components/charts/ReportBarChart';

export default async function AdminAnalyticsPage() {
  const { t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let byCategory: { label: string; value: number }[] = [];
  let byPlan: { label: string; value: number }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const [tenRes, subRes] = await Promise.all([
      supabase.from('tenants').select('business_category'),
      supabase.from('subscriptions').select('subscription_plans(name_en)'),
    ]);

    const catMap = new Map<string, number>();
    for (const row of tenRes.data || []) {
      catMap.set(
        row.business_category,
        (catMap.get(row.business_category) || 0) + 1
      );
    }
    byCategory = Array.from(catMap.entries()).map(([label, value]) => ({
      label,
      value,
    }));

    const planMap = new Map<string, number>();
    for (const row of subRes.data || []) {
      const p = Array.isArray(row.subscription_plans)
        ? row.subscription_plans[0]
        : row.subscription_plans;
      const name = p?.name_en || 'Trial';
      planMap.set(name, (planMap.get(name) || 0) + 1);
    }
    byPlan = Array.from(planMap.entries()).map(([label, value]) => ({
      label,
      value,
    }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.analytics}</h1>
        <p className="text-xs text-slate-500">
          Aggregate SaaS adoption metrics across business sectors and subscription tiers (privacy-safe: no private tenant sales figures exposed).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Workspaces by Business Category</CardTitle>
            <CardDescription>Distribution of onboarded Somali & African businesses</CardDescription>
          </CardHeader>
          <CardContent>
            <ReportBarChart data={byCategory} emptyLabel="No tenant registrations yet." />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscriptions by Plan Tier</CardTitle>
            <CardDescription>Starter vs Growth vs Business vs Enterprise</CardDescription>
          </CardHeader>
          <CardContent>
            <ReportBarChart data={byPlan} emptyLabel="No active subscriptions yet." />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
