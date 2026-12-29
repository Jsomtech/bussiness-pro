'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { requireWorkspacePermission } from '@/lib/auth/context';
import { BranchSchema, SupportTicketSchema } from '@/lib/validations/schemas';

export async function upsertBranchAction(input: {
  id?: string;
  name: string;
  code: string;
  city: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
}) {
  try {
    const ctx = await requireWorkspacePermission('branches.manage');
    const parsed = BranchSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid branch details.' };
    }

    const supabase = createSupabaseServerClient();

    if (!input.id) {
      const maxBranches = ctx.subscription?.limits.max_branches ?? 1;
      const { count } = await supabase
        .from('branches')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true);

      if ((count || 0) >= maxBranches) {
        return {
          ok: false,
          error: `Your current plan allows up to ${maxBranches} active branch(es). Upgrade to Business or Enterprise in Subscription & Billing to add multiple branches.`,
        };
      }

      const { data: branch, error } = await supabase
        .from('branches')
        .insert({
          tenant_id: ctx.tenantId,
          name: parsed.data.name,
          code: parsed.data.code.toUpperCase(),
          city: parsed.data.city,
          address: parsed.data.address || null,
          phone: parsed.data.phone || null,
          is_main: false,
          is_active: true,
        })
        .select('id')
        .single();

      if (error || !branch) return { ok: false, error: error?.message || 'Could not create branch.' };

      await supabase.from('stock_locations').insert({
        tenant_id: ctx.tenantId,
        branch_id: branch.id,
        name: 'Main Store',
        is_default: true,
      });
    } else {
      const { error } = await supabase
        .from('branches')
        .update({
          name: parsed.data.name,
          code: parsed.data.code.toUpperCase(),
          city: parsed.data.city,
          address: parsed.data.address || null,
          phone: parsed.data.phone || null,
          ...(input.isActive !== undefined ? { is_active: input.isActive } : {}),
        })
        .eq('id', input.id)
        .eq('tenant_id', ctx.tenantId);

      if (error) return { ok: false, error: error.message };
    }

    revalidatePath('/app', 'layout');
    revalidatePath('/app/branches');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Branch save failed.' };
  }
}

export async function updateWorkspaceSettingsAction(input: {
  businessName: string;
  city: string;
  address?: string;
  phone?: string;
  defaultCurrency: string;
  defaultLanguage: 'so' | 'en';
  taxEnabled: boolean;
  defaultTaxRate: number;
  invoicePrefix: string;
  receiptFooter: string;
  expenseApprovalThreshold: number;
  enabledPaymentMethods: string[];
}) {
  try {
    const ctx = await requireWorkspacePermission('settings.manage');
    const supabase = createSupabaseServerClient();

    const { error: tErr } = await supabase
      .from('tenants')
      .update({
        name: input.businessName.trim(),
        city: input.city.trim(),
        address: input.address?.trim() || null,
        phone: input.phone?.trim() || null,
        default_currency: input.defaultCurrency.toUpperCase().slice(0, 3),
        default_language: input.defaultLanguage,
      })
      .eq('id', ctx.tenantId);

    if (tErr) return { ok: false, error: tErr.message };

    const { error: sErr } = await supabase
      .from('tenant_settings')
      .update({
        tax_enabled: input.taxEnabled,
        default_tax_rate: Math.max(0, Math.min(100, input.defaultTaxRate)),
        invoice_prefix: input.invoicePrefix.trim().toUpperCase() || 'INV',
        receipt_footer: input.receiptFooter.trim(),
        expense_approval_threshold: Math.max(0, input.expenseApprovalThreshold),
        enabled_payment_methods: input.enabledPaymentMethods,
      })
      .eq('tenant_id', ctx.tenantId);

    if (sErr) return { ok: false, error: sErr.message };

    await supabase.from('audit_logs').insert({
      tenant_id: ctx.tenantId,
      actor_user_id: ctx.userId,
      actor_role: ctx.roleCode,
      action: 'settings.updated',
      entity_type: 'tenant_settings',
      entity_id: ctx.tenantId,
    });

    revalidatePath('/app', 'layout');
    revalidatePath('/app/settings');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Settings update failed.' };
  }
}

export async function markNotificationReadAction(notificationId?: string) {
  try {
    const ctx = await requireWorkspacePermission(undefined, { allowSuspendedRead: true });
    const supabase = createSupabaseServerClient();

    if (notificationId) {
      await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', notificationId)
        .eq('tenant_id', ctx.tenantId);
    } else {
      await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('tenant_id', ctx.tenantId)
        .eq('is_read', false);
    }

    revalidatePath('/app', 'layout');
    revalidatePath('/app/notifications');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update notification.' };
  }
}

export async function saveNotificationPreferencesAction(prefs: {
  low_stock: boolean;
  new_sale: boolean;
  large_discount: boolean;
  refund: boolean;
  customer_debt: boolean;
  supplier_payment_due: boolean;
  subscription_expiry: boolean;
  employee_invitation: boolean;
  system_announcement: boolean;
}) {
  try {
    const ctx = await requireWorkspacePermission(undefined, { allowSuspendedRead: true });
    const supabase = createSupabaseServerClient();

    const { error } = await supabase.from('notification_preferences').upsert(
      {
        user_id: ctx.userId,
        tenant_id: ctx.tenantId,
        ...prefs,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,tenant_id' }
    );

    if (error) return { ok: false, error: error.message };
    revalidatePath('/app/notifications');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save preferences.' };
  }
}

export async function createSupportTicketAction(input: {
  subject: string;
  category: 'billing' | 'technical' | 'inventory' | 'pos' | 'onboarding' | 'general';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  message: string;
}) {
  try {
    const ctx = await requireWorkspacePermission(undefined, { allowSuspendedRead: true });
    const parsed = SupportTicketSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid ticket.' };
    }

    const supabase = createSupabaseServerClient();
    const ticketNumber = `TKT-${Date.now().toString().slice(-6)}`;

    const { data: ticket, error } = await supabase
      .from('support_tickets')
      .insert({
        ticket_number: ticketNumber,
        tenant_id: ctx.tenantId,
        created_by: ctx.userId,
        subject: parsed.data.subject,
        category: parsed.data.category,
        priority: parsed.data.priority,
        status: 'open',
      })
      .select('id')
      .single();

    if (error || !ticket) return { ok: false, error: error?.message || 'Could not open ticket.' };

    await supabase.from('support_ticket_messages').insert({
      ticket_id: ticket.id,
      tenant_id: ctx.tenantId,
      sender_user_id: ctx.userId,
      is_staff_reply: false,
      message: parsed.data.message,
    });

    revalidatePath('/app/help');
    return { ok: true, ticketNumber };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Support ticket failed.' };
  }
}
