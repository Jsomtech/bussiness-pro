'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  requireWorkspacePermission,
  requirePlatformAdmin,
} from '@/lib/auth/context';
import { roundMoney } from '@/lib/finance/calculations';

// ============================================================================
// TENANT-FACING SUBSCRIPTION UPGRADE / DOWNGRADE / RENEWAL REQUEST
// ============================================================================

export async function requestPlanChangeOrRenewalAction(input: {
  planCode: string;
  billingInterval: 'monthly' | 'annual';
  paymentMethod: 'evc_plus' | 'zaad' | 'sahal' | 'bank_transfer' | 'cash';
  paymentReference: string;
}) {
  try {
    const ctx = await requireWorkspacePermission('billing.manage', {
      allowSuspendedRead: true,
    });
    const supabase = createSupabaseServerClient();

    const { data: plan } = await supabase
      .from('subscription_plans')
      .select('*')
      .eq('code', input.planCode)
      .single();

    if (!plan) return { ok: false, error: 'Selected plan not found.' };

    const { data: sub } = await supabase
      .from('subscriptions')
      .select('id, plan_id')
      .eq('tenant_id', ctx.tenantId)
      .maybeSingle();

    if (!sub) return { ok: false, error: 'Subscription record not found.' };

    const amount =
      input.billingInterval === 'annual'
        ? Number(plan.annual_price)
        : Number(plan.monthly_price);

    const invNo = `SUB-${ctx.tenantSlug.slice(0, 6).toUpperCase()}-${Date.now().toString().slice(-5)}`;

    // Record pending billing invoice for J-Som Tech Super Admin confirmation
    const { error } = await supabase.from('billing_events').insert({
      tenant_id: ctx.tenantId,
      subscription_id: sub.id,
      plan_id: plan.id,
      invoice_number: invNo,
      event_type: 'invoice_issued',
      billing_interval: input.billingInterval,
      currency_code: plan.currency_code,
      amount: roundMoney(amount),
      payment_method: input.paymentMethod,
      payment_reference: input.paymentReference.trim() || null,
      payment_status: 'pending',
      notes: `Requested ${plan.name_en} (${input.billingInterval}) — Ref: ${input.paymentReference || 'Pending'}`,
    });

    if (error) return { ok: false, error: error.message };

    revalidatePath('/app/subscription');
    revalidatePath('/admin/payments');
    return { ok: true, invoiceNumber: invNo };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Billing request failed.' };
  }
}

// ============================================================================
// J-SOM TECH SUPER ADMIN ACTIONS (Strictly Guarded & Audited)
// ============================================================================

export async function adminSetTenantStatusAction(input: {
  tenantId: string;
  status: 'active' | 'suspended' | 'trial';
  reason: string;
}) {
  try {
    const admin = await requirePlatformAdmin({ requireWriteAdmin: true });
    if (!admin) return { ok: false, error: 'Unauthorized' };
    if (input.reason.trim().length < 10) {
      return {
        ok: false,
        error: 'Provide a clear justification (at least 10 characters) for the audit log.',
      };
    }

    const supabase = createSupabaseServerClient();

    const { error } = await supabase
      .from('tenants')
      .update({
        status: input.status,
        suspended_reason: input.status === 'suspended' ? input.reason.trim() : null,
      })
      .eq('id', input.tenantId);

    if (error) return { ok: false, error: error.message };

    await supabase
      .from('subscriptions')
      .update({
        status:
          input.status === 'suspended'
            ? 'suspended'
            : input.status === 'trial'
              ? 'trialing'
              : 'active',
        suspended_at: input.status === 'suspended' ? new Date().toISOString() : null,
      })
      .eq('tenant_id', input.tenantId);

    await supabase.from('audit_logs').insert({
      tenant_id: input.tenantId,
      actor_user_id: admin.userId,
      actor_role: admin.platformRole,
      is_platform_support_access: true,
      support_justification: input.reason.trim(),
      action: `platform.tenant_${input.status}`,
      entity_type: 'tenants',
      entity_id: input.tenantId,
      metadata: { status: input.status },
    });

    revalidatePath('/admin');
    revalidatePath('/admin/businesses');
    revalidatePath('/admin/subscriptions');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Operation failed.' };
  }
}

export async function adminUpdatePlanPricingAction(input: {
  planId: string;
  monthlyPrice: number;
  annualPrice: number;
  trialDays: number;
  gracePeriodDays: number;
  maxBranches: number;
  maxUsers: number;
  maxProducts: number;
}) {
  try {
    const admin = await requirePlatformAdmin({ requireWriteAdmin: true });
    if (!admin) return { ok: false, error: 'Unauthorized' };

    const supabase = createSupabaseServerClient();

    const { error: pErr } = await supabase
      .from('subscription_plans')
      .update({
        monthly_price: roundMoney(Math.max(0, input.monthlyPrice)),
        annual_price: roundMoney(Math.max(0, input.annualPrice)),
        trial_days: Math.max(0, input.trialDays),
        grace_period_days: Math.max(0, input.gracePeriodDays),
      })
      .eq('id', input.planId);

    if (pErr) return { ok: false, error: pErr.message };

    await supabase
      .from('feature_limits')
      .update({
        max_branches: Math.max(1, input.maxBranches),
        max_users: Math.max(1, input.maxUsers),
        max_products: Math.max(10, input.maxProducts),
        allow_multi_branch: input.maxBranches > 1,
      })
      .eq('plan_id', input.planId);

    await supabase.from('audit_logs').insert({
      actor_user_id: admin.userId,
      actor_role: admin.platformRole,
      action: 'platform.plan_updated',
      entity_type: 'subscription_plans',
      entity_id: input.planId,
      metadata: input,
    });

    revalidatePath('/admin/plans');
    revalidatePath('/pricing');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update plan.' };
  }
}

