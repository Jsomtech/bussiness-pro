import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { SuppliersManager, type SupplierRow } from '@/components/modules/SuppliersManager';

export default async function SuppliersPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let suppliers: SupplierRow[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('suppliers')
      .select('*')
      .eq('tenant_id', ctx.tenantId)
      .eq('is_active', true)
      .order('name');

    suppliers = (data || []).map((s) => ({
      ...s,
      total_purchased: Number(s.total_purchased || 0),
      total_paid: Number(s.total_paid || 0),
      outstanding_balance: Number(s.outstanding_balance || 0),
    }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.suppliers}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Maamul alaab-qeybiyeyaasha, qaansheegyada iibsiga, iyo lacagaha lagu leeyahay ganacsiga.'
            : 'Manage supplier directory, purchase history, payable balances, and statements.'}
        </p>
      </div>

      <SuppliersManager
        locale={locale}
        currency={ctx?.currency || 'USD'}
        activeBranchId={ctx?.activeBranch.id || ''}
        suppliers={suppliers}
      />
    </div>
  );
}
