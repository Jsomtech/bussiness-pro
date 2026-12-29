import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { CustomersManager, type CustomerRow } from '@/components/modules/CustomersManager';

export default async function CustomersPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let customers: CustomerRow[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('customers')
      .select('*')
      .eq('tenant_id', ctx.tenantId)
      .eq('is_active', true)
      .order('outstanding_balance', { ascending: false });

    customers = (data || []).map((c) => ({
      ...c,
      credit_limit: Number(c.credit_limit || 0),
      total_purchases: Number(c.total_purchases || 0),
      total_paid: Number(c.total_paid || 0),
      outstanding_balance: Number(c.outstanding_balance || 0),
    }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.customers}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Maamul xogta macaamiisha, iibka deynta ah, ururinta lacagaha, iyo bayaanka xisaabta.'
            : 'Manage customer profiles, credit sales, receivable collections, and account statements.'}
        </p>
      </div>

      <CustomersManager
        locale={locale}
        currency={ctx?.currency || 'USD'}
        activeBranchId={ctx?.activeBranch.id || ''}
        customers={customers}
      />
    </div>
  );
}
