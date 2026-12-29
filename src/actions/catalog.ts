'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { requireWorkspacePermission } from '@/lib/auth/context';
import {
  ProductSchema,
  StockMovementSchema,
  validateSafeUpload,
} from '@/lib/validations/schemas';

export async function upsertProductAction(input: {
  id?: string;
  name: string;
  sku: string;
  barcode?: string;
  description?: string;
  categoryId?: string;
  unitId?: string;
  supplierId?: string;
  purchasePrice: number;
  sellingPrice: number;
  recommendedSellingPrice?: number;
  minimumSellingPrice?: number;
  lastSellingPrice?: number;
  dozensPerCarton?: number;
  piecesPerDozen?: number;
  pricingMethod?: 'fixed_profit' | 'markup_percent' | 'margin_percent' | 'manual';
  desiredProfitValue?: number;
  latestCostPerCarton?: number;
  latestCostPerDozen?: number;
  latestCostPerPiece?: number;
  minimumStockLevel: number;
  initialQuantity?: number;
  branchId?: string;
  status?: 'active' | 'archived' | 'draft';
}): Promise<{ ok: boolean; error?: string; productId?: string }> {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage');
    const parsed = ProductSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid product data.' };
    }

    const supabase = createSupabaseServerClient();

    // Enforce plan product limit on new product creation
    if (!input.id && ctx.subscription?.limits.max_products) {
      const { count } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', ctx.tenantId)
        .neq('status', 'archived');
      if ((count || 0) >= ctx.subscription.limits.max_products) {
        return {
          ok: false,
          error: `Plan limit reached (${ctx.subscription.limits.max_products} active products). Upgrade your subscription plan to add more.`,
        };
      }
    }

    const row = {
      tenant_id: ctx.tenantId,
      name: parsed.data.name,
      sku: parsed.data.sku,
      barcode: parsed.data.barcode || null,
      description: parsed.data.description || null,
      category_id: parsed.data.categoryId || null,
      unit_id: parsed.data.unitId || null,
      supplier_id: parsed.data.supplierId || null,
      currency_code: ctx.currency,
      purchase_price: parsed.data.purchasePrice,
      selling_price: parsed.data.sellingPrice,
      standard_selling_price: parsed.data.sellingPrice,
      recommended_selling_price: input.recommendedSellingPrice ?? parsed.data.sellingPrice,
      minimum_selling_price: input.minimumSellingPrice ?? 0,
      last_selling_price: input.lastSellingPrice ?? input.minimumSellingPrice ?? 0,
      dozens_per_carton: Math.max(0.0001, input.dozensPerCarton ?? 1),
      pieces_per_dozen: Math.max(0.0001, input.piecesPerDozen ?? 12),
      pricing_method: input.pricingMethod ?? 'fixed_profit',
      desired_profit_value: Math.max(0, input.desiredProfitValue ?? 0),
      latest_landed_cost_per_carton: input.latestCostPerCarton ?? parsed.data.purchasePrice,
      latest_landed_cost_per_dozen: input.latestCostPerDozen ?? parsed.data.purchasePrice,
      latest_landed_cost_per_piece:
        input.latestCostPerPiece ?? Number((parsed.data.purchasePrice / Math.max(1, input.piecesPerDozen ?? 12)).toFixed(4)),
      minimum_stock_level: parsed.data.minimumStockLevel,
      status: parsed.data.status,
    };

    if (input.id) {
      const { error } = await supabase
        .from('products')
        .update(row)
        .eq('id', input.id)
        .eq('tenant_id', ctx.tenantId);

      if (error) return { ok: false, error: error.message };

      await supabase.from('audit_logs').insert({
        tenant_id: ctx.tenantId,
        actor_user_id: ctx.userId,
        actor_role: ctx.roleCode,
        action: 'product.updated',
        entity_type: 'products',
        entity_id: input.id,
        metadata: { name: row.name, sku: row.sku, selling_price: row.selling_price },
      });

      revalidatePath('/app/products');
      revalidatePath('/app/pos');
      return { ok: true, productId: input.id };
    } else {
      const { data: created, error } = await supabase
        .from('products')
        .insert({ ...row, created_by: ctx.userId })
        .select('id')
        .single();

      if (error || !created) {
        return { ok: false, error: error?.message || 'Could not create product.' };
      }

      const targetBranch = parsed.data.branchId || ctx.activeBranch.id;
      if (parsed.data.initialQuantity > 0 && targetBranch) {
        await supabase.rpc('adjust_or_transfer_stock', {
          p_tenant_id: ctx.tenantId,
          p_branch_id: targetBranch,
          p_product_id: created.id,
          p_movement_type: 'initial_stock',
          p_quantity: parsed.data.initialQuantity,
          p_reason: 'Initial opening stock balance',
        });
      }

      await supabase.from('audit_logs').insert({
        tenant_id: ctx.tenantId,
        actor_user_id: ctx.userId,
        actor_role: ctx.roleCode,
        action: 'product.created',
        entity_type: 'products',
        entity_id: created.id,
        metadata: { name: row.name, sku: row.sku },
      });

      revalidatePath('/app/products');
      revalidatePath('/app/inventory');
      revalidatePath('/app/pos');
      return { ok: true, productId: created.id };
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save product.' };
  }
}

