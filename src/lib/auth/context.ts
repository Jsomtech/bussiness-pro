import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { BRANCH_COOKIE_NAME } from '@/i18n';

export interface BranchSummary {
  id: string;
  name: string;
  code: string;
  city: string | null;
  is_main: boolean;
  is_active: boolean;
}

export interface FeatureLimitsSummary {
  max_branches: number;
  max_users: number;
  max_products: number;
  allow_multi_branch: boolean;
  allow_suppliers_purchases: boolean;
  allow_expenses: boolean;
  allow_advanced_reports: boolean;
  allow_exports: boolean;
  allow_custom_roles: boolean;
  priority_support: boolean;
}

export interface VerifiedWorkspaceContext {
  configured: boolean;
  userId: string;
  userEmail: string;
  fullName: string;
  platformRole: 'user' | 'platform_support' | 'platform_admin' | 'platform_owner';
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  tenantStatus: 'trial' | 'active' | 'past_due' | 'suspended' | 'archived';
  businessCategory: string;
  currency: string;
  language: 'so' | 'en';
  onboardingCompleted: boolean;
  onboardingStep: number;
  roleCode: string;
  canAccessAllBranches: boolean;
  authorizedBranches: BranchSummary[];
  activeBranch: BranchSummary;
  selectedBranchFilterId: string | null; // null = consolidated across authorized branches
  permissions: Set<string>;
  settings: {
    tax_enabled: boolean;
    default_tax_rate: number;
    invoice_prefix: string;
    purchase_prefix: string;
    receipt_header: string | null;
    receipt_footer: string | null;
    expense_approval_threshold: number;
    enabled_payment_methods: string[];
    supported_currencies: string[];
    allow_negative_stock: boolean;
    inventory_valuation_method: 'weighted_average' | 'fifo';
  };
  subscription: {
    status: string;
    planCode: string;
    planNameEn: string;
    planNameSo: string;
    billingInterval: string;
    currentPeriodEnd: string | null;
    limits: FeatureLimitsSummary;
  } | null;
}

const DEFAULT_LIMITS: FeatureLimitsSummary = {
  max_branches: 5,
  max_users: 20,
  max_products: 10000,
  allow_multi_branch: true,
  allow_suppliers_purchases: true,
  allow_expenses: true,
  allow_advanced_reports: true,
  allow_exports: true,
  allow_custom_roles: true,
  priority_support: false,
};

/**
 * Resolves the authenticated user's verified tenant workspace, branch authorization,
 * role permissions, and subscription limits from PostgreSQL.
 *
 * SECURITY RULE: Never accepts `tenant_id` from untrusted client parameters.
 */
