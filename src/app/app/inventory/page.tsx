import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { InventoryManager, type MovementRow } from '@/components/modules/InventoryManager';

export default async function InventoryPage() {
  const { locale } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let products: { id: string; name: string; sku: string; qty: number }[] = [];
  let movements: MovementRow[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    let movQuery = supabase
      .from('stock_movements')
      .select(
        `
        id, movement_type, quantity_delta, quantity_before, quantity_after,
        reason, created_at,
        products(name, sku),
        branches!stock_movements_branch_id_fkey(name)
      `
      )
      .eq('tenant_id', ctx.tenantId)
      .order('created_at', { ascending: false })
      .limit(150);

    if (ctx.selectedBranchFilterId) {
      movQuery = movQuery.eq('branch_id', ctx.selectedBranchFilterId);
    }

    const [prodRes, balRes, movRes] = await Promise.all([
      supabase
        .from('products')
        .select('id, name, sku')
        .eq('tenant_id', ctx.tenantId)
        .eq('status', 'active')
        .order('name'),
      supabase
        .from('inventory_balances')
        .select('product_id, quantity_on_hand')
        .eq('tenant_id', ctx.tenantId)
        .eq('branch_id', ctx.activeBranch.id),
      movQuery,
    ]);

    const balMap = new Map<string, number>();
    for (const b of balRes.data || []) {
      balMap.set(b.product_id, Number(b.quantity_on_hand || 0));
    }

    products = (prodRes.data || []).map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      qty: balMap.get(p.id) || 0,
    }));

    movements = (movRes.data || []).map((m) => {
      const prod = Array.isArray(m.products) ? m.products[0] : m.products;
      const br = Array.isArray(m.branches) ? m.branches[0] : m.branches;
      return {
        id: m.id,
        product_name: prod?.name || '—',
        sku: prod?.sku || '',
        branch_name: br?.name || '—',
        movement_type: m.movement_type,
        quantity_delta: Number(m.quantity_delta),
        quantity_before: Number(m.quantity_before),
        quantity_after: Number(m.quantity_after),
        reason: m.reason,
        created_at: m.created_at,
      };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {locale === 'so'
            ? 'Maamulka & Diiwaanka Kaydka Alaabta'
            : 'Inventory Control & Stock Movement Ledger'}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'La soco alaab kasta oo soo gasha, baxda, la tiriyo, ama loo wareejiyo laamaha.'
            : 'Track every stock addition, adjustment, physical count, and inter-branch transfer.'}
        </p>
      </div>

      <InventoryManager
        locale={locale}
        activeBranchId={ctx?.activeBranch.id || ''}
        branches={ctx?.authorizedBranches || []}
        products={products}
        movements={movements}
      />
    </div>
  );
}
