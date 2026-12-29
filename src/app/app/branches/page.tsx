import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { BranchesManager, type BranchDetailRow } from '@/components/modules/BranchesManager';

export default async function BranchesPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let branches: BranchDetailRow[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [bRes, sRes, eRes] = await Promise.all([
      supabase
        .from('branches')
        .select('*')
        .eq('tenant_id', ctx.tenantId)
        .order('is_main', { ascending: false }),
      supabase
        .from('sales')
        .select('branch_id, total_amount, refunded_amount')
        .eq('tenant_id', ctx.tenantId)
        .neq('status', 'voided'),
      supabase
        .from('expenses')
        .select('branch_id, amount')
        .eq('tenant_id', ctx.tenantId)
        .in('status', ['approved', 'paid']),
    ]);

    const authorizedIds = new Set(ctx.authorizedBranches.map((b) => b.id));

    branches = (bRes.data || [])
      .filter((b) => authorizedIds.has(b.id))
      .map((b) => {
        const salesTotal = (sRes.data || [])
          .filter((s) => s.branch_id === b.id)
          .reduce(
            (acc, s) => acc + Number(s.total_amount) - Number(s.refunded_amount || 0),
            0
          );
        const expensesTotal = (eRes.data || [])
          .filter((e) => e.branch_id === b.id)
          .reduce((acc, e) => acc + Number(e.amount), 0);

        return {
          id: b.id,
          name: b.name,
          code: b.code,
          city: b.city,
          address: b.address,
          phone: b.phone,
          is_main: Boolean(b.is_main),
          is_active: Boolean(b.is_active),
          sales_total: salesTotal,
          expenses_total: expensesTotal,
        };
      });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.branches}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Maamul laamaha ganacsiga, kaydka laan kasta, iibka, iyo wareejinta alaabta.'
            : 'Manage business locations, branch-scoped inventory & sales, and stock transfers.'}
        </p>
      </div>

      <BranchesManager
        locale={locale}
        currency={ctx?.currency || 'USD'}
        canManage={ctx?.permissions.has('branches.manage') || false}
        maxBranches={ctx?.subscription?.limits.max_branches || 1}
        branches={branches}
      />
    </div>
  );
}
