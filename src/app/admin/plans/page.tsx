import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AdminPlanConfigCard } from '@/components/modules/AdminConsoleControls';

export default async function AdminPlansPage() {
  const { t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let plans: {
    id: string;
    code: string;
    name_en: string;
    monthly_price: number;
    annual_price: number;
    trial_days: number;
    grace_period_days: number;
    max_branches: number;
    max_users: number;
    max_products: number;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('subscription_plans')
      .select('*, feature_limits(*)')
      .order('sort_order');

    plans = (data || []).map((p) => {
      const fl = Array.isArray(p.feature_limits)
        ? p.feature_limits[0]
        : p.feature_limits;
      return {
        id: p.id,
        code: p.code,
        name_en: p.name_en,
        monthly_price: Number(p.monthly_price),
        annual_price: Number(p.annual_price),
        trial_days: Number(p.trial_days),
        grace_period_days: Number(p.grace_period_days),
        max_branches: Number(fl?.max_branches || 1),
        max_users: Number(fl?.max_users || 2),
        max_products: Number(fl?.max_products || 500),
      };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.plans}</h1>
        <p className="text-xs text-slate-500">
          Configure Starter, Growth, Business, and Enterprise pricing, trial periods, grace periods, and feature limits dynamically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {plans.map((plan) => (
          <AdminPlanConfigCard key={plan.id} plan={plan} />
        ))}
      </div>
    </div>
  );
}
