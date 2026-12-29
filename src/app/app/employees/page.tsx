import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { EmployeesManager, type EmployeeRow } from '@/components/modules/EmployeesManager';

export default async function EmployeesPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let employees: EmployeeRow[] = [];
  let recentActivity: { id: string; action: string; entity_type: string; created_at: string }[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [empRes, shiftRes, auditRes] = await Promise.all([
      supabase
        .from('employee_profiles')
        .select('*, branches(name)')
        .eq('tenant_id', ctx.tenantId)
        .order('created_at', { ascending: false }),
      supabase
        .from('employee_shifts')
        .select('id, employee_id')
        .eq('tenant_id', ctx.tenantId)
        .is('clock_out_at', null),
      supabase
        .from('audit_logs')
        .select('id, action, entity_type, created_at')
        .eq('tenant_id', ctx.tenantId)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    const openShiftByEmp = new Map<string, string>();
    for (const sh of shiftRes.data || []) {
      openShiftByEmp.set(sh.employee_id, sh.id);
    }

    employees = (empRes.data || []).map((e) => {
      const br = Array.isArray(e.branches) ? e.branches[0] : e.branches;
      return {
        id: e.id,
        employee_code: e.employee_code,
        full_name: e.full_name,
        phone: e.phone,
        email: e.email,
        job_title: e.job_title,
        role_code: e.role_code,
        branch_id: e.branch_id,
        branch_name: br?.name || null,
        shifts_enabled: Boolean(e.shifts_enabled),
        is_active: Boolean(e.is_active),
        open_shift_id: openShiftByEmp.get(e.id) || null,
      };
    });

    recentActivity = auditRes.data || [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.employees}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Maamul xogta shaqaalaha, doorarka RBAC, laamaha loo xilsaaray, saacadaha shaqada (shifts), iyo dhaqdhaqaaqa. (Mushaharka waxaa lagu diiwaangeliyaa Kharashaadka si aan loo samayn qiyaas canshuur oo aan la xaqiijin).'
            : 'Manage staff profiles, role permissions, branch assignments, active status, shifts, and activity logs.'}
        </p>
      </div>

      <EmployeesManager
        locale={locale}
        activeBranchId={ctx?.activeBranch.id || ''}
        branches={ctx?.authorizedBranches || []}
        employees={employees}
        recentActivity={recentActivity}
      />
    </div>
  );
}
