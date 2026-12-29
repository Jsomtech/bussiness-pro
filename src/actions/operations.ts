'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { requireWorkspacePermission } from '@/lib/auth/context';
import {
  CustomerSchema,
  CustomerPaymentCollectionSchema,
  SupplierSchema,
  PurchaseOrderSchema,
  ExpenseSchema,
  EmployeeSchema,
  PaymentMethodEnum,
  validateSafeUpload,
} from '@/lib/validations/schemas';
import { roundMoney } from '@/lib/finance/calculations';

// ============================================================================
// 1. CUSTOMERS & RECEIVABLES
// ============================================================================

export async function upsertCustomerAction(input: {
  id?: string;
  fullName: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  creditLimit?: number;
  notes?: string;
}) {
  try {
    const ctx = await requireWorkspacePermission('customers.manage');
    const parsed = CustomerSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid customer data.' };
    }

    const supabase = createSupabaseServerClient();
    const row = {
      tenant_id: ctx.tenantId,
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      city: parsed.data.city || null,
      credit_limit: parsed.data.creditLimit,
      notes: parsed.data.notes || null,
      currency_code: ctx.currency,
    };

    if (input.id) {
      const { error } = await supabase
        .from('customers')
        .update(row)
        .eq('id', input.id)
        .eq('tenant_id', ctx.tenantId);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase
        .from('customers')
        .insert({ ...row, branch_id: ctx.activeBranch.id || null });
      if (error) return { ok: false, error: error.message };
    }

    revalidatePath('/app/customers');
    revalidatePath('/app/pos');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not save customer.' };
  }
}

export async function collectCustomerPaymentAction(input: {
  customerId: string;
  branchId: string;
  amount: number;
  paymentMethod: string;
  transactionReference?: string;
  saleId?: string;
  notes?: string;
}) {
  try {
    const ctx = await requireWorkspacePermission('customers.manage', {
      targetBranchId: input.branchId,
    });
    const parsed = CustomerPaymentCollectionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid payment details.' };
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc('record_customer_payment', {
      p_tenant_id: ctx.tenantId,
      p_branch_id: parsed.data.branchId,
      p_customer_id: parsed.data.customerId,
      p_amount: parsed.data.amount,
      p_payment_method: parsed.data.paymentMethod,
      p_transaction_reference: parsed.data.transactionReference || null,
      p_sale_id: parsed.data.saleId || null,
      p_notes: parsed.data.notes || null,
    });

    if (error) return { ok: false, error: error.message };

    revalidatePath('/app/customers');
    revalidatePath(`/app/customers/${parsed.data.customerId}`);
    revalidatePath('/app/payments');
    revalidatePath('/app/dashboard');
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Payment collection failed.' };
  }
}

// ============================================================================
// 2. SUPPLIERS & PAYABLES
// ============================================================================

export async function upsertSupplierAction(input: {
  id?: string;
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  paymentTermsDays?: number;
  notes?: string;
}) {
  try {
    const ctx = await requireWorkspacePermission('suppliers.manage');
    const parsed = SupplierSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid supplier data.' };
    }

    const supabase = createSupabaseServerClient();
    const row = {
      tenant_id: ctx.tenantId,
      name: parsed.data.name,
      contact_person: parsed.data.contactPerson || null,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      city: parsed.data.city || null,
      payment_terms_days: parsed.data.paymentTermsDays,
      notes: parsed.data.notes || null,
      currency_code: ctx.currency,
    };

    if (input.id) {
      const { error } = await supabase
        .from('suppliers')
        .update(row)
        .eq('id', input.id)
        .eq('tenant_id', ctx.tenantId);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase.from('suppliers').insert(row);
      if (error) return { ok: false, error: error.message };
    }

    revalidatePath('/app/suppliers');
    revalidatePath('/app/purchases');
    revalidatePath('/app/products');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not save supplier.' };
  }
}