export async function archiveProductAction(productId: string) {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage');
    const supabase = createSupabaseServerClient();

    const { error } = await supabase
      .from('products')
      .update({ status: 'archived' })
      .eq('id', productId)
      .eq('tenant_id', ctx.tenantId);

    if (error) return { ok: false, error: error.message };

    await supabase.from('audit_logs').insert({
      tenant_id: ctx.tenantId,
      actor_user_id: ctx.userId,
      actor_role: ctx.roleCode,
      action: 'product.archived',
      entity_type: 'products',
      entity_id: productId,
    });

    revalidatePath('/app/products');
    revalidatePath('/app/pos');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error archiving product.' };
  }
}

export async function uploadProductImageAction(formData: FormData) {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage');
    const productId = String(formData.get('productId') || '');
    const file = formData.get('file') as File | null;
    if (!file || !productId) {
      return { ok: false, error: 'Product and image file are required.' };
    }

    const check = validateSafeUpload({
      name: file.name,
      type: file.type,
      size: file.size,
      maxBytes: 5 * 1024 * 1024,
      allowPdf: false,
    });
    if (!check.valid) return { ok: false, error: check.error };

    const supabase = createSupabaseServerClient();
    const storagePath = `${ctx.tenantId}/${productId}-${Date.now()}-${check.sanitizedName}`;

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(storagePath, file, { upsert: false, contentType: file.type });

    if (uploadError) return { ok: false, error: uploadError.message };

    const { data: signed } = await supabase.storage
      .from('product-images')
      .createSignedUrl(storagePath, 60 * 60 * 24 * 30);

    await supabase
      .from('products')
      .update({ image_url: signed?.signedUrl || storagePath })
      .eq('id', productId)
      .eq('tenant_id', ctx.tenantId);

    revalidatePath('/app/products');
    revalidatePath('/app/pos');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Image upload failed.' };
  }
}

export async function createCategoryAction(name: string, description?: string) {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage');
    const trimmed = name.trim();
    if (trimmed.length < 2) return { ok: false, error: 'Category name is required.' };

    const supabase = createSupabaseServerClient();
    const { error } = await supabase.from('categories').insert({
      tenant_id: ctx.tenantId,
      name: trimmed,
      description: description?.trim() || null,
    });
    if (error) return { ok: false, error: error.message };
    revalidatePath('/app/products');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error creating category.' };
  }
}

export async function createUnitAction(
  name: string,
  abbreviation: string,
  allowDecimal: boolean
) {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage');
    if (!name.trim() || !abbreviation.trim()) {
      return { ok: false, error: 'Unit name and abbreviation are required.' };
    }

    const supabase = createSupabaseServerClient();
    const { error } = await supabase.from('units').insert({
      tenant_id: ctx.tenantId,
      name: name.trim(),
      abbreviation: abbreviation.trim(),
      allow_decimal: allowDecimal,
    });
    if (error) return { ok: false, error: error.message };
    revalidatePath('/app/products');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error creating unit.' };
  }
}

