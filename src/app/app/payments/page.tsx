import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { PaymentsManager, type PaymentRecordRow } from '@/components/modules/PaymentsManager';

export default async function PaymentsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let payments: PaymentRecordRow[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    let q = supabase
      .from('payments')
      .select(
        'id, direction, payment_method, transaction_reference, payer_phone, status, amount, notes, paid_at'
      )
      .eq('tenant_id', ctx.tenantId)
      .order('paid_at', { ascending: false })
      .limit(200);

    if (ctx.selectedBranchFilterId) {
      q = q.eq('branch_id', ctx.selectedBranchFilterId);
    }

    const { data } = await q;
    payments = (data || []).map((p) => ({
      ...p,
      amount: Number(p.amount),
    }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.payments}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Xarunta dhexe ee lacagaha soo galay, kuwa baxay, tixraaca EVC Plus/Zaad/Sahal, iyo is-waafajinta.'
            : 'Centralized ledger for Cash, EVC Plus, Zaad, Sahal, Bank transfers, refunds, and statement reconciliation.'}
        </p>
      </div>

      <PaymentsManager
        locale={locale}
        t={t}
        currency={ctx?.currency || 'USD'}
        activeBranchId={ctx?.activeBranch.id || ''}
        canReconcile={ctx?.permissions.has('payments.reconcile') || false}
        payments={payments}
      />
    </div>
  );
}