export async function recordSupplierPaymentAction(input: {
  supplierId: string;
  branchId: string;
  amount: number;
  paymentMethod: string;
  transactionReference?: string;
  purchaseOrderId?: string;
  notes?: string;
}) {
  try {
    const ctx = await requireWorkspacePermission('suppliers.manage', {
      targetBranchId: input.branchId,
    });
    const methodParsed = PaymentMethodEnum.safeParse(input.paymentMethod);
    if (!methodParsed.success || input.amount <= 0) {
      return { ok: false, error: 'Valid payment method and positive amount required.' };
    }

    const supabase = createSupabaseServerClient();
    const { data: supplier } = await supabase
      .from('suppliers')
      .select('id, outstanding_balance, total_paid, currency_code')
      .eq('id', input.supplierId)
      .eq('tenant_id', ctx.tenantId)
      .single();

    if (!supplier) return { ok: false, error: 'Supplier not found.' };

    const amt = roundMoney(input.amount);
    const newBalance = Math.max(0, roundMoney(Number(supplier.outstanding_balance) - amt));

    const { data: payment, error: payErr } = await supabase
      .from('payments')
      .insert({
        tenant_id: ctx.tenantId,
        branch_id: input.branchId,
        direction: 'outbound',
        payment_method: methodParsed.data,
        transaction_reference: input.transactionReference?.trim() || null,
        status: methodParsed.data === 'cash' ? 'reconciled' : 'recorded',
        currency_code: supplier.currency_code || ctx.currency,
        amount: amt,
        supplier_id: supplier.id,
        purchase_order_id: input.purchaseOrderId || null,
        notes: input.notes || 'Supplier payment',
        recorded_by: ctx.userId,
      })
      .select('id')
      .single();

    if (payErr || !payment) return { ok: false, error: payErr?.message || 'Payment failed.' };

    await supabase
      .from('suppliers')
      .update({
        total_paid: roundMoney(Number(supplier.total_paid) + amt),
        outstanding_balance: newBalance,
      })
      .eq('id', supplier.id)
      .eq('tenant_id', ctx.tenantId);

    if (input.purchaseOrderId) {
      const { data: po } = await supabase
        .from('purchase_orders')
        .select('amount_paid, total_amount')
        .eq('id', input.purchaseOrderId)
        .eq('tenant_id', ctx.tenantId)
        .maybeSingle();
      if (po) {
        const nextPaid = roundMoney(Number(po.amount_paid) + amt);
        await supabase
          .from('purchase_orders')
          .update({
            amount_paid: nextPaid,
            balance_due: Math.max(0, roundMoney(Number(po.total_amount) - nextPaid)),
          })
          .eq('id', input.purchaseOrderId)
          .eq('tenant_id', ctx.tenantId);
      }
    }

    await supabase.from('supplier_ledger_entries').insert({
      tenant_id: ctx.tenantId,
      branch_id: input.branchId,
      supplier_id: supplier.id,
      entry_type: 'supplier_payment',
      debit_amount: 0,
      credit_amount: amt,
      balance_after: newBalance,
      currency_code: supplier.currency_code || ctx.currency,
      purchase_order_id: input.purchaseOrderId || null,
      payment_id: payment.id,
      notes: input.notes || 'Supplier payment disbursement',
      created_by: ctx.userId,
    });

    revalidatePath('/app/suppliers');
    revalidatePath('/app/purchases');
    revalidatePath('/app/payments');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Supplier payment failed.' };
  }
}

// ============================================================================
// 3. PURCHASE ORDERS & IDEMPOTENT GOODS RECEIPTS
// ============================================================================

