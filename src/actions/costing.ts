'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { requireWorkspacePermission } from '@/lib/auth/context';
import {
  allocateBatchAdditionalCosts,
  calculateLandedCost,
  calculateSmartPricing,
  round2,
  type PricingMethod,
} from '@/lib/finance/costing';
import type { SupportedBulkFormat } from '@/lib/import-export/spec';
import type { ValidatedImportRow } from '@/lib/import-export/parser';

export interface LandedCostPurchaseLineInput {
  productId: string;
  purchasePackageUnit?: string;
  sellingPackageUnit?: string;
  cartonsPurchased: number;
  purchasePricePerCarton: number;
  loadingFeePerCarton: number;
  dozensPerCarton: number;
  piecesPerDozen: number;
  manualAdditionalCost?: number;
  pricingMethod: PricingMethod;
  desiredProfitValue: number;
  manualSellingPrice?: number;
  minimumSellingPrice?: number;
  lastSellingPrice?: number;
  recommendedSellingPrice?: number;
}

export async function recordLandedCostPurchaseAction(input: {
  branchId: string;
  supplierId?: string | null;
  purchaseDate: string;
  referenceNumber?: string;
  currency: string;
  allocationMethod: 'equal_per_carton' | 'proportional_by_value' | 'manual';
  sharedTransportationCost: number;
  sharedShippingCost: number;
  sharedCustomsCost: number;
  sharedWarehouseCost: number;
  sharedOtherCost: number;
  notes?: string;
  idempotencyKey: string;
  items: LandedCostPurchaseLineInput[];
}): Promise<{
  ok: boolean;
  error?: string;
  batchReference?: string;
  totalLandedCost?: number;
  idempotentReplay?: boolean;
}> {
  try {
    const ctx = await requireWorkspacePermission('purchases.manage', {
      targetBranchId: input.branchId,
    });

    if (!input.items || input.items.length === 0) {
      return { ok: false, error: 'Add at least one product line to record a purchase.' };
    }

    const totalSharedExpenses = round2(
      Math.max(0, Number(input.sharedTransportationCost) || 0) +
        Math.max(0, Number(input.sharedShippingCost) || 0) +
        Math.max(0, Number(input.sharedCustomsCost) || 0) +
        Math.max(0, Number(input.sharedWarehouseCost) || 0) +
        Math.max(0, Number(input.sharedOtherCost) || 0)
    );

    const alloc = allocateBatchAdditionalCosts({
      items: input.items.map((it) => ({
        id: it.productId,
        cartons: it.cartonsPurchased,
        purchasePricePerCarton: it.purchasePricePerCarton,
        manualAmount: it.manualAdditionalCost,
      })),
      totalExpense: totalSharedExpenses,
      method: input.allocationMethod,
    });

    if (!alloc.ok) {
      return { ok: false, error: alloc.error || 'Cost allocation error.' };
    }

    const allocById = new Map(alloc.allocations.map((a) => [a.id, a]));

    // Authoritative server-side recalculation per product line
    const rpcItems = input.items.map((it) => {
      const share = allocById.get(it.productId)?.sharePercent ?? 0;
      const ratio = totalSharedExpenses > 0 ? share / 100 : 0;

      const transport =
        input.allocationMethod === 'manual'
          ? 0
          : round2((Number(input.sharedTransportationCost) || 0) * ratio);
      const shipping =
        input.allocationMethod === 'manual'
          ? 0
          : round2((Number(input.sharedShippingCost) || 0) * ratio);
      const customs =
        input.allocationMethod === 'manual'
          ? 0
          : round2((Number(input.sharedCustomsCost) || 0) * ratio);
      const warehouse =
        input.allocationMethod === 'manual'
          ? 0
          : round2((Number(input.sharedWarehouseCost) || 0) * ratio);

      const allocatedTotal = allocById.get(it.productId)?.allocatedAmount ?? 0;
      const other =
        input.allocationMethod === 'manual'
          ? allocatedTotal
          : round2(Math.max(0, allocatedTotal - (transport + shipping + customs + warehouse)));

      const landed = calculateLandedCost({
        cartonsPurchased: it.cartonsPurchased,
        purchasePricePerCarton: it.purchasePricePerCarton,
        loadingFeePerCarton: it.loadingFeePerCarton,
        transportationCost: transport,
        shippingCost: shipping,
        customsCost: customs,
        warehouseHandlingCost: warehouse,
        otherAdditionalCost: other,
        dozensPerCarton: it.dozensPerCarton,
        piecesPerDozen: it.piecesPerDozen,
      });

      const pricing = calculateSmartPricing({
        unitCost: landed.costPerDozen,
        pricingMethod: it.pricingMethod,
        desiredProfitValue: it.desiredProfitValue,
        manualSellingPrice: it.manualSellingPrice,
        dozensPerCarton: landed.dozensPerCarton,
        totalSellingUnits: landed.totalDozens,
        customMinimumSellingPrice: it.minimumSellingPrice,
        customLastSellingPrice: it.lastSellingPrice,
        customRecommendedPrice: it.recommendedSellingPrice,
      });

      if (pricing.minimumSellingPrice > pricing.sellingPrice) {
        throw new Error(
          `Minimum selling price (${pricing.minimumSellingPrice}) cannot exceed selling price (${pricing.sellingPrice}).`
        );
      }

      return {
        product_id: it.productId,
        purchase_package_unit: it.purchasePackageUnit || 'carton',
        selling_package_unit: it.sellingPackageUnit || 'dozen',
        cartons_purchased: landed.cartonsPurchased,
        dozens_per_carton: landed.dozensPerCarton,
        pieces_per_dozen: landed.piecesPerDozen,
        purchase_price_per_carton: it.purchasePricePerCarton,
        loading_fee_per_carton: it.loadingFeePerCarton,
        transportation_cost: transport,
        shipping_cost: shipping,
        customs_cost: customs,
        warehouse_handling_cost: warehouse,
        other_additional_cost: other,
        selling_price: pricing.sellingPrice,
        recommended_selling_price: pricing.recommendedSellingPrice,
        minimum_selling_price: pricing.minimumSellingPrice,
        last_selling_price: pricing.lastSellingPrice,
      };
    });

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.rpc('record_landed_cost_purchase', {
      p_tenant_id: ctx.tenantId,
      p_branch_id: input.branchId,
      p_supplier_id: input.supplierId || null,
      p_purchase_date: input.purchaseDate,
      p_reference_number: input.referenceNumber || null,
      p_currency: (input.currency || ctx.currency).toUpperCase().slice(0, 3),
      p_allocation_method: input.allocationMethod,
      p_items: rpcItems,
      p_notes: input.notes || null,
      p_idempotency_key: input.idempotencyKey,
    });

    if (error) return { ok: false, error: error.message };

    revalidatePath('/app/costing');
    revalidatePath('/app/products');
    revalidatePath('/app/inventory');
    revalidatePath('/app/purchases');
    revalidatePath('/app/suppliers');
    revalidatePath('/app/pos');
    revalidatePath('/app/dashboard');

    return {
      ok: true,
      batchReference: data?.batch_reference,
      totalLandedCost: Number(data?.total_landed_cost || 0),
      idempotentReplay: Boolean(data?.idempotent_replay),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to record landed-cost purchase.',
    };
  }
}

