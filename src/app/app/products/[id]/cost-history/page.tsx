import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { formatCurrency, formatNumber } from '@/lib/utils/format';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  CostHistoryChart,
  type CostHistoryChartPoint,
} from '@/components/charts/CostHistoryChart';

export default async function ProductCostHistoryPage({
  params,
}: {
  params: { id: string };
}) {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';
  if (!isSupabaseConfigured()) notFound();

  const ctx = await getVerifiedWorkspaceContext();
  if (!ctx) notFound();

  const supabase = createSupabaseServerClient();
  const [prodRes, batchRes] = await Promise.all([
    supabase
      .from('products')
      .select('*')
      .eq('id', params.id)
      .eq('tenant_id', ctx.tenantId)
      .maybeSingle(),
    supabase
      .from('product_cost_batches')
      .select('*, suppliers(name), branches(name)')
      .eq('product_id', params.id)
      .eq('tenant_id', ctx.tenantId)
      .order('purchase_date', { ascending: false }),
  ]);

  if (!prodRes.data) notFound();
  const product = prodRes.data;
  const batches = batchRes.data || [];

  const chartData: CostHistoryChartPoint[] = [...batches]
    .reverse()
    .map((b) => ({
      date: `${b.purchase_date} (${b.batch_reference})`,
      costPerDozen: Number(b.cost_per_dozen || 0),
      sellingPrice: Number(b.selling_price_snapshot || product.selling_price || 0),
      costPerCarton: Number(b.cost_per_carton || 0),
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/app/products"
            className="text-xs font-semibold text-brand-blue hover:underline"
          >
            ← {isSo ? 'Ku laabo Alaabta' : 'Back to Products'}
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold text-brand-navy">
            {t.costing.costHistory} — {product.name}
          </h1>
          <p className="text-xs text-slate-500">
            SKU: {product.sku} • Valuation Method:{' '}
            <strong className="uppercase">{ctx.settings.inventory_valuation_method}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="navy">
            Current Sell: {formatCurrency(product.selling_price, ctx.currency, locale)}
          </Badge>
          <Badge variant="warning">
            Min Lock:{' '}
            {formatCurrency(
              Math.max(
                Number(product.minimum_selling_price || 0),
                Number(product.last_selling_price || 0)
              ),
              ctx.currency,
              locale
            )}
          </Badge>
        </div>
      </div>

      {/* Cost Trend Over Time Chart */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isSo
              ? 'Isbeddelka Qiimaha Iibsiga & Iibinta Muddo Kadib'
              : 'Purchase Landed Cost vs Selling Price Over Time'}
          </CardTitle>
          <CardDescription>
            {isSo
              ? 'Dufcad kasta (Batch) si gaar ah ayaa loo keydiyaa iyadoon la tirtirin taariikhdii hore.'
              : 'Historical batch landed costs are preserved permanently so owners can track inflation and adjust pricing.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CostHistoryChart data={chartData} emptyLabel={t.common.noData} />
        </CardContent>
      </Card>

      {/* Historical Batches Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date / Batch Ref</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Cartons</TableHead>
                <TableHead>Purchase / Ctn</TableHead>
                <TableHead>Loading / Ctn</TableHead>
                <TableHead>Additional Costs</TableHead>
                <TableHead>Cost / Dozen</TableHead>
                <TableHead>Cost / Piece</TableHead>
                <TableHead>Selling Price</TableHead>
                <TableHead>FIFO Rem. Qty</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {batches.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-xs text-slate-400">
                    {isSo
                      ? 'Weli dufcad iibsi looma diiwaangelin alaabtan. Tag "Xisaabiyaha Qiimaha" si aad u diiwaangeliso iibsi.'
                      : 'No landed-cost purchase batches recorded for this product yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                batches.map((b) => {
                  const sup = Array.isArray(b.suppliers) ? b.suppliers[0] : b.suppliers;
                  const extra =
                    Number(b.transportation_cost || 0) +
                    Number(b.shipping_cost || 0) +
                    Number(b.customs_cost || 0) +
                    Number(b.warehouse_handling_cost || 0) +
                    Number(b.other_additional_cost || 0);
                  return (
                    <TableRow key={b.id}>
                      <TableCell className="text-xs">
                        <p className="font-bold text-brand-navy">{b.purchase_date}</p>
                        <p className="font-mono text-[11px] text-slate-400">{b.batch_reference}</p>
                      </TableCell>
                      <TableCell className="text-xs">{sup?.name || '—'}</TableCell>
                      <TableCell className="tabular-nums text-xs">
                        {formatNumber(b.cartons_purchased, locale)}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">
                        {formatCurrency(b.purchase_price_per_carton, b.currency_code, locale)}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">
                        {formatCurrency(b.loading_fee_per_carton, b.currency_code, locale)}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs text-amber-700">
                        {formatCurrency(extra, b.currency_code, locale)}
                      </TableCell>
                      <TableCell className="font-bold tabular-nums text-brand-navy">
                        ${Number(b.cost_per_dozen).toFixed(2)}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">
                        ${Number(b.cost_per_piece).toFixed(3)}
                      </TableCell>
                      <TableCell className="font-semibold tabular-nums text-brand-blue">
                        {formatCurrency(b.selling_price_snapshot, b.currency_code, locale)}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs">
                        {formatNumber(b.remaining_selling_units, locale)} /{' '}
                        {formatNumber(b.total_selling_units, locale)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
