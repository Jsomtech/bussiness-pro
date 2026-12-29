import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { ExpensesManager, type ExpenseRow } from '@/components/modules/ExpensesManager';

export default async function ExpensesPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let categories: { id: string; name_en: string; name_so: string }[] = [];
  let expenses: ExpenseRow[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    let expQuery = supabase
      .from('expenses')
      .select(
        `
        id, expense_number, title, description, payee_name,
        category_id, expense_categories(name_en, name_so),
        branch_id, branches(name),
        payment_method, amount, expense_date, status
      `
      )
      .eq('tenant_id', ctx.tenantId)
      .order('expense_date', { ascending: false })
      .limit(150);

    if (ctx.selectedBranchFilterId) {
      expQuery = expQuery.eq('branch_id', ctx.selectedBranchFilterId);
    }

    const [catRes, expRes] = await Promise.all([
      supabase
        .from('expense_categories')
        .select('id, name_en, name_so')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('name_en'),
      expQuery,
    ]);

    categories = catRes.data || [];
    expenses = (expRes.data || []).map((e) => {
      const cat = Array.isArray(e.expense_categories)
        ? e.expense_categories[0]
        : e.expense_categories;
      const br = Array.isArray(e.branches) ? e.branches[0] : e.branches;
      return {
        id: e.id,
        expense_number: e.expense_number,
        title: e.title,
        description: e.description,
        payee_name: e.payee_name,
        category_id: e.category_id,
        category_name: locale === 'so' ? cat?.name_so || '—' : cat?.name_en || '—',
        branch_id: e.branch_id,
        branch_name: br?.name || '—',
        payment_method: e.payment_method,
        amount: Number(e.amount),
        expense_date: e.expense_date,
        status: e.status,
      };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.expenses}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Diiwaangeli kirada, korontada, gaadiidka, mushaharka, lifaaqa rasiidka, iyo ansixinta.'
            : 'Record operating expenses, upload private receipt attachments, and manage approvals.'}
        </p>
      </div>

      <ExpensesManager
        locale={locale}
        currency={ctx?.currency || 'USD'}
        canApprove={ctx?.permissions.has('expenses.approve') || false}
        activeBranchId={ctx?.activeBranch.id || ''}
        branches={ctx?.authorizedBranches || []}
        categories={categories}
        expenses={expenses}
      />
    </div>
  );
}
