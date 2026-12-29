import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { PosTerminal, type PosProduct } from '@/components/modules/PosTerminal';

export default async function PosPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let products: PosProduct[] = [];
  let categories: { id: string; name: string }[] = [];
  let customers: { id: string; full_name: string; phone: string }[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [prodRes, balRes, catRes, custRes] = await Promise.all([
      supabase
        .from('products')
        .select(
          'id, name, sku, barcode, image_url, category_id, selling_price, standard_selling_price, recommended_selling_price, minimum_selling_price, last_selling_price, purchase_price'
        )
        .eq('tenant_id', ctx.tenantId)
        .eq('status', 'active')
        .order('name'),
      supabase
        .from('inventory_balances')
        .select('product_id, quantity_on_hand')
        .eq('tenant_id', ctx.tenantId)
        .eq('branch_id', ctx.activeBranch.id),
      supabase
        .from('categories')
        .select('id, name')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('name'),
      supabase
        .from('customers')
        .select('id, full_name, phone')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('full_name')
        .limit(200),
    ]);

    const balMap = new Map<string, number>();
    for (const b of balRes.data || []) {
      balMap.set(b.product_id, Number(b.quantity_on_hand || 0));
    }

    products = (prodRes.data || []).map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      image_url: p.image_url,
      category_id: p.category_id,
      selling_price: Number(p.selling_price || 0),
      standard_selling_price: Number(p.standard_selling_price || p.selling_price || 0),
      minimum_selling_price: Number(p.minimum_selling_price || 0),
      last_selling_price: Number(p.last_selling_price || 0),
      purchase_price: Number(p.purchase_price || 0),
      quantity_on_hand: balMap.get(p.id) || 0,
    }));

    categories = catRes.data || [];
    customers = custRes.data || [];
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.pos.title}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Laanta hadda: '
            : 'Active Register Branch: '}
          <strong>{ctx?.activeBranch.name || 'Main Branch'}</strong>
        </p>
      </div>

      <PosTerminal
        locale={locale}
        t={t}
        currency={ctx?.currency || 'USD'}
        branchId={ctx?.activeBranch.id || ''}
        branchName={ctx?.activeBranch.name || 'Main Branch'}
        tenantName={ctx?.tenantName || 'Ganacsi Pro'}
        taxEnabled={ctx?.settings.tax_enabled || false}
        defaultTaxRate={ctx?.settings.default_tax_rate || 0}
        enabledPaymentMethods={
          ctx?.settings.enabled_payment_methods || [
            'cash',
            'evc_plus',
            'zaad',
            'sahal',
            'bank_transfer',
          ]
        }
        products={products}
        categories={categories}
        initialCustomers={customers}
        canOverrideMinPrice={ctx?.permissions.has('sales.override_min_price') || false}
      />
    </div>
  );
}
