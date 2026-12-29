import { NextResponse, type NextRequest } from 'next/server';
import { requireWorkspacePermission } from '@/lib/auth/context';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  generateBulkProductExport,
  type ExportableProductRow,
} from '@/lib/import-export/exporter';
import type { SupportedBulkFormat } from '@/lib/import-export/spec';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireWorkspacePermission('inventory.view');
    const { searchParams } = new URL(request.url);

    const fmtParam = (searchParams.get('format') || 'xlsx').toLowerCase();
    const format: SupportedBulkFormat =
      fmtParam === 'csv' || fmtParam === 'docx' ? fmtParam : 'xlsx';

    const categoryId = searchParams.get('categoryId') || 'all';
    const supplierId = searchParams.get('supplierId') || 'all';
    const stockStatus = searchParams.get('stockStatus') || 'all';
    const productStatus = searchParams.get('productStatus') || 'all';
    const branchIdParam = searchParams.get('branchId') || '';
    const purchaseDateFrom = searchParams.get('from') || '';
    const purchaseDateTo = searchParams.get('to') || '';

    // Verify requested branch belongs to authorized branches
    const targetBranchId =
      branchIdParam && branchIdParam !== 'all'
        ? ctx.authorizedBranches.some((b) => b.id === branchIdParam)
          ? branchIdParam
          : ctx.activeBranch.id
        : ctx.selectedBranchFilterId;

    const supabase = createSupabaseServerClient();

    let prodQuery = supabase
      .from('products')
      .select(
        `
        id, name, sku, barcode, status, currency_code,
        purchase_price, selling_price, minimum_stock_level,
        dozens_per_carton, pieces_per_dozen,
        pricing_method, desired_profit_value,
        recommended_selling_price, minimum_selling_price, last_selling_price,
        latest_landed_cost_per_carton, latest_landed_cost_per_dozen, latest_landed_cost_per_piece,
        created_at,
        category_id, categories(name),
        supplier_id, suppliers(name)
      `
      )
      .eq('tenant_id', ctx.tenantId)
      .order('name', { ascending: true });

    if (categoryId !== 'all') prodQuery = prodQuery.eq('category_id', categoryId);
    if (supplierId !== 'all') prodQuery = prodQuery.eq('supplier_id', supplierId);
    if (productStatus !== 'all') prodQuery = prodQuery.eq('status', productStatus);

    let balQuery = supabase
      .from('inventory_balances')
      .select('product_id, quantity_on_hand')
      .eq('tenant_id', ctx.tenantId);
    if (targetBranchId) balQuery = balQuery.eq('branch_id', targetBranchId);

    const [prodRes, balRes, batchRes] = await Promise.all([
      prodQuery,
      balQuery,
      purchaseDateFrom || purchaseDateTo
        ? supabase
            .from('product_cost_batches')
            .select('product_id, purchase_date')
            .eq('tenant_id', ctx.tenantId)
        : Promise.resolve({ data: null }),
    ]);

    const qtyByProd = new Map<string, number>();
    for (const b of balRes.data || []) {
      qtyByProd.set(b.product_id, (qtyByProd.get(b.product_id) || 0) + Number(b.quantity_on_hand || 0));
    }

    let matchingBatchProductIds: Set<string> | null = null;
    if (purchaseDateFrom || purchaseDateTo) {
      matchingBatchProductIds = new Set<string>();
      for (const batch of batchRes.data || []) {
        const d = String(batch.purchase_date || '');
        if (purchaseDateFrom && d < purchaseDateFrom) continue;
        if (purchaseDateTo && d > purchaseDateTo) continue;
        matchingBatchProductIds.add(batch.product_id);
      }
    }

    const rows: ExportableProductRow[] = [];
    for (const p of prodRes.data || []) {
      if (matchingBatchProductIds && !matchingBatchProductIds.has(p.id)) continue;

      const qty = qtyByProd.get(p.id) || 0;
      const minLvl = Number(p.minimum_stock_level || 5);
      if (stockStatus === 'low_stock' && !(qty > 0 && qty <= minLvl)) continue;
      if (stockStatus === 'out_of_stock' && qty > 0) continue;
      if (stockStatus === 'in_stock' && qty <= 0) continue;

      const cat = Array.isArray(p.categories) ? p.categories[0] : p.categories;
      const sup = Array.isArray(p.suppliers) ? p.suppliers[0] : p.suppliers;

      const dozensPerCarton = Number(p.dozens_per_carton || 1);
      const piecesPerDozen = Number(p.pieces_per_dozen || 12);
      const costDozen = Number(p.latest_landed_cost_per_dozen || p.purchase_price || 0);
      const costCarton = Number(
        p.latest_landed_cost_per_carton || Number((costDozen * dozensPerCarton).toFixed(4))
      );
      const costPiece = Number(
        p.latest_landed_cost_per_piece || Number((costDozen / piecesPerDozen).toFixed(4))
      );

      rows.push({
        name: p.name,
        sku: p.sku,
        barcode: p.barcode || '',
        category: cat?.name || '',
        supplier: sup?.name || '',
        status: p.status,
        quantityOnHand: qty,
        dozensPerCarton,
        piecesPerDozen,
        costPerCarton: costCarton,
        costPerDozen: costDozen,
        costPerPiece: costPiece,
        pricingMethod: p.pricing_method || 'fixed_profit',
        desiredProfit: Number(p.desired_profit_value || 0),
        sellingPrice: Number(p.selling_price || 0),
        recommendedSellingPrice: Number(p.recommended_selling_price || p.selling_price || 0),
        minimumSellingPrice: Number(p.minimum_selling_price || 0),
        lastSellingPrice: Number(p.last_selling_price || p.minimum_selling_price || 0),
        currency: p.currency_code || ctx.currency,
      });
    }

    const exported = await generateBulkProductExport({
      tenantName: ctx.tenantName,
      format,
      rows,
    });

    const filename = `Ganacsi_Pro_Products_${ctx.tenantSlug}_${new Date().toISOString().slice(0, 10)}.${exported.extension}`;

    return new NextResponse(new Uint8Array(exported.buffer), {
      status: 200,
      headers: {
        'Content-Type': exported.contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Export failed.' },
      { status: 403 }
    );
  }
}
