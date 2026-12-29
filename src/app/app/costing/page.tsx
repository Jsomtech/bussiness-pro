import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import {
  CostingPricingHub,
  type CostingProductSummary,
} from '@/components/modules/CostingPricingHub';
import type { PricingMethod } from '@/lib/finance/costing';

export default async function CostingPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let products: CostingProductSummary[] = [];
  let suppliers: { id: string; name: string }[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [prodRes, supRes] = await Promise.all([
      supabase
        .from('products')
        .select('*')
        .eq('tenant_id', ctx.tenantId)
        .eq('status', 'active')
        .order('name'),
      supabase
        .from('suppliers')
        .select('id, name')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('name'),
    ]);

    products = (prodRes.data || []).map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      purchase_price: Number(p.purchase_price || 0),
      selling_price: Number(p.selling_price || 0),
      standard_selling_price: Number(p.standard_selling_price || p.selling_price || 0),
      recommended_selling_price: Number(p.recommended_selling_price || p.selling_price || 0),
      minimum_selling_price: Number(p.minimum_selling_price || 0),
      last_selling_price: Number(p.last_selling_price || 0),
      dozens_per_carton: Number(p.dozens_per_carton || 1),
      pieces_per_dozen: Number(p.pieces_per_dozen || 12),
      purchase_package_unit: p.purchase_package_unit || 'carton',
      selling_package_unit: p.selling_package_unit || 'dozen',
      pricing_method: (p.pricing_method as PricingMethod) || 'fixed_profit',
      desired_profit_value: Number(p.desired_profit_value || 0),
      latest_landed_cost_per_carton: Number(p.latest_landed_cost_per_carton || 0),
      latest_landed_cost_per_dozen: Number(p.latest_landed_cost_per_dozen || p.purchase_price || 0),
      latest_landed_cost_per_piece: Number(p.latest_landed_cost_per_piece || 0),
    }));

    suppliers = supRes.data || [];
  }

  return (
    <CostingPricingHub
      locale={locale}
      t={t}
      currency={ctx?.currency || 'USD'}
      activeBranchId={ctx?.activeBranch.id || ''}
      valuationMethod={ctx?.settings.inventory_valuation_method || 'weighted_average'}
      products={products}
      suppliers={suppliers}
    />
  );
}