export async function updateProductSmartPricingAction(input: {
  productId: string;
  purchasePackageUnit: string;
  sellingPackageUnit: string;
  dozensPerCarton: number;
  piecesPerDozen: number;
  unitCost: number;
  pricingMethod: PricingMethod;
  desiredProfitValue: number;
  manualSellingPrice?: number;
  recommendedSellingPrice?: number;
  minimumSellingPrice: number;
  lastSellingPrice: number;
}) {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage');
    const pricing = calculateSmartPricing({
      unitCost: input.unitCost,
      pricingMethod: input.pricingMethod,
      desiredProfitValue: input.desiredProfitValue,
      manualSellingPrice: input.manualSellingPrice,
      dozensPerCarton: input.dozensPerCarton,
      customRecommendedPrice: input.recommendedSellingPrice,
      customMinimumSellingPrice: input.minimumSellingPrice,
      customLastSellingPrice: input.lastSellingPrice,
    });

    if (pricing.minimumSellingPrice > pricing.sellingPrice) {
      return {
        ok: false,
        error: 'Minimum selling price cannot be greater than the standard selling price.',
      };
    }

    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from('products')
      .update({
        purchase_package_unit: input.purchasePackageUnit || 'carton',
        selling_package_unit: input.sellingPackageUnit || 'dozen',
        dozens_per_carton: Math.max(0.0001, input.dozensPerCarton),
        pieces_per_dozen: Math.max(0.0001, input.piecesPerDozen),
        pricing_method: pricing.pricingMethod,
        desired_profit_value: input.desiredProfitValue,
        selling_price: pricing.sellingPrice,
        standard_selling_price: pricing.standardSellingPrice,
        recommended_selling_price: pricing.recommendedSellingPrice,
        minimum_selling_price: pricing.minimumSellingPrice,
        last_selling_price: pricing.lastSellingPrice,
      })
      .eq('id', input.productId)
      .eq('tenant_id', ctx.tenantId);

    if (error) return { ok: false, error: error.message };

    await supabase.from('audit_logs').insert({
      tenant_id: ctx.tenantId,
      actor_user_id: ctx.userId,
      actor_role: ctx.roleCode,
      action: 'product.smart_pricing_updated',
      entity_type: 'products',
      entity_id: input.productId,
      metadata: {
        selling_price: pricing.sellingPrice,
        minimum_selling_price: pricing.minimumSellingPrice,
        last_selling_price: pricing.lastSellingPrice,
        pricing_method: pricing.pricingMethod,
      },
    });

    revalidatePath('/app/costing');
    revalidatePath('/app/products');
    revalidatePath('/app/pos');
    return { ok: true, pricing };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update smart pricing.',
    };
  }
}

