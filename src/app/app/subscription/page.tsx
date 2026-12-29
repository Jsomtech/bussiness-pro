import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { SubscriptionPortal } from '@/components/modules/SubscriptionPortal';

export default async function SubscriptionPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let branchesUsed = 1;
  let usersUsed = 1;
  let productsUsed = 0;
  let plans: {
    code: string;
    name_en: string;
    name_so: string;
    monthly_price: number;
    annual_price: number;
    currency_code: string;
    features_en: string[];
    features_so: string[];
  }[] = [];
  let billingEvents: {
    id: string;
    invoice_number: string;
    event_type: string;
    billing_interval: string;
    amount: number;
    currency_code: string;
    payment_status: string;
    created_at: string;
  }[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [bCount, uCount, pCount, plansRes, billRes] = await Promise.all([
      supabase
        .from('branches')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true),
      supabase
        .from('employee_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true),
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', ctx.tenantId)
        .neq('status', 'archived'),
      supabase
        .from('subscription_plans')
        .select('*')
        .eq('is_active', true)
        .order('sort_order'),
      supabase
        .from('billing_events')
        .select('*')
        .eq('tenant_id', ctx.tenantId)
        .order('created_at', { ascending: false }),
    ]);

    branchesUsed = bCount.count || 1;
    usersUsed = (uCount.count || 0) + 1;
    productsUsed = pCount.count || 0;
    plans = (plansRes.data || []).map((p) => ({
      ...p,
      monthly_price: Number(p.monthly_price),
      annual_price: Number(p.annual_price),
    }));
    billingEvents = (billRes.data || []).map((ev) => ({
      ...ev,
      amount: Number(ev.amount),
    }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.subscription}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Maamul xirmadaada Ganacsi Pro, kordhi laamaha iyo shaqaalaha, oo eeg qaansheegyada rukunka.'
            : 'Manage your J-Som Tech subscription plan, review usage limits, and download billing invoices.'}
        </p>
      </div>

      <SubscriptionPortal
        locale={locale}
        currentPlanCode={ctx?.subscription?.planCode || 'growth'}
        subscriptionStatus={ctx?.subscription?.status || 'trialing'}
        periodEnd={ctx?.subscription?.currentPeriodEnd || null}
        usage={{
          branchesUsed,
          maxBranches: ctx?.subscription?.limits.max_branches || 1,
          usersUsed,
          maxUsers: ctx?.subscription?.limits.max_users || 6,
          productsUsed,
          maxProducts: ctx?.subscription?.limits.max_products || 3000,
        }}
        plans={plans}
        billingEvents={billingEvents}
      />
    </div>
  );
}