export async function getVerifiedWorkspaceContext(): Promise<VerifiedWorkspaceContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, email, preferred_language, platform_role, default_tenant_id, is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (profile && profile.is_active === false) {
    return null;
  }

  // Fetch active tenant memberships for this user
  const { data: memberships } = await supabase
    .from('tenant_memberships')
    .select(
      `
      id,
      tenant_id,
      role_id,
      role_code,
      default_branch_id,
      can_access_all_branches,
      allowed_branch_ids,
      status,
      tenants (
        id,
        name,
        slug,
        business_category,
        default_currency,
        default_language,
        status,
        onboarding_completed,
        onboarding_step
      )
    `
    )
    .eq('user_id', user.id)
    .eq('status', 'active');

  if (!memberships || memberships.length === 0) {
    return null;
  }

  const preferredMembership =
    memberships.find((m) => m.tenant_id === profile?.default_tenant_id) || memberships[0];

  const tenantRaw = Array.isArray(preferredMembership.tenants)
    ? preferredMembership.tenants[0]
    : preferredMembership.tenants;

  if (!tenantRaw) return null;

  const tenantId = tenantRaw.id as string;

  // Fetch branches, tenant settings, role permissions, and subscription in parallel
  const [branchesRes, settingsRes, rolePermsRes, subRes] = await Promise.all([
    supabase
      .from('branches')
      .select('id, name, code, city, is_main, is_active')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .order('is_main', { ascending: false }),
    supabase
      .from('tenant_settings')
      .select('*')
      .eq('tenant_id', tenantId)
      .maybeSingle(),
    supabase
      .from('role_permissions')
      .select('permissions(code)')
      .eq('role_id', preferredMembership.role_id),
    supabase
      .from('subscriptions')
      .select(
        `
        status,
        billing_interval,
        current_period_end,
        custom_max_branches,
        custom_max_users,
        subscription_plans (
          code,
          name_en,
          name_so,
          feature_limits (*)
        )
      `
      )
      .eq('tenant_id', tenantId)
      .maybeSingle(),
  ]);

  const allBranches: BranchSummary[] = (branchesRes.data || []) as BranchSummary[];
  const fullBranchAccess =
    preferredMembership.can_access_all_branches ||
    ['owner', 'manager', 'accountant', 'auditor'].includes(preferredMembership.role_code);

  const authorizedBranches = fullBranchAccess
    ? allBranches
    : allBranches.filter(
        (b) =>
          b.id === preferredMembership.default_branch_id ||
          (preferredMembership.allowed_branch_ids || []).includes(b.id)
      );

  const fallbackBranch: BranchSummary = authorizedBranches[0] ||
    allBranches[0] || {
      id: '',
      name: 'Main Branch',
      code: 'MAIN',
      city: 'Baidoa',
      is_main: true,
      is_active: true,
    };

  const branchCookie = cookies().get(BRANCH_COOKIE_NAME)?.value;
  const cookieBranch =
    branchCookie && branchCookie !== 'all'
      ? authorizedBranches.find((b) => b.id === branchCookie)
      : undefined;

  const activeBranch =
    cookieBranch ||
    authorizedBranches.find((b) => b.id === preferredMembership.default_branch_id) ||
    fallbackBranch;

  const selectedBranchFilterId =
    branchCookie === 'all' && fullBranchAccess ? null : activeBranch.id || null;

  // Build permission set
  const permSet = new Set<string>();
  if (preferredMembership.role_code === 'owner') {
    [
      'sales.create',
      'sales.discount',
      'sales.refund',
      'sales.override_min_price',
      'inventory.view',
      'inventory.manage',
      'inventory.adjust',
      'inventory.transfer',
      'customers.manage',
      'suppliers.manage',
      'purchases.manage',
      'expenses.create',
      'expenses.approve',
      'payments.reconcile',
      'employees.manage',
      'reports.view_operational',
      'reports.view_financial',
      'reports.export',
      'branches.manage',
      'settings.manage',
      'billing.manage',
    ].forEach((p) => permSet.add(p));
  } else {
    for (const row of rolePermsRes.data || []) {
      const permObj = Array.isArray(row.permissions) ? row.permissions[0] : row.permissions;
      if (permObj && typeof permObj === 'object' && 'code' in permObj && permObj.code) {
        permSet.add(String(permObj.code));
      }
    }
  }

  // Subscription summary
  let subscriptionSummary: VerifiedWorkspaceContext['subscription'] = null;
  if (subRes.data) {
    const planRaw = Array.isArray(subRes.data.subscription_plans)
      ? subRes.data.subscription_plans[0]
      : subRes.data.subscription_plans;
    const limitsRaw = planRaw?.feature_limits
      ? Array.isArray(planRaw.feature_limits)
        ? planRaw.feature_limits[0]
        : planRaw.feature_limits
      : null;

    subscriptionSummary = {
      status: subRes.data.status,
      planCode: planRaw?.code || 'growth',
      planNameEn: planRaw?.name_en || 'Growth',
      planNameSo: planRaw?.name_so || 'Koboc',
      billingInterval: subRes.data.billing_interval,
      currentPeriodEnd: subRes.data.current_period_end,
      limits: {
        ...(limitsRaw || DEFAULT_LIMITS),
        max_branches:
          subRes.data.custom_max_branches ?? limitsRaw?.max_branches ?? DEFAULT_LIMITS.max_branches,
        max_users:
          subRes.data.custom_max_users ?? limitsRaw?.max_users ?? DEFAULT_LIMITS.max_users,
      },
    };
  }

  return {
    configured: true,
    userId: user.id,
    userEmail: user.email || profile?.email || '',
    fullName: profile?.full_name || user.user_metadata?.full_name || user.email || 'User',
    platformRole: (profile?.platform_role as VerifiedWorkspaceContext['platformRole']) || 'user',
    tenantId,
    tenantName: tenantRaw.name,
    tenantSlug: tenantRaw.slug,
    tenantStatus: tenantRaw.status,
    businessCategory: tenantRaw.business_category,
    currency: (tenantRaw.default_currency || 'USD').trim(),
    language: tenantRaw.default_language === 'en' ? 'en' : 'so',
    onboardingCompleted: Boolean(tenantRaw.onboarding_completed),
    onboardingStep: Number(tenantRaw.onboarding_step || 1),
    roleCode: preferredMembership.role_code,
    canAccessAllBranches: fullBranchAccess,
    authorizedBranches,
    activeBranch,
    selectedBranchFilterId,
    permissions: permSet,
    settings: {
      tax_enabled: Boolean(settingsRes.data?.tax_enabled),
      default_tax_rate: Number(settingsRes.data?.default_tax_rate ?? 0),
      invoice_prefix: settingsRes.data?.invoice_prefix || 'INV',
      purchase_prefix: settingsRes.data?.purchase_prefix || 'PO',
      receipt_header: settingsRes.data?.receipt_header ?? null,
      receipt_footer:
        settingsRes.data?.receipt_footer ??
        'Mahadsanid! Ganacsi Wanaagsan — Powered by Ganacsi Pro',
      expense_approval_threshold: Number(settingsRes.data?.expense_approval_threshold ?? 500),
      enabled_payment_methods: settingsRes.data?.enabled_payment_methods || [
        'cash',
        'evc_plus',
        'zaad',
        'sahal',
        'bank_transfer',
      ],
      supported_currencies: settingsRes.data?.supported_currencies || ['USD', 'SOS'],
      allow_negative_stock: Boolean(settingsRes.data?.allow_negative_stock),
      inventory_valuation_method:
        settingsRes.data?.inventory_valuation_method === 'fifo'
          ? 'fifo'
          : 'weighted_average',
    },
    subscription: subscriptionSummary,
  };
}