export async function updateInventoryValuationMethodAction(
  method: 'weighted_average' | 'fifo'
) {
  try {
    const ctx = await requireWorkspacePermission('settings.manage');
    const supabase = createSupabaseServerClient();

    const { error } = await supabase
      .from('tenant_settings')
      .update({ inventory_valuation_method: method })
      .eq('tenant_id', ctx.tenantId);

    if (error) return { ok: false, error: error.message };
    revalidatePath('/app/costing');
    revalidatePath('/app/settings');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Update failed.' };
  }
}

export async function confirmBulkProductImportAction(input: {
  branchId: string;
  fileName: string;
  fileFormat: SupportedBulkFormat;
  idempotencyKey: string;
  rows: ValidatedImportRow[];
}): Promise<{
  ok: boolean;
  error?: string;
  importedCount?: number;
  skippedCount?: number;
  errorCount?: number;
  idempotentReplay?: boolean;
  rowResults?: { sku: string; productName: string; outcome: 'imported' | 'skipped' | 'error'; detail: string }[];
}> {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage', {
      targetBranchId: input.branchId,
    });

    const supabase = createSupabaseServerClient();

    // Idempotency guard against accidental double-click / duplicate stock import
    const { data: existingJob } = await supabase
      .from('product_import_jobs')
      .select('id, imported_count, skipped_count, error_count')
      .eq('tenant_id', ctx.tenantId)
      .eq('idempotency_key', input.idempotencyKey)
      .maybeSingle();

    if (existingJob) {
      return {
        ok: true,
        importedCount: Number(existingJob.imported_count),
        skippedCount: Number(existingJob.skipped_count),
        errorCount: Number(existingJob.error_count),
        idempotentReplay: true,
      };
    }

    // Load current categories, suppliers, and existing SKUs for strict tenant matching
    const [catRes, supRes, prodRes] = await Promise.all([
      supabase.from('categories').select('id, name').eq('tenant_id', ctx.tenantId),
      supabase.from('suppliers').select('id, name').eq('tenant_id', ctx.tenantId),
      supabase.from('products').select('sku').eq('tenant_id', ctx.tenantId),
    ]);

    const catByName = new Map<string, string>(
      (catRes.data || []).map((c: { id: string; name: string }) => [c.name.toLowerCase(), c.id])
    );
    const supByName = new Map<string, string>(
      (supRes.data || []).map((s: { id: string; name: string }) => [s.name.toLowerCase(), s.id])
    );
    const existingSkus = new Set<string>(
      (prodRes.data || []).map((p: { sku: string }) => String(p.sku || '').toUpperCase())
    );

    let importedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    const rowResults: {
      sku: string;
      productName: string;
      outcome: 'imported' | 'skipped' | 'error';
      detail: string;
    }[] = [];

    for (const row of input.rows) {
      if (row.status === 'error' || row.errors.length > 0) {
        errorCount++;
        rowResults.push({
          sku: row.sku,
          productName: row.productName,
          outcome: 'error',
          detail: row.errors.join('; '),
        });
        continue;
      }

      const skuKey = row.sku.trim().toUpperCase();
      if (!skuKey || existingSkus.has(skuKey)) {
        skippedCount++;
        rowResults.push({
          sku: row.sku,
          productName: row.productName,
          outcome: 'skipped',
          detail: 'Duplicate SKU already exists in workspace catalog.',
        });
        continue;
      }

      // Resolve or create category cleanly
      let categoryId: string | null = null;
      if (row.category.trim()) {
        const key = row.category.trim().toLowerCase();
        if (catByName.has(key)) {
          categoryId = catByName.get(key)!;
        } else {
          const { data: newCat } = await supabase
            .from('categories')
            .insert({ tenant_id: ctx.tenantId, name: row.category.trim() })
            .select('id')
            .single();
          if (newCat?.id) {
            categoryId = newCat.id;
            catByName.set(key, newCat.id);
          }
        }
      }

      // Resolve or create supplier cleanly
      let supplierId: string | null = null;
      if (row.supplier.trim()) {
        const key = row.supplier.trim().toLowerCase();
        if (supByName.has(key)) {
          supplierId = supByName.get(key)!;
        } else {
          const { data: newSup } = await supabase
            .from('suppliers')
            .insert({
              tenant_id: ctx.tenantId,
              name: row.supplier.trim(),
              phone: '—',
              currency_code: row.currency || ctx.currency,
            })
            .select('id')
            .single();
          if (newSup?.id) {
            supplierId = newSup.id;
            supByName.set(key, newSup.id);
          }
        }
      }

      // Re-run authoritative server recalculation before persisting
      const landed = calculateLandedCost({
        cartonsPurchased: row.cartonsPurchased,
        purchasePricePerCarton: row.purchasePricePerCarton,
        loadingFeePerCarton: row.loadingFeePerCarton,
        otherAdditionalCost: row.additionalCosts,
        dozensPerCarton: row.dozensPerCarton,
        piecesPerDozen: row.piecesPerDozen,
      });

      const pricing = calculateSmartPricing({
        unitCost: landed.costPerDozen,
        pricingMethod: row.profitType,
        desiredProfitValue: row.desiredProfit,
        manualSellingPrice: row.sellingPrice,
        dozensPerCarton: landed.dozensPerCarton,
        totalSellingUnits: landed.totalDozens,
        customMinimumSellingPrice: row.minimumSellingPrice,
      });

      const { data: createdProduct, error: createErr } = await supabase
        .from('products')
        .insert({
          tenant_id: ctx.tenantId,
          category_id: categoryId,
          supplier_id: supplierId,
          name: row.productName.trim(),
          sku: row.sku.trim(),
          barcode: row.barcode.trim() || null,
          currency_code: row.currency || ctx.currency,
          purchase_price: round2(landed.costPerDozen),
          selling_price: pricing.sellingPrice,
          standard_selling_price: pricing.standardSellingPrice,
          recommended_selling_price: pricing.recommendedSellingPrice,
          minimum_selling_price: pricing.minimumSellingPrice,
          last_selling_price: pricing.lastSellingPrice,
          pricing_method: pricing.pricingMethod,
          desired_profit_value: row.desiredProfit,
          dozens_per_carton: landed.dozensPerCarton,
          pieces_per_dozen: landed.piecesPerDozen,
          latest_landed_cost_per_carton: landed.costPerCarton,
          latest_landed_cost_per_dozen: landed.costPerDozen,
          latest_landed_cost_per_piece: landed.costPerPiece,
          minimum_stock_level: 5,
          status: 'active',
          created_by: ctx.userId,
        })
        .select('id')
        .single();

      if (createErr || !createdProduct) {
        errorCount++;
        rowResults.push({
          sku: row.sku,
          productName: row.productName,
          outcome: 'error',
          detail: createErr?.message || 'Database insert error.',
        });
        continue;
      }

      existingSkus.add(skuKey);

      // Record opening cost batch + stock movement via atomic RPC
      await supabase.rpc('record_landed_cost_purchase', {
        p_tenant_id: ctx.tenantId,
        p_branch_id: input.branchId,
        p_supplier_id: supplierId,
        p_purchase_date: new Date().toISOString().slice(0, 10),
        p_reference_number: `IMP-${input.idempotencyKey.slice(-6).toUpperCase()}`,
        p_currency: row.currency || ctx.currency,
        p_allocation_method: 'per_carton',
        p_items: [
          {
            product_id: createdProduct.id,
            cartons_purchased: landed.cartonsPurchased,
            dozens_per_carton: landed.dozensPerCarton,
            pieces_per_dozen: landed.piecesPerDozen,
            purchase_price_per_carton: row.purchasePricePerCarton,
            loading_fee_per_carton: row.loadingFeePerCarton,
            other_additional_cost: row.additionalCosts,
            selling_price: pricing.sellingPrice,
            recommended_selling_price: pricing.recommendedSellingPrice,
            minimum_selling_price: pricing.minimumSellingPrice,
            last_selling_price: pricing.lastSellingPrice,
          },
        ],
        p_notes: `Bulk import from ${input.fileName}`,
        p_idempotency_key: `${input.idempotencyKey}-${createdProduct.id}`,
      });

      importedCount++;
      rowResults.push({
        sku: row.sku,
        productName: row.productName,
        outcome: 'imported',
        detail: `${landed.totalDozens} units @ cost ${landed.costPerDozen} / sell ${pricing.sellingPrice}`,
      });
    }

    await supabase.from('product_import_jobs').insert({
      tenant_id: ctx.tenantId,
      branch_id: input.branchId,
      file_name: input.fileName,
      file_format: input.fileFormat,
      total_rows: input.rows.length,
      imported_count: importedCount,
      skipped_count: skippedCount,
      error_count: errorCount,
      status: errorCount === 0 ? 'completed' : importedCount > 0 ? 'partial' : 'failed',
      idempotency_key: input.idempotencyKey,
      imported_by: ctx.userId,
    });

    await supabase.from('audit_logs').insert({
      tenant_id: ctx.tenantId,
      branch_id: input.branchId,
      actor_user_id: ctx.userId,
      actor_role: ctx.roleCode,
      action: 'products.bulk_imported',
      entity_type: 'product_import_jobs',
      metadata: { fileName: input.fileName, importedCount, skippedCount, errorCount },
    });

    revalidatePath('/app/products');
    revalidatePath('/app/inventory');
    revalidatePath('/app/costing');
    revalidatePath('/app/pos');
    revalidatePath('/app/dashboard');

    return {
      ok: true,
      importedCount,
      skippedCount,
      errorCount,
      idempotentReplay: false,
      rowResults,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Bulk import confirmation failed.',
    };
  }
}
