import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { PurchasesManager, type PurchaseOrderRow } from '@/components/modules/PurchasesManager';

export default async function PurchasesPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let suppliers: { id: string; name: string }[] = [];
  let products: { id: string; name: string; purchase_price: number }[] = [];
  let orders: PurchaseOrderRow[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [supRes, prodRes, poRes] = await Promise.all([
      supabase
        .from('suppliers')
        .select('id, name')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('name'),
      supabase
        .from('products')
        .select('id, name, purchase_price')
        .eq('tenant_id', ctx.tenantId)
        .eq('status', 'active')
        .order('name'),
      supabase
        .from('purchase_orders')
        .select(
          `
          id, po_number, supplier_invoice_number, status, total_amount, amount_paid, balance_due, created_at,
          suppliers(name),
          purchase_order_items(id, ordered_quantity, received_quantity, unit_cost, products(name))
        `
        )
        .eq('tenant_id', ctx.tenantId)
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    suppliers = supRes.data || [];
    products = (prodRes.data || []).map((p) => ({
      id: p.id,
      name: p.name,
      purchase_price: Number(p.purchase_price || 0),
    }));

    orders = (poRes.data || []).map((po) => {
      const sup = Array.isArray(po.suppliers) ? po.suppliers[0] : po.suppliers;
      return {
        id: po.id,
        po_number: po.po_number,
        supplier_name: sup?.name || '—',
        supplier_invoice_number: po.supplier_invoice_number,
        status: po.status,
        total_amount: Number(po.total_amount),
        amount_paid: Number(po.amount_paid),
        balance_due: Number(po.balance_due),
        created_at: po.created_at,
        items: (po.purchase_order_items || []).map(
          (it: {
            id: string;
            ordered_quantity: number;
            received_quantity: number;
            unit_cost: number;
            products: { name: string } | { name: string }[] | null;
          }) => {
            const p = Array.isArray(it.products) ? it.products[0] : it.products;
            return {
              id: it.id,
              product_name: p?.name || 'Product',
              ordered_quantity: Number(it.ordered_quantity),
              received_quantity: Number(it.received_quantity),
              unit_cost: Number(it.unit_cost),
            };
          }
        ),
      };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.purchases}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Abuur dalabka iibsiga, guddoon alaabta si kaydku u kordho, oo la soco qaansheegyada alaab-qeybiyeyaasha.'
            : 'Create purchase orders, record idempotent goods receipts into stock, and track supplier invoices.'}
        </p>
      </div>

      <PurchasesManager
        locale={locale}
        currency={ctx?.currency || 'USD'}
        activeBranchId={ctx?.activeBranch.id || ''}
        suppliers={suppliers}
        products={products}
        orders={orders}
      />
    </div>
  );
}