export async function recordStockMovementAction(input: {
  productId: string;
  branchId: string;
  movementType: 'initial_stock' | 'adjustment_in' | 'adjustment_out' | 'transfer_out';
  quantity: number;
  reason: string;
  destinationBranchId?: string;
  idempotencyKey?: string;
}) {
  try {
    const requiredPerm =
      input.movementType === 'transfer_out' ? 'inventory.transfer' : 'inventory.adjust';
    const ctx = await requireWorkspacePermission(requiredPerm, {
      targetBranchId: input.branchId,
    });

    const parsed = StockMovementSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid stock adjustment.' };
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc('adjust_or_transfer_stock', {
      p_tenant_id: ctx.tenantId,
      p_branch_id: parsed.data.branchId,
      p_product_id: parsed.data.productId,
      p_movement_type: parsed.data.movementType,
      p_quantity: parsed.data.quantity,
      p_reason: parsed.data.reason,
      p_destination_branch_id: parsed.data.destinationBranchId || null,
      p_idempotency_key: parsed.data.idempotencyKey || null,
    });

    if (error) return { ok: false, error: error.message };

    revalidatePath('/app/inventory');
    revalidatePath('/app/products');
    revalidatePath('/app/pos');
    revalidatePath('/app/dashboard');
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Stock movement failed.' };
  }
}

export async function recordPhysicalStockCountAction(input: {
  branchId: string;
  productId: string;
  countedQuantity: number;
  notes?: string;
}) {
  try {
    const ctx = await requireWorkspacePermission('inventory.adjust', {
      targetBranchId: input.branchId,
    });
    if (input.countedQuantity < 0) {
      return { ok: false, error: 'Counted quantity cannot be negative.' };
    }

    const supabase = createSupabaseServerClient();
    const { data: bal } = await supabase
      .from('inventory_balances')
      .select('quantity_on_hand')
      .eq('tenant_id', ctx.tenantId)
      .eq('branch_id', input.branchId)
      .eq('product_id', input.productId)
      .maybeSingle();

    const expected = Number(bal?.quantity_on_hand || 0);
    const variance = Number((input.countedQuantity - expected).toFixed(3));

    const countNumber = `CNT-${Date.now().toString().slice(-6)}`;
    const { data: countDoc, error: countErr } = await supabase
      .from('stock_counts')
      .insert({
        tenant_id: ctx.tenantId,
        branch_id: input.branchId,
        count_number: countNumber,
        status: 'completed',
        notes: input.notes || null,
        counted_by: ctx.userId,
        approved_by: ctx.userId,
        completed_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (countErr || !countDoc) {
      return { ok: false, error: countErr?.message || 'Could not record stock count.' };
    }

    await supabase.from('stock_count_items').insert({
      tenant_id: ctx.tenantId,
      stock_count_id: countDoc.id,
      product_id: input.productId,
      expected_quantity: expected,
      counted_quantity: input.countedQuantity,
      reason: input.notes || 'Physical stock count',
    });

    if (variance !== 0) {
      const { error: adjErr } = await supabase.rpc('adjust_or_transfer_stock', {
        p_tenant_id: ctx.tenantId,
        p_branch_id: input.branchId,
        p_product_id: input.productId,
        p_movement_type: variance > 0 ? 'adjustment_in' : 'adjustment_out',
        p_quantity: Math.abs(variance),
        p_reason: `Stock Count ${countNumber} variance (${expected} → ${input.countedQuantity})`,
      });
      if (adjErr) return { ok: false, error: adjErr.message };
    }

    revalidatePath('/app/inventory');
    revalidatePath('/app/products');
    return { ok: true, countNumber, variance };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Stock count failed.' };
  }
}
