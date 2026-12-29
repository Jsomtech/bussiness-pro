import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { formatCurrency, formatDate } from '@/lib/utils/format';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ReceiptAndReturnControls } from '@/components/modules/ReceiptAndReturnControls';

export default async function SaleReceiptDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';

  if (!isSupabaseConfigured()) {
    notFound();
  }

  const ctx = await getVerifiedWorkspaceContext();
  if (!ctx) notFound();

  const supabase = createSupabaseServerClient();
  const { data: sale } = await supabase
    .from('sales')
    .select(
      `
      *,
      customers(full_name, phone),
      branches(name, address, phone),
      profiles!sales_cashier_id_fkey(full_name),
      sale_items(*),
      payments(id, payment_method, amount, transaction_reference, direction)
    `
    )
    .eq('id', params.id)
    .eq('tenant_id', ctx.tenantId)
    .maybeSingle();

  if (!sale) notFound();

  const customer = Array.isArray(sale.customers) ? sale.customers[0] : sale.customers;
  const branch = Array.isArray(sale.branches) ? sale.branches[0] : sale.branches;
  const cashier = Array.isArray(sale.profiles) ? sale.profiles[0] : sale.profiles;
  const items = sale.sale_items || [];
  const payments = sale.payments || [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/app/sales"
          className="text-xs font-semibold text-brand-blue hover:underline"
        >
          ← {isSo ? 'Ku laabo Liiska Iibka' : 'Back to Sales & Invoices'}
        </Link>

        <ReceiptAndReturnControls
          locale={locale}
          saleId={sale.id}
          canRefund={ctx.permissions.has('sales.refund')}
          items={items}
        />
      </div>

      {/* Printable Official Receipt / Invoice */}
      <Card className="print-surface">
        <CardContent className="p-8 space-y-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row">
            <div>
              <p className="text-xl font-extrabold text-brand-navy">{ctx.tenantName}</p>
              <p className="text-xs text-slate-600">{branch?.name}</p>
              {branch?.address && (
                <p className="text-xs text-slate-500">{branch.address}</p>
              )}
              {branch?.phone && <p className="text-xs text-slate-500">{branch.phone}</p>}
            </div>

            <div className="text-left sm:text-right space-y-1">
              <Badge variant="navy">{t.receipt.officialReceipt}</Badge>
              <p className="text-lg font-mono font-bold text-brand-blue">
                {sale.invoice_number}
              </p>
              <p className="text-xs text-slate-500">
                {formatDate(sale.sold_at, locale, true)}
              </p>
              <p className="text-xs text-slate-600">
                {t.receipt.cashier}: {cashier?.full_name || 'Staff'}
              </p>
            </div>
          </div>

          <div className="flex justify-between rounded-lg bg-slate-50 px-4 py-3 text-xs">
            <div>
              <span className="text-slate-500">{t.receipt.customer}: </span>
              <strong className="text-brand-navy">
                {customer ? `${customer.full_name} (${customer.phone})` : t.pos.walkInCustomer}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">{t.common.status}: </span>
              <strong className="uppercase text-brand-navy">{sale.status}</strong>
            </div>
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left uppercase text-slate-500">
                <th className="py-2">{t.receipt.item}</th>
                <th className="py-2 text-right">{t.receipt.qty}</th>
                <th className="py-2 text-right">{t.receipt.price}</th>
                <th className="py-2 text-right">{t.receipt.total}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item: {
                id: string;
                product_name_snapshot: string;
                sku_snapshot: string;
                quantity: number;
                returned_quantity: number;
                unit_price: number;
                line_total: number;
              }) => (
                <tr key={item.id}>
                  <td className="py-2.5">
                    <p className="font-semibold text-brand-navy">
                      {item.product_name_snapshot}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {item.sku_snapshot}
                      {Number(item.returned_quantity) > 0 &&
                        ` (Returned: ${item.returned_quantity})`}
                    </p>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="py-2.5 text-right tabular-nums">
                    {formatCurrency(item.unit_price, sale.currency_code, locale)}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">
                    {formatCurrency(item.line_total, sale.currency_code, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-col items-end space-y-1.5 border-t border-slate-200 pt-4 text-xs">
            <div className="flex w-64 justify-between">
              <span className="text-slate-500">{t.pos.subtotal}</span>
              <span className="tabular-nums">
                {formatCurrency(sale.subtotal, sale.currency_code, locale)}
              </span>
            </div>
            {Number(sale.discount_amount) > 0 && (
              <div className="flex w-64 justify-between text-emerald-700">
                <span>{t.pos.discount}</span>
                <span className="tabular-nums">
                  -{formatCurrency(sale.discount_amount, sale.currency_code, locale)}
                </span>
              </div>
            )}
            {Number(sale.tax_amount) > 0 && (
              <div className="flex w-64 justify-between">
                <span>{t.pos.tax}</span>
                <span className="tabular-nums">
                  {formatCurrency(sale.tax_amount, sale.currency_code, locale)}
                </span>
              </div>
            )}
            <div className="flex w-64 justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-brand-navy">
              <span>{t.receipt.total}</span>
              <span className="tabular-nums">
                {formatCurrency(sale.total_amount, sale.currency_code, locale)}
              </span>
            </div>
            <div className="flex w-64 justify-between text-emerald-700 font-semibold">
              <span>{t.receipt.paid}</span>
              <span className="tabular-nums">
                {formatCurrency(sale.amount_paid, sale.currency_code, locale)}
              </span>
            </div>
            {Number(sale.balance_due) > 0 && (
              <div className="flex w-64 justify-between font-bold text-amber-700">
                <span>{t.receipt.balance}</span>
                <span className="tabular-nums">
                  {formatCurrency(sale.balance_due, sale.currency_code, locale)}
                </span>
              </div>
            )}
          </div>

          {payments.length > 0 && (
            <div className="border-t border-slate-100 pt-4 text-xs">
              <p className="font-semibold text-brand-navy mb-1.5">
                {isSo ? 'Diiwaanka Lacag-bixinta' : 'Payment Records'}
              </p>
              <div className="space-y-1 text-slate-600">
                {payments.map((p: {
                  id: string;
                  payment_method: string;
                  amount: number;
                  transaction_reference: string | null;
                  direction: string;
                }) => (
                  <div key={p.id} className="flex justify-between">
                    <span>
                      {t.paymentMethods[p.payment_method as keyof typeof t.paymentMethods] ||
                        p.payment_method}
                      {p.transaction_reference ? ` • Ref: ${p.transaction_reference}` : ''}
                      {p.direction === 'outbound' ? ' (Refund)' : ''}
                    </span>
                    <span className="tabular-nums font-medium">
                      {formatCurrency(p.amount, sale.currency_code, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-dashed border-slate-200 pt-4 text-center text-xs text-slate-500">
            <p>{ctx.settings.receipt_footer || t.receipt.thankYou}</p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              Ganacsi Pro by J-Som Tech
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