export async function adminConfirmBillingPaymentAction(billingEventId: string) {
  try {
    const admin = await requirePlatformAdmin({ requireWriteAdmin: true });
    if (!admin) return { ok: false, error: 'Unauthorized' };

    const supabase = createSupabaseServerClient();
    const { data: ev } = await supabase
      .from('billing_events')
      .select('*')
      .eq('id', billingEventId)
      .single();

    if (!ev) return { ok: false, error: 'Billing event not found.' };

    const now = new Date();
    const periodEnd = new Date(now);
    if (ev.billing_interval === 'annual') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    await supabase
      .from('billing_events')
      .update({
        payment_status: 'paid',
        event_type: 'payment_confirmed',
        confirmed_by: admin.userId,
        period_start: now.toISOString(),
        period_end: periodEnd.toISOString(),
      })
      .eq('id', billingEventId);

    await supabase
      .from('subscriptions')
      .update({
        ...(ev.plan_id ? { plan_id: ev.plan_id } : {}),
        billing_interval: ev.billing_interval,
        unit_price: ev.amount,
        status: 'active',
        current_period_start: now.toISOString(),
        current_period_end: periodEnd.toISOString(),
        suspended_at: null,
      })
      .eq('id', ev.subscription_id);

    await supabase
      .from('tenants')
      .update({ status: 'active', suspended_reason: null })
      .eq('id', ev.tenant_id);

    await supabase.from('audit_logs').insert({
      tenant_id: ev.tenant_id,
      actor_user_id: admin.userId,
      actor_role: admin.platformRole,
      is_platform_support_access: true,
      support_justification: `Confirmed subscription invoice ${ev.invoice_number}`,
      action: 'platform.subscription_payment_confirmed',
      entity_type: 'billing_events',
      entity_id: billingEventId,
    });

    revalidatePath('/admin/payments');
    revalidatePath('/admin/subscriptions');
    revalidatePath('/admin');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Confirmation failed.' };
  }
}

export async function adminPublishAnnouncementAction(input: {
  titleEn: string;
  titleSo: string;
  bodyEn: string;
  bodySo: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
}) {
  try {
    const admin = await requirePlatformAdmin({ requireWriteAdmin: true });
    if (!admin) return { ok: false, error: 'Unauthorized' };

    const supabase = createSupabaseServerClient();
    const { error } = await supabase.from('announcements').insert({
      title_en: input.titleEn.trim(),
      title_so: input.titleSo.trim(),
      body_en: input.bodyEn.trim(),
      body_so: input.bodySo.trim(),
      severity: input.severity,
      is_published: true,
      created_by: admin.userId,
    });

    if (error) return { ok: false, error: error.message };

    await supabase.from('audit_logs').insert({
      actor_user_id: admin.userId,
      actor_role: admin.platformRole,
      action: 'platform.announcement_published',
      entity_type: 'announcements',
      metadata: { titleEn: input.titleEn },
    });

    revalidatePath('/admin/announcements');
    revalidatePath('/app/notifications');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to publish.' };
  }
}

export async function adminReplySupportTicketAction(input: {
  ticketId: string;
  tenantId: string;
  replyMessage: string;
  newStatus: 'in_progress' | 'resolved' | 'closed';
  justification: string;
}) {
  try {
    const admin = await requirePlatformAdmin();
    if (!admin) return { ok: false, error: 'Unauthorized' };
    if (input.justification.trim().length < 10) {
      return {
        ok: false,
        error: 'Support access justification (min 10 characters) is required and logged.',
      };
    }

    const supabase = createSupabaseServerClient();

    await supabase.from('support_ticket_messages').insert({
      ticket_id: input.ticketId,
      tenant_id: input.tenantId,
      sender_user_id: admin.userId,
      is_staff_reply: true,
      message: input.replyMessage.trim(),
    });

    await supabase
      .from('support_tickets')
      .update({
        status: input.newStatus,
        assigned_to: admin.userId,
        resolved_at: input.newStatus === 'resolved' ? new Date().toISOString() : null,
      })
      .eq('id', input.ticketId);

    await supabase.from('audit_logs').insert({
      tenant_id: input.tenantId,
      actor_user_id: admin.userId,
      actor_role: admin.platformRole,
      is_platform_support_access: true,
      support_justification: input.justification.trim(),
      action: 'platform.support_ticket_reply',
      entity_type: 'support_tickets',
      entity_id: input.ticketId,
    });

    revalidatePath('/admin/support');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Reply failed.' };
  }
}

export async function adminSendSubscriptionNotificationAction(input: {
  tenantId: string;
  titleEn: string;
  titleSo: string;
  messageEn: string;
  messageSo: string;
}) {
  try {
    const admin = await requirePlatformAdmin();
    if (!admin) return { ok: false, error: 'Unauthorized' };

    const supabase = createSupabaseServerClient();
    const { error } = await supabase.from('notifications').insert({
      tenant_id: input.tenantId,
      category: 'subscription_expiry',
      severity: 'warning',
      title_en: input.titleEn.trim(),
      title_so: input.titleSo.trim(),
      message_en: input.messageEn.trim(),
      message_so: input.messageSo.trim(),
      action_url: '/app/subscription',
    });

    if (error) return { ok: false, error: error.message };
    revalidatePath('/admin/notifications');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Notification failed.' };
  }
}
