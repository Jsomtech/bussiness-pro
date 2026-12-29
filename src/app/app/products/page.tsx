import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { ProductsManager, type ProductListItem } from '@/components/modules/ProductsManager';

export default async function ProductsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let products: ProductListItem[] = [];
  let categories: { id: string; name: string }[] = [];
  let units: { id: string; name: string; abbreviation: string }[] = [];
  let suppliers: { id: string; name: string }[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [prodRes, balRes, catRes, unitRes, supRes] = await Promise.all([
      supabase
        .from('products')
        .select(
          `
          id, name, sku, barcode, description,
          category_id, categories(name),
          unit_id, units(abbreviation),
          supplier_id, suppliers(name),
          purchase_price, selling_price, minimum_selling_price, last_selling_price,
          dozens_per_carton, pieces_per_dozen, pricing_method, desired_profit_value,
          minimum_stock_level, status
        `
        )
        .eq('tenant_id', ctx.tenantId)
        .order('name', { ascending: true }),
      ctx.selectedBranchFilterId
        ? supabase
            .from('inventory_balances')
            .select('product_id, quantity_on_hand')
            .eq('tenant_id', ctx.tenantId)
            .eq('branch_id', ctx.selectedBranchFilterId)
        : supabase
            .from('inventory_balances')
            .select('product_id, quantity_on_hand')
            .eq('tenant_id', ctx.tenantId),
      supabase
        .from('categories')
        .select('id, name')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('name'),
      supabase
        .from('units')
        .select('id, name, abbreviation')
        .eq('tenant_id', ctx.tenantId)
        .order('name'),
      supabase
        .from('suppliers')
        .select('id, name')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('name'),
    ]);

    const qtyByProduct = new Map<string, number>();
    for (const b of balRes.data || []) {
      qtyByProduct.set(
        b.product_id,
        (qtyByProduct.get(b.product_id) || 0) + Number(b.quantity_on_hand || 0)
      );
    }

    products = (prodRes.data || []).map((p) => {
      const cat = Array.isArray(p.categories) ? p.categories[0] : p.categories;
      const unit = Array.isArray(p.units) ? p.units[0] : p.units;
      const sup = Array.isArray(p.suppliers) ? p.suppliers[0] : p.suppliers;
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        description: p.description,
        category_id: p.category_id,
        category_name: cat?.name || null,
        unit_id: p.unit_id,
        unit_abbr: unit?.abbreviation || null,
        supplier_id: p.supplier_id,
        supplier_name: sup?.name || null,
        purchase_price: Number(p.purchase_price || 0),
        selling_price: Number(p.selling_price || 0),
        minimum_selling_price: Number(p.minimum_selling_price || 0),
        last_selling_price: Number(p.last_selling_price || 0),
        dozens_per_carton: Number(p.dozens_per_carton || 1),
        pieces_per_dozen: Number(p.pieces_per_dozen || 12),
        minimum_stock_level: Number(p.minimum_stock_level || 0),
        quantity_on_hand: qtyByProduct.get(p.id) || 0,
        status: p.status,
      };
    });

    categories = catRes.data || [];
    units = unitRes.data || [];
    suppliers = supRes.data || [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.products}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Maamul alaabta, qiimaha iibsiga iyo iibinta, barcode-ka, iyo qaybaha.'
            : 'Manage catalog SKUs, cost & selling prices, reorder levels, categories, and units.'}
        </p>
      </div>

      <ProductsManager
        locale={locale}
        currency={ctx?.currency || 'USD'}
        activeBranchId={ctx?.activeBranch.id || ''}
        products={products}
        categories={categories}
        units={units}
        suppliers={suppliers}
      />
    </div>
  );
}