export async function createPurchaseOrderAction(input: {
  branchId: string;
  supplierId: string;
  supplierInvoiceNumber?: string;
  expectedDate?: string;
  dueDate?: string;
  notes?: string;
  items: { productId: string; orderedQuantity: number; unitCost: number }[];
}) {
  try {
    const ctx = await requireWorkspacePermission('purchases.manage', {
      targetBranchId: input.branchId,
    });

    if (ctx.subscription && !ctx.subscription.limits.allow_suppliers_purchases) {
      return {
        ok: false,
        error: 'Supplier Purchase Orders require the Growth plan or higher.',
      };
    }

    const parsed = PurchaseOrderSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid purchase order.' };
    }

    const supabase = createSupabaseServerClient();
    const subtotal = parsed.data.items.reduce(
      (sum, it) => roundMoney(sum + roundMoney(it.orderedQuantity * it.unitCost)),
      0
    );

    const poNumber = `${ctx.settings.purchase_prefix}-${Date.now().toString().slice(-6)}`;

    const { data: po, error: poErr } = await supabase
      .from('purchase_orders')
      .insert({
        tenant_id: ctx.tenantId,
        branch_id: parsed.data.branchId,
        supplier_id: parsed.data.supplierId,
        po_number: poNumber,
        supplier_invoice_number: parsed.data.supplierInvoiceNumber || null,
        status: 'ordered',
        currency_code: ctx.currency,
        subtotal,
        total_amount: subtotal,
        balance_due: subtotal,
        expected_date: parsed.data.expectedDate || null,
        due_date: parsed.data.dueDate || null,
        notes: parsed.data.notes || null,
        created_by: ctx.userId,
      })
      .select('id')
      .single();

    if (poErr || !po) {
      return { ok: false, error: poErr?.message || 'Could not create purchase order.' };
    }

    const itemRows = parsed.data.items.map((it) => ({
      tenant_id: ctx.tenantId,
      purchase_order_id: po.id,
      product_id: it.productId,
      ordered_quantity: it.orderedQuantity,
      unit_cost: it.unitCost,
      line_total: roundMoney(it.orderedQuantity * it.unitCost),
      currency_code: ctx.currency,
    }));

    const { error: itemsErr } = await supabase
      .from('purchase_order_items')
      .insert(itemRows);

    if (itemsErr) return { ok: false, error: itemsErr.message };

    revalidatePath('/app/purchases');
    return { ok: true, poId: po.id, poNumber };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Purchase order failed.' };
  }
}

export async function receivePurchaseOrderGoodsAction(input: {
  purchaseOrderId: string;
  idempotencyKey: string;
  supplierDeliveryRef?: string;
  notes?: string;
  items: { purchase_order_item_id: string; received_quantity: number }[];
}) {
  try {
    const ctx = await requireWorkspacePermission('purchases.manage');
    const supabase = createSupabaseServerClient();

    const { data, error } = await supabase.rpc('receive_purchase_order', {
      p_tenant_id: ctx.tenantId,
      p_purchase_order_id: input.purchaseOrderId,
      p_items: input.items,
      p_supplier_delivery_ref: input.supplierDeliveryRef || null,
      p_notes: input.notes || null,
      p_idempotency_key: input.idempotencyKey,
    });

    if (error) return { ok: false, error: error.message };

    revalidatePath('/app/purchases');
    revalidatePath('/app/inventory');
    revalidatePath('/app/products');
    revalidatePath('/app/suppliers');
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Goods receipt failed.' };
  }
}

// ============================================================================
// 4. EXPENSES & APPROVAL WORKFLOW
// ============================================================================

