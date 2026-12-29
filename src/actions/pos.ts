'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { requireWorkspacePermission } from '@/lib/auth/context';
import {
  PosCheckoutSchema,
  SaleReturnSchema,
  CustomerSchema,
} from '@/lib/validations/schemas';
import { evaluateSellingPriceControl } from '@/lib/finance/costing';

export async function completePosSaleAction(payload: {
  branchId: string;
  customerId?: string | null;
  items: {
    product_id: string;
    quantity: number;
    unit_price: number;
    line_discount?: number;
  }[];
  payments: {
    payment_method:
      | 'cash'
      | 'evc_plus'
      | 'zaad'
      | 'sahal'
      | 'bank_transfer'
      | 'card'
      | 'other';
    amount: number;
    transaction_reference?: string;
    payer_phone?: string;
  }[];
  discountAmount?: number;
  taxAmount?: number;
  dueDate?: string | null;
  notes?: string | null;
  idempotencyKey: string;
}): Promise<{
  ok: boolean;
  error?: string;
  saleId?: string;
  invoiceNumber?: string;
  totalAmount?: number;
  amountPaid?: number;
  balanceDue?: number;
}> {
  try {
    const ctx = await requireWorkspacePermission('sales.create', {
      targetBranchId: payload.branchId,
    });

    if ((payload.discountAmount || 0) > 0 && !ctx.permissions.has('sales.discount')) {
      return { ok: false, error: 'You do not have permission to apply discounts.' };
    }

    const parsed = PosCheckoutSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || 'Invalid POS checkout payload.',
      };
    }

    const supabase = createSupabaseServerClient();

    // Server-side Minimum / Last Selling Price Control Enforcement (Section 5)
    const productIds = parsed.data.items.map((i) => i.product_id);
    const { data: prodPricingRows } = await supabase
      .from('products')
      .select('id, name, selling_price, standard_selling_price, minimum_selling_price, last_selling_price')
      .eq('tenant_id', ctx.tenantId)
      .in('id', productIds);

    const canOverrideMinPrice = ctx.permissions.has('sales.override_min_price');
    const overriddenItems: { productId: string; name: string; price: number; floor: number }[] = [];

    for (const item of parsed.data.items) {
      const pRow = (prodPricingRows || []).find((p: { id: string }) => p.id === item.product_id);
      if (!pRow) continue;
      const effectivePrice =
        item.quantity > 0
          ? (item.quantity * item.unit_price - (item.line_discount || 0)) / item.quantity
          : item.unit_price;

      const check = evaluateSellingPriceControl({
        proposedUnitPrice: effectivePrice,
        standardSellingPrice: Number(pRow.standard_selling_price || pRow.selling_price || 0),
        minimumSellingPrice: Number(pRow.minimum_selling_price || 0),
        lastSellingPrice: Number(pRow.last_selling_price || 0),
        canOverrideMinimumPrice: canOverrideMinPrice,
      });

      if (check.status === 'below_minimum_blocked') {
        return {
          ok: false,
          error:
            check.warningMessageEn ||
            `Unauthorized sale below minimum selling price for "${pRow.name}".`,
        };
      }
      if (check.status === 'below_minimum_authorized') {
        overriddenItems.push({
          productId: pRow.id,
          name: pRow.name,
          price: effectivePrice,
          floor: check.floorPrice,
        });
      }
    }

    const { data, error } = await supabase.rpc('complete_pos_sale', {
      p_tenant_id: ctx.tenantId,
      p_branch_id: parsed.data.branchId,
      p_customer_id: parsed.data.customerId || null,
      p_items: parsed.data.items,
      p_payments: parsed.data.payments,
      p_discount_amount: parsed.data.discountAmount,
      p_tax_amount: parsed.data.taxAmount,
      p_due_date: parsed.data.dueDate || null,
      p_notes: parsed.data.notes || null,
      p_idempotency_key: parsed.data.idempotencyKey,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    if (overriddenItems.length > 0 && data?.sale_id) {
      await supabase.from('audit_logs').insert({
        tenant_id: ctx.tenantId,
        branch_id: parsed.data.branchId,
        actor_user_id: ctx.userId,
        actor_role: ctx.roleCode,
        action: 'sale.min_price_override_authorized',
        entity_type: 'sales',
        entity_id: data.sale_id,
        metadata: { overriddenItems },
      });
    }

    revalidatePath('/app/pos');
    revalidatePath('/app/sales');
    revalidatePath('/app/inventory');
    revalidatePath('/app/products');
    revalidatePath('/app/customers');
    revalidatePath('/app/payments');
    revalidatePath('/app/dashboard');

    return {
      ok: true,
      saleId: data?.sale_id,
      invoiceNumber: data?.invoice_number,
      totalAmount: Number(data?.total_amount || 0),
      amountPaid: Number(data?.amount_paid || 0),
      balanceDue: Number(data?.balance_due || 0),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not complete sale.',
    };
  }
}

export async function quickCreateCustomerInPosAction(input: {
  fullName: string;
  phone: string;
}): Promise<{ ok: boolean; error?: string; customer?: { id: string; full_name: string; phone: string } }> {
  try {
    const ctx = await requireWorkspacePermission('sales.create');
    const parsed = CustomerSchema.safeParse({
      fullName: input.fullName,
      phone: input.phone,
      creditLimit: 0,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message };
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase
      .from('customers')
      .insert({
        tenant_id: ctx.tenantId,
        branch_id: ctx.activeBranch.id || null,
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        currency_code: ctx.currency,
      })
      .select('id, full_name, phone')
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message || 'Could not register customer.' };
    }

    revalidatePath('/app/pos');
    revalidatePath('/app/customers');
    return { ok: true, customer: data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to create customer.' };
  }
}

export async function processSaleReturnAction(input: {
  saleId: string;
  reason: string;
  restockItems: boolean;
  refundMethod: 'cash' | 'evc_plus' | 'zaad' | 'sahal' | 'bank_transfer' | 'card' | 'other';
  refundReference?: string;
  items: { sale_item_id: string; quantity: number }[];
}) {
  try {
    const ctx = await requireWorkspacePermission('sales.refund');
    const parsed = SaleReturnSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid return data.' };
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc('process_sale_return', {
      p_tenant_id: ctx.tenantId,
      p_sale_id: parsed.data.saleId,
      p_items: parsed.data.items,
      p_reason: parsed.data.reason,
      p_restock_items: parsed.data.restockItems,
      p_refund_method: parsed.data.refundMethod,
      p_refund_reference: parsed.data.refundReference || null,
    });

    if (error) return { ok: false, error: error.message };

    revalidatePath(`/app/sales/${input.saleId}`);
    revalidatePath('/app/sales');
    revalidatePath('/app/inventory');
    revalidatePath('/app/dashboard');
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Return failed.' };
  }
}
