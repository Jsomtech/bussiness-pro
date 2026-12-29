'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { requireWorkspacePermission } from '@/lib/auth/context';
import { OnboardingWorkspaceSchema, ProductSchema } from '@/lib/validations/schemas';
import { slugifyBusinessName } from '@/lib/utils/format';
import { BRANCH_COOKIE_NAME, LOCALE_COOKIE_NAME } from '@/i18n';

export async function createOnboardingWorkspaceAction(payload: {
  businessName: string;
  businessCategory: string;
  phone: string;
  email?: string;
  countryCode: string;
  city: string;
  address?: string;
  currency: string;
  language: 'so' | 'en';
  firstBranchName: string;
  enabledPaymentMethods: string[];
  planCode?: 'starter' | 'growth' | 'business' | 'enterprise';
}): Promise<{ ok: boolean; error?: string; tenantId?: string; branchId?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Configure Supabase in .env.local before creating a workspace.' };
  }

  const parsed = OnboardingWorkspaceSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid workspace input.' };
  }

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Please sign in first.' };
  }

  const slug = slugifyBusinessName(parsed.data.businessName);

  const { data, error } = await supabase.rpc('bootstrap_new_tenant', {
    p_business_name: parsed.data.businessName,
    p_slug: slug,
    p_category: parsed.data.businessCategory,
    p_country_code: parsed.data.countryCode,
    p_city: parsed.data.city,
    p_address: parsed.data.address || null,
    p_phone: parsed.data.phone,
    p_email: parsed.data.email || user.email || null,
    p_currency: parsed.data.currency,
    p_language: parsed.data.language,
    p_first_branch_name: parsed.data.firstBranchName,
    p_plan_code: parsed.data.planCode || 'growth',
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const tenantId = data?.tenant_id as string;
  const branchId = data?.branch_id as string;

  // Update configured payment methods (Step 8)
  await supabase
    .from('tenant_settings')
    .update({
      enabled_payment_methods: parsed.data.enabledPaymentMethods,
    })
    .eq('tenant_id', tenantId);

  await supabase
    .from('tenants')
    .update({ onboarding_step: 9 })
    .eq('id', tenantId);

  cookies().set(LOCALE_COOKIE_NAME, parsed.data.language, { path: '/' });
  if (branchId) {
    cookies().set(BRANCH_COOKIE_NAME, branchId, { path: '/', httpOnly: true });
  }

  revalidatePath('/onboarding');
  return { ok: true, tenantId, branchId };
}

export async function onboardingAddFirstProductAction(input: {
  name: string;
  sku: string;
  purchasePrice: number;
  sellingPrice: number;
  initialQuantity: number;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage');
    const parsed = ProductSchema.safeParse({
      ...input,
      minimumStockLevel: 5,
      status: 'active',
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message };
    }

    const supabase = createSupabaseServerClient();
    const { data: product, error } = await supabase
      .from('products')
      .insert({
        tenant_id: ctx.tenantId,
        name: parsed.data.name,
        sku: parsed.data.sku,
        currency_code: ctx.currency,
        purchase_price: parsed.data.purchasePrice,
        selling_price: parsed.data.sellingPrice,
        minimum_stock_level: 5,
        status: 'active',
        created_by: ctx.userId,
      })
      .select('id')
      .single();

    if (error || !product) {
      return { ok: false, error: error?.message || 'Could not create product.' };
    }

    if (parsed.data.initialQuantity > 0 && ctx.activeBranch.id) {
      await supabase.rpc('adjust_or_transfer_stock', {
        p_tenant_id: ctx.tenantId,
        p_branch_id: ctx.activeBranch.id,
        p_product_id: product.id,
        p_movement_type: 'initial_stock',
        p_quantity: parsed.data.initialQuantity,
        p_reason: 'Opening stock during business onboarding',
      });
    }

    await supabase
      .from('tenants')
      .update({ onboarding_step: 10 })
      .eq('id', ctx.tenantId);

    revalidatePath('/onboarding');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error creating product.' };
  }
}

export async function onboardingInviteStaffAction(input: {
  fullName: string;
  email: string;
  roleCode: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const ctx = await requireWorkspacePermission('employees.manage');
    const supabase = createSupabaseServerClient();

    const { data: role } = await supabase
      .from('roles')
      .select('id')
      .is('tenant_id', null)
      .eq('code', input.roleCode)
      .maybeSingle();

    if (!role) {
      return { ok: false, error: 'Selected role not found.' };
    }

    const { error } = await supabase.from('invitations').insert({
      tenant_id: ctx.tenantId,
      email: input.email.trim(),
      full_name: input.fullName.trim(),
      role_id: role.id,
      role_code: input.roleCode,
      branch_id: ctx.activeBranch.id || null,
      invited_by: ctx.userId,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    await supabase
      .from('tenants')
      .update({ onboarding_step: 11 })
      .eq('id', ctx.tenantId);

    revalidatePath('/onboarding');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to invite staff.' };
  }
}

export async function finishOnboardingAction() {
  const ctx = await requireWorkspacePermission();
  const supabase = createSupabaseServerClient();

  await supabase
    .from('tenants')
    .update({
      onboarding_completed: true,
      onboarding_step: 11,
    })
    .eq('id', ctx.tenantId);

  redirect('/app/dashboard');
}