export async function createOrUpdateExpenseAction(input: {
  id?: string;
  branchId: string;
  categoryId: string;
  title: string;
  description?: string;
  payeeName?: string;
  paymentMethod: string;
  transactionReference?: string;
  amount: number;
  expenseDate: string;
  saveAsDraft?: boolean;
}) {
  try {
    const ctx = await requireWorkspacePermission('expenses.create', {
      targetBranchId: input.branchId,
    });

    const parsed = ExpenseSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid expense details.' };
    }

    const canSelfApprove = ctx.permissions.has('expenses.approve');
    const exceedsThreshold = parsed.data.amount >= ctx.settings.expense_approval_threshold;

    let status: 'draft' | 'pending_approval' | 'approved' = 'approved';
    if (parsed.data.saveAsDraft) {
      status = 'draft';
    } else if (exceedsThreshold && !canSelfApprove) {
      status = 'pending_approval';
    } else if (!canSelfApprove) {
      status = 'pending_approval';
    }

    const supabase = createSupabaseServerClient();

    if (input.id) {
      // Only draft expenses created by user can be edited
      const { error } = await supabase
        .from('expenses')
        .update({
          branch_id: parsed.data.branchId,
          category_id: parsed.data.categoryId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          payee_name: parsed.data.payeeName || null,
          payment_method: parsed.data.paymentMethod,
          transaction_reference: parsed.data.transactionReference || null,
          amount: parsed.data.amount,
          expense_date: parsed.data.expenseDate,
          status,
        })
        .eq('id', input.id)
        .eq('tenant_id', ctx.tenantId)
        .eq('status', 'draft');

      if (error) return { ok: false, error: error.message };
    } else {
      const expenseNumber = `EXP-${Date.now().toString().slice(-6)}`;
      const { data: exp, error } = await supabase
        .from('expenses')
        .insert({
          tenant_id: ctx.tenantId,
          branch_id: parsed.data.branchId,
          category_id: parsed.data.categoryId,
          expense_number: expenseNumber,
          title: parsed.data.title,
          description: parsed.data.description || null,
          payee_name: parsed.data.payeeName || null,
          payment_method: parsed.data.paymentMethod,
          transaction_reference: parsed.data.transactionReference || null,
          currency_code: ctx.currency,
          amount: parsed.data.amount,
          expense_date: parsed.data.expenseDate,
          status,
          requires_approval: exceedsThreshold,
          created_by: ctx.userId,
          approved_by: status === 'approved' ? ctx.userId : null,
          approved_at: status === 'approved' ? new Date().toISOString() : null,
        })
        .select('id')
        .single();

      if (error || !exp) return { ok: false, error: error?.message || 'Failed to save expense.' };

      if (status === 'approved') {
        await supabase.from('payments').insert({
          tenant_id: ctx.tenantId,
          branch_id: parsed.data.branchId,
          direction: 'outbound',
          payment_method: parsed.data.paymentMethod,
          transaction_reference: parsed.data.transactionReference || null,
          status: parsed.data.paymentMethod === 'cash' ? 'reconciled' : 'recorded',
          currency_code: ctx.currency,
          amount: parsed.data.amount,
          expense_id: exp.id,
          notes: `Expense ${expenseNumber}: ${parsed.data.title}`,
          recorded_by: ctx.userId,
        });
      }
    }

    revalidatePath('/app/expenses');
    revalidatePath('/app/payments');
    revalidatePath('/app/dashboard');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Expense operation failed.' };
  }
}

export async function reviewExpenseApprovalAction(
  expenseId: string,
  decision: 'approved' | 'rejected',
  rejectionReason?: string
) {
  try {
    const ctx = await requireWorkspacePermission('expenses.approve');
    const supabase = createSupabaseServerClient();

    const { data: exp } = await supabase
      .from('expenses')
      .select('*')
      .eq('id', expenseId)
      .eq('tenant_id', ctx.tenantId)
      .single();

    if (!exp) return { ok: false, error: 'Expense not found.' };

    const { error } = await supabase
      .from('expenses')
      .update({
        status: decision,
        approved_by: ctx.userId,
        approved_at: new Date().toISOString(),
        rejection_reason: decision === 'rejected' ? rejectionReason || 'Rejected' : null,
      })
      .eq('id', expenseId)
      .eq('tenant_id', ctx.tenantId);

    if (error) return { ok: false, error: error.message };

    if (decision === 'approved') {
      await supabase.from('payments').insert({
        tenant_id: ctx.tenantId,
        branch_id: exp.branch_id,
        direction: 'outbound',
        payment_method: exp.payment_method,
        transaction_reference: exp.transaction_reference,
        status: exp.payment_method === 'cash' ? 'reconciled' : 'recorded',
        currency_code: exp.currency_code,
        amount: exp.amount,
        expense_id: exp.id,
        notes: `Approved Expense ${exp.expense_number}`,
        recorded_by: ctx.userId,
      });
    }

    revalidatePath('/app/expenses');
    revalidatePath('/app/payments');
    revalidatePath('/app/dashboard');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Approval update failed.' };
  }
}