/**
 * Enforces that a user is signed in, belongs to a verified active workspace,
 * and holds the specified permission code before running any mutation.
 */
export async function requireWorkspacePermission(
  permissionCode?: string,
  options?: { allowSuspendedRead?: boolean; targetBranchId?: string }
): Promise<VerifiedWorkspaceContext> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase database connection is not configured yet. Set .env.local variables first.');
  }

  const ctx = await getVerifiedWorkspaceContext();
  if (!ctx) {
    throw new Error('Unauthorized: Active workspace membership required.');
  }

  if (ctx.tenantStatus === 'suspended' && !options?.allowSuspendedRead) {
    throw new Error(
      'Workspace subscription is currently suspended. Renew your plan to create or modify records.'
    );
  }

  if (permissionCode && !ctx.permissions.has(permissionCode)) {
    throw new Error(`Forbidden: Missing required permission "${permissionCode}".`);
  }

  if (options?.targetBranchId) {
    const branchAllowed = ctx.authorizedBranches.some((b) => b.id === options.targetBranchId);
    if (!branchAllowed) {
      throw new Error('Forbidden: You are not authorized to access the specified branch.');
    }
  }

  return ctx;
}

/**
 * Enforces strict J-Som Tech Platform Super Admin access.
 */
export async function requirePlatformAdmin(options?: {
  redirectOnFail?: boolean;
  requireWriteAdmin?: boolean;
}) {
  if (!isSupabaseConfigured()) {
    if (options?.redirectOnFail) return null;
    throw new Error('Supabase connection is not configured.');
  }

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (options?.redirectOnFail) redirect('/login?next=/admin');
    throw new Error('Authentication required.');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, email, platform_role, is_active')
    .eq('id', user.id)
    .maybeSingle();

  const allowedRoles = options?.requireWriteAdmin
    ? ['platform_admin', 'platform_owner']
    : ['platform_support', 'platform_admin', 'platform_owner'];

  if (!profile || !profile.is_active || !allowedRoles.includes(profile.platform_role)) {
    if (options?.redirectOnFail) redirect('/app/dashboard?error=admin_forbidden');
    throw new Error('Forbidden: J-Som Tech Platform Administrator privileges required.');
  }

  return {
    userId: user.id,
    email: profile.email || user.email || '',
    fullName: profile.full_name || 'J-Som Tech Admin',
    platformRole: profile.platform_role as 'platform_support' | 'platform_admin' | 'platform_owner',
  };
}