export async function uploadExpenseReceiptAction(formData: FormData) {
  try {
    const ctx = await requireWorkspacePermission('expenses.create');
    const expenseId = String(formData.get('expenseId') || '');
    const file = formData.get('file') as File | null;
    if (!expenseId || !file) return { ok: false, error: 'File and expense ID required.' };

    const check = validateSafeUpload({
      name: file.name,
      type: file.type,
      size: file.size,
      maxBytes: 10 * 1024 * 1024,
      allowPdf: true,
    });
    if (!check.valid) return { ok: false, error: check.error };

    const supabase = createSupabaseServerClient();
    const path = `${ctx.tenantId}/${expenseId}-${Date.now()}-${check.sanitizedName}`;
    const { error: upErr } = await supabase.storage
      .from('expense-receipts')
      .upload(path, file, { contentType: file.type });

    if (upErr) return { ok: false, error: upErr.message };

    await supabase.from('expense_attachments').insert({
      tenant_id: ctx.tenantId,
      expense_id: expenseId,
      storage_path: path,
      file_name: check.sanitizedName!,
      mime_type: file.type,
      file_size_bytes: file.size,
      uploaded_by: ctx.userId,
    });

    revalidatePath('/app/expenses');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Attachment upload failed.' };
  }
}

// ============================================================================
// 5. PAYMENT RECONCILIATION
// ============================================================================

export async function markPaymentReconciledAction(
  paymentId: string,
  status: 'reconciled' | 'disputed',
  transactionReference?: string
) {
  try {
    const ctx = await requireWorkspacePermission('payments.reconcile');
    const supabase = createSupabaseServerClient();

    const { error } = await supabase
      .from('payments')
      .update({
        status,
        ...(transactionReference ? { transaction_reference: transactionReference.trim() } : {}),
        reconciled_by: ctx.userId,
        reconciled_at: new Date().toISOString(),
      })
      .eq('id', paymentId)
      .eq('tenant_id', ctx.tenantId);

    if (error) return { ok: false, error: error.message };

    revalidatePath('/app/payments');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Reconciliation failed.' };
  }
}

export async function createPaymentReconciliationBatchAction(input: {
  branchId: string;
  paymentMethod: string;
  periodStart: string;
  periodEnd: string;
  systemExpectedTotal: number;
  countedStatementTotal: number;
  externalStatementRef?: string;
  notes?: string;
}) {
  try {
    const ctx = await requireWorkspacePermission('payments.reconcile', {
      targetBranchId: input.branchId,
    });
    const methodParsed = PaymentMethodEnum.safeParse(input.paymentMethod);
    if (!methodParsed.success) return { ok: false, error: 'Invalid payment method.' };

    const supabase = createSupabaseServerClient();
    const { error } = await supabase.from('payment_reconciliations').insert({
      tenant_id: ctx.tenantId,
      branch_id: input.branchId,
      payment_method: methodParsed.data,
      period_start: input.periodStart,
      period_end: input.periodEnd,
      currency_code: ctx.currency,
      system_expected_total: roundMoney(input.systemExpectedTotal),
      counted_statement_total: roundMoney(input.countedStatementTotal),
      external_statement_ref: input.externalStatementRef || null,
      notes: input.notes || null,
      reconciled_by: ctx.userId,
    });

    if (error) return { ok: false, error: error.message };

    revalidatePath('/app/payments');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not save reconciliation.' };
  }
}

// ============================================================================
// 6. EMPLOYEES, ROLES & SHIFTS
// ============================================================================

export async function createEmployeeAndInviteAction(input: {
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  roleCode:
    | 'manager'
    | 'branch_manager'
    | 'cashier'
    | 'inventory_officer'
    | 'accountant'
    | 'auditor';
  branchId: string;
  canAccessAllBranches: boolean;
  shiftsEnabled: boolean;
}) {
  try {
    const ctx = await requireWorkspacePermission('employees.manage');
    const parsed = EmployeeSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid employee details.' };
    }

    const supabase = createSupabaseServerClient();

    // Enforce plan user limit
    if (ctx.subscription?.limits.max_users) {
      const { count } = await supabase
        .from('employee_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true);
      if ((count || 0) + 1 >= ctx.subscription.limits.max_users) {
        return {
          ok: false,
          error: `Subscription user limit (${ctx.subscription.limits.max_users}) reached. Upgrade your plan to add more staff.`,
        };
      }
    }

    const empCode = `EMP-${Date.now().toString().slice(-5)}`;
    const { error: empErr } = await supabase.from('employee_profiles').insert({
      tenant_id: ctx.tenantId,
      branch_id: parsed.data.branchId,
      employee_code: empCode,
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      email: parsed.data.email,
      job_title: parsed.data.jobTitle,
      role_code: parsed.data.roleCode,
      shifts_enabled: parsed.data.shiftsEnabled,
      is_active: true,
    });

    if (empErr) return { ok: false, error: empErr.message };

    const { data: role } = await supabase
      .from('roles')
      .select('id')
      .is('tenant_id', null)
      .eq('code', parsed.data.roleCode)
      .maybeSingle();

    if (role) {
      await supabase.from('invitations').insert({
        tenant_id: ctx.tenantId,
        email: parsed.data.email,
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        role_id: role.id,
        role_code: parsed.data.roleCode,
        branch_id: parsed.data.branchId,
        can_access_all_branches: parsed.data.canAccessAllBranches,
        invited_by: ctx.userId,
      });
    }

    await supabase.from('notifications').insert({
      tenant_id: ctx.tenantId,
      branch_id: parsed.data.branchId,
      category: 'employee_invitation',
      severity: 'info',
      title_en: `Staff Invited: ${parsed.data.fullName}`,
      title_so: `Shaqaale La Casuumay: ${parsed.data.fullName}`,
      message_en: `${parsed.data.fullName} was assigned role "${parsed.data.roleCode}".`,
      message_so: `${parsed.data.fullName} waxaa loo xilsaaray doorka "${parsed.data.roleCode}".`,
      action_url: '/app/employees',
    });

    revalidatePath('/app/employees');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not add employee.' };
  }
}

export async function toggleEmployeeActiveAction(employeeId: string, isActive: boolean) {
  try {
    const ctx = await requireWorkspacePermission('employees.manage');
    const supabase = createSupabaseServerClient();

    const { data: emp, error } = await supabase
      .from('employee_profiles')
      .update({ is_active: isActive })
      .eq('id', employeeId)
      .eq('tenant_id', ctx.tenantId)
      .select('membership_id')
      .single();

    if (error) return { ok: false, error: error.message };

    if (emp?.membership_id) {
      await supabase
        .from('tenant_memberships')
        .update({ status: isActive ? 'active' : 'deactivated' })
        .eq('id', emp.membership_id)
        .eq('tenant_id', ctx.tenantId);
    }

    revalidatePath('/app/employees');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Status update failed.' };
  }
}

export async function toggleEmployeeShiftAction(input: {
  employeeId: string;
  branchId: string;
  openShiftId?: string;
  cashAmount?: number;
}) {
  try {
    const ctx = await requireWorkspacePermission(undefined, {
      targetBranchId: input.branchId,
    });
    const supabase = createSupabaseServerClient();

    if (input.openShiftId) {
      const { error } = await supabase
        .from('employee_shifts')
        .update({
          clock_out_at: new Date().toISOString(),
          closing_cash: input.cashAmount ?? null,
        })
        .eq('id', input.openShiftId)
        .eq('tenant_id', ctx.tenantId);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase.from('employee_shifts').insert({
        tenant_id: ctx.tenantId,
        branch_id: input.branchId,
        employee_id: input.employeeId,
        opening_cash: input.cashAmount ?? 0,
        currency_code: ctx.currency,
      });
      if (error) return { ok: false, error: error.message };
    }

    revalidatePath('/app/employees');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Shift operation failed.' };
  }
}
