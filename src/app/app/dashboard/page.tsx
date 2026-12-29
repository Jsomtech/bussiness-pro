import Link from 'next/link';
import {
  ShoppingBag,
  TrendingUp,
  DollarSign,
  Wallet,
  Package,
  AlertTriangle,
  Users,
  CreditCard,
  BarChart2,
  ArrowUpRight,
  Plus,
} from 'lucide-react';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { resolveDateRange } from '@/lib/utils/dates';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils/format';
import { calculateProfitAndLossEstimate, roundMoney } from '@/lib/finance/calculations';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DateRangeFilter } from '@/components/modules/DateRangeFilter';
import {
  SalesOverviewChart,
  RevenueVsExpensesChart,
  PaymentMethodChart,
  type DailySeriesPoint,
  type PaymentBreakdownPoint,
} from '@/components/charts/DashboardCharts';
import { cn } from '@/lib/utils/cn';

export default async function BusinessDashboardPage({
  searchParams,
}: {
  searchParams?: { range?: string; from?: string; to?: string };
}) {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';
  const dateRange = resolveDateRange(
    searchParams?.range,
    searchParams?.from,
    searchParams?.to
  );
  const todayRange = resolveDateRange('today');

  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;
  const currency = ctx?.currency || 'USD';

  // Default zeroed real metrics (never hardcoded demo numbers)
  let totalSalesCount = 0;
  let todaysSalesRevenue = 0;
  let grossSalesTotal = 0;
  let refundedTotal = 0;
  let cogsTotal = 0;
  let approvedExpensesTotal = 0;
  let totalProductsCount = 0;
  let lowStockItems: { id: string; name: string; sku: string; qty: number; min: number }[] = [];
  let totalCustomersCount = 0;
  let outstandingDebtsTotal = 0;
  let customerDebtors: { id: string; full_name: string; phone: string; outstanding_balance: number }[] = [];
  let recentSales: {
    id: string;
    invoice_number: string;
    total_amount: number;
    amount_paid: number;
    status: string;
    sold_at: string;
  }[] = [];
  let recentExpenses: {
    id: string;
    title: string;
    amount: number;
    expense_date: string;
    payment_method: string;
  }[] = [];
  let topProducts: { name: string; qty: number; revenue: number }[] = [];
  let dailySeries: DailySeriesPoint[] = [];
  let monthlySeries: DailySeriesPoint[] = [];
  let paymentBreakdown: PaymentBreakdownPoint[] = [];
  let collectionRatePercent = 100;

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const branchFilter = ctx.selectedBranchFilterId;

    let salesQuery = supabase
      .from('sales')
      .select('id, invoice_number, total_amount, refunded_amount, cost_of_goods_sold, amount_paid, balance_due, status, sold_at')
      .eq('tenant_id', ctx.tenantId)
      .neq('status', 'voided')
      .gte('sold_at', dateRange.from)
      .lte('sold_at', dateRange.to)
      .order('sold_at', { ascending: false });

    if (branchFilter) salesQuery = salesQuery.eq('branch_id', branchFilter);

    let todaySalesQuery = supabase
      .from('sales')
      .select('total_amount, refunded_amount')
      .eq('tenant_id', ctx.tenantId)
      .neq('status', 'voided')
      .gte('sold_at', todayRange.from)
      .lte('sold_at', todayRange.to);

    if (branchFilter) todaySalesQuery = todaySalesQuery.eq('branch_id', branchFilter);

    let expensesQuery = supabase
      .from('expenses')
      .select('id, title, amount, expense_date, payment_method, status')
      .eq('tenant_id', ctx.tenantId)
      .in('status', ['approved', 'paid'])
      .gte('expense_date', dateRange.fromDate)
      .lte('expense_date', dateRange.toDate)
      .order('expense_date', { ascending: false });

    if (branchFilter) expensesQuery = expensesQuery.eq('branch_id', branchFilter);

    let paymentsQuery = supabase
      .from('payments')
      .select('payment_method, amount, direction')
      .eq('tenant_id', ctx.tenantId)
      .eq('direction', 'inbound')
      .neq('status', 'voided')
      .gte('paid_at', dateRange.from)
      .lte('paid_at', dateRange.to);

    if (branchFilter) paymentsQuery = paymentsQuery.eq('branch_id', branchFilter);

    let invQuery = supabase
      .from('inventory_balances')
      .select('quantity_on_hand, products!inner(id, name, sku, minimum_stock_level, status)')
      .eq('tenant_id', ctx.tenantId);

    if (branchFilter) invQuery = invQuery.eq('branch_id', branchFilter);

    const [
      salesRes,
      todayRes,
      expensesRes,
      paymentsRes,
      productsCountRes,
      invRes,
      customersRes,
      saleItemsRes,
    ] = await Promise.all([
      salesQuery,
      todaySalesQuery,
      expensesQuery,
      paymentsQuery,
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', ctx.tenantId)
        .eq('status', 'active'),
      invQuery,
      supabase
        .from('customers')
        .select('id, full_name, phone, outstanding_balance')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('outstanding_balance', { ascending: false }),
      supabase
        .from('sale_items')
        .select('product_name_snapshot, quantity, returned_quantity, line_total, created_at')
        .eq('tenant_id', ctx.tenantId)
        .gte('created_at', dateRange.from)
        .lte('created_at', dateRange.to)
        .limit(500),
    ]);

    const salesRows = salesRes.data || [];
    totalSalesCount = salesRows.length;
    recentSales = salesRows.slice(0, 6);

    let totalPaidInPeriod = 0;
    const byDay = new Map<string, { revenue: number; expenses: number; cogs: number }>();
    const byMonth = new Map<string, { revenue: number; expenses: number; cogs: number }>();

    for (const s of salesRows) {
      const gross = Number(s.total_amount || 0);
      const ref = Number(s.refunded_amount || 0);
      const cogs = Number(s.cost_of_goods_sold || 0);
      const paid = Number(s.amount_paid || 0);
      grossSalesTotal = roundMoney(grossSalesTotal + gross);
      refundedTotal = roundMoney(refundedTotal + ref);
      cogsTotal = roundMoney(cogsTotal + cogs);
      totalPaidInPeriod = roundMoney(totalPaidInPeriod + paid);

      const dayKey = String(s.sold_at).slice(0, 10);
      const monthKey = String(s.sold_at).slice(0, 7);
      const prevDay = byDay.get(dayKey) || { revenue: 0, expenses: 0, cogs: 0 };
      prevDay.revenue = roundMoney(prevDay.revenue + (gross - ref));
      prevDay.cogs = roundMoney(prevDay.cogs + cogs);
      byDay.set(dayKey, prevDay);

      const prevMo = byMonth.get(monthKey) || { revenue: 0, expenses: 0, cogs: 0 };
      prevMo.revenue = roundMoney(prevMo.revenue + (gross - ref));
      prevMo.cogs = roundMoney(prevMo.cogs + cogs);
      byMonth.set(monthKey, prevMo);
    }

    for (const ts of todayRes.data || []) {
      todaysSalesRevenue = roundMoney(
        todaysSalesRevenue + Number(ts.total_amount || 0) - Number(ts.refunded_amount || 0)
      );
    }

    const expenseRows = expensesRes.data || [];
    recentExpenses = expenseRows.slice(0, 5);
    for (const ex of expenseRows) {
      const amt = Number(ex.amount || 0);
      approvedExpensesTotal = roundMoney(approvedExpensesTotal + amt);
      const dayKey = String(ex.expense_date).slice(0, 10);
      const monthKey = String(ex.expense_date).slice(0, 7);

      const prevDay = byDay.get(dayKey) || { revenue: 0, expenses: 0, cogs: 0 };
      prevDay.expenses = roundMoney(prevDay.expenses + amt);
      byDay.set(dayKey, prevDay);

      const prevMo = byMonth.get(monthKey) || { revenue: 0, expenses: 0, cogs: 0 };
      prevMo.expenses = roundMoney(prevMo.expenses + amt);
      byMonth.set(monthKey, prevMo);
    }

    dailySeries = Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date,
        revenue: val.revenue,
        expenses: val.expenses,
        profit: roundMoney(val.revenue - val.cogs - val.expenses),
      }));

    monthlySeries = Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date,
        revenue: val.revenue,
        expenses: val.expenses,
        profit: roundMoney(val.revenue - val.cogs - val.expenses),
      }));

    const pmMap = new Map<string, number>();
    for (const p of paymentsRes.data || []) {
      const key = p.payment_method as keyof typeof t.paymentMethods;
      const label = t.paymentMethods[key] || p.payment_method;
      pmMap.set(label, roundMoney((pmMap.get(label) || 0) + Number(p.amount || 0)));
    }
    paymentBreakdown = Array.from(pmMap.entries()).map(([method, amount]) => ({
      method,
      amount,
    }));

    totalProductsCount = productsCountRes.count || 0;

    // Aggregate low stock across selected branch(es)
    const stockAgg = new Map<
      string,
      { id: string; name: string; sku: string; qty: number; min: number }
    >();
    for (const row of invRes.data || []) {
      const prod = Array.isArray(row.products) ? row.products[0] : row.products;
      if (!prod || prod.status !== 'active') continue;
      const existing = stockAgg.get(prod.id) || {
        id: prod.id,
        name: prod.name,
        sku: prod.sku,
        qty: 0,
        min: Number(prod.minimum_stock_level || 0),
      };
      existing.qty += Number(row.quantity_on_hand || 0);
      stockAgg.set(prod.id, existing);
    }
    lowStockItems = Array.from(stockAgg.values())
      .filter((item) => item.qty <= item.min)
      .sort((a, b) => a.qty - b.qty);

    const custRows = customersRes.data || [];
    totalCustomersCount = custRows.length;
    for (const c of custRows) {
      outstandingDebtsTotal = roundMoney(
        outstandingDebtsTotal + Number(c.outstanding_balance || 0)
      );
    }
    customerDebtors = custRows
      .filter((c) => Number(c.outstanding_balance) > 0)
      .slice(0, 5);

    // Top products
    const prodAgg = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const si of saleItemsRes.data || []) {
      const netQty = Number(si.quantity || 0) - Number(si.returned_quantity || 0);
      if (netQty <= 0) continue;
      const existing = prodAgg.get(si.product_name_snapshot) || {
        name: si.product_name_snapshot,
        qty: 0,
        revenue: 0,
      };
      existing.qty += netQty;
      existing.revenue = roundMoney(existing.revenue + Number(si.line_total || 0));
      prodAgg.set(si.product_name_snapshot, existing);
    }
    topProducts = Array.from(prodAgg.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    if (grossSalesTotal > 0) {
      collectionRatePercent = roundMoney((totalPaidInPeriod / grossSalesTotal) * 100);
    }
  }

  const pnl = calculateProfitAndLossEstimate({
    grossSalesTotal,
    refundedTotal,
    costOfGoodsSoldTotal: cogsTotal,
    approvedOperatingExpensesTotal: approvedExpensesTotal,
  });

  return (
    <div className="space-y-6">
      {/* Header & Date Filters */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
            {t.workspaceNav.dashboard}
          </h1>
          <p className="text-xs text-slate-500">
            {dateRange.fromDate} → {dateRange.toDate} •{' '}
            {ctx?.selectedBranchFilterId === null
              ? t.common.allBranches
              : ctx?.activeBranch.name || 'Main Branch'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangeFilter
            t={t}
            currentPreset={dateRange.preset}
            fromDate={dateRange.fromDate}
            toDate={dateRange.toDate}
          />
          <Link
            href="/app/pos"
            className={cn(buttonVariants({ variant: 'primary', size: 'sm' }))}
          >
            <Plus className="h-4 w-4" />
            {isSo ? 'Iib Cusub (POS)' : 'New POS Sale'}
          </Link>
        </div>
      </div>

      {/* 10 Required Executive KPI Cards (Section 8) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label={t.kpis.totalSales}
          value={formatNumber(totalSalesCount, locale, 0)}
          subtext={isSo ? 'Qaansheegyo la dhammaystiray' : 'Completed invoices'}
          icon={ShoppingBag}
          tone="blue"
        />
        <StatCard
          label={t.kpis.todaysSales}
          value={formatCurrency(todaysSalesRevenue, currency, locale)}
          subtext={todayRange.fromDate}
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label={t.kpis.totalRevenue}
          value={formatCurrency(pnl.netSales, currency, locale)}
          subtext={`${isSo ? 'Heerka Ururinta:' : 'Collection:'} ${collectionRatePercent}%`}
          icon={DollarSign}
          tone="blue"
        />
        <StatCard
          label={t.kpis.grossProfit}
          value={formatCurrency(pnl.grossProfitEstimate, currency, locale)}
          subtext={`Margin: ${pnl.grossMarginPercent}%`}
          icon={BarChart2}
          tone="default"
        />
        <StatCard
          label={t.kpis.netProfit}
          value={formatCurrency(pnl.netProfitEstimate, currency, locale)}
          subtext={`Net Margin: ${pnl.netMarginPercent}%`}
          icon={ArrowUpRight}
          tone={pnl.netProfitEstimate >= 0 ? 'green' : 'danger'}
        />
        <StatCard
          label={t.kpis.totalExpenses}
          value={formatCurrency(pnl.operatingExpenses, currency, locale)}
          subtext={isSo ? 'Kharashaadka la ansixiyay' : 'Approved operating expenses'}
          icon={Wallet}
          tone="default"
        />
        <StatCard
          label={t.kpis.totalProducts}
          value={formatNumber(totalProductsCount, locale, 0)}
          subtext={isSo ? 'Alaabta shaqeyneysa' : 'Active catalog SKUs'}
          icon={Package}
          tone="default"
        />
        <StatCard
          label={t.kpis.lowStockItems}
          value={formatNumber(lowStockItems.length, locale, 0)}
          subtext={isSo ? 'U baahan dib-u-dalab' : 'At or below reorder level'}
          icon={AlertTriangle}
          tone={lowStockItems.length > 0 ? 'warning' : 'default'}
        />
        <StatCard
          label={t.kpis.totalCustomers}
          value={formatNumber(totalCustomersCount, locale, 0)}
          subtext={isSo ? 'Macaamiisha diiwaangashan' : 'Registered customers'}
          icon={Users}
          tone="default"
        />
        <StatCard
          label={t.kpis.outstandingDebts}
          value={formatCurrency(outstandingDebtsTotal, currency, locale)}
          subtext={`${customerDebtors.length} ${isSo ? 'macaamiil deyn leh' : 'active debtors'}`}
          icon={CreditCard}
          tone={outstandingDebtsTotal > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Transparent Financial Estimate Disclosure (PRD Section 17) */}
      <p className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[11px] text-slate-500">
        {t.common.managementEstimateNote}
      </p>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>
              {isSo ? 'Guudmarka Iibka Maalinlaha ah' : 'Sales Overview Trend'}
            </CardTitle>
            <CardDescription>
              {isSo
                ? 'Dakhliga saafiga ah ee iibka muddada la doortay'
                : 'Net sales revenue across the selected date window'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SalesOverviewChart data={dailySeries} emptyLabel={t.common.noData} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>
              {isSo
                ? 'Hababka Lacag-bixinta (Cash & Mobile Money)'
                : 'Payment-Method Breakdown'}
            </CardTitle>
            <CardDescription>
              Cash • EVC Plus • Zaad • Sahal • Bank
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PaymentMethodChart data={paymentBreakdown} emptyLabel={t.common.noData} />
          </CardContent>
        </Card>
      </div>

      {/* Revenue vs Expenses & Monthly Profit + Top Products */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>
              {isSo
                ? 'Dakhliga vs Kharashaadka & Faa\'iidada Bishiiba'
                : 'Monthly Revenue vs Expenses & Profit Estimate'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueVsExpensesChart data={monthlySeries} emptyLabel={t.common.noData} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                {isSo ? 'Alaabta Loogu Iibsigi Badan Yahay' : 'Top-Selling Products'}
              </CardTitle>
              <CardDescription>
                {isSo ? 'Ku saleysan dakhliga iibka' : 'Ranked by sales revenue in period'}
              </CardDescription>
            </div>
            <Link href="/app/products" className="text-xs font-semibold text-brand-blue hover:underline">
              {t.common.viewDetails}
            </Link>
          </CardHeader>
          <CardContent>
            {topProducts.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">{t.common.noData}</p>
            ) : (
              <div className="space-y-3">
                {topProducts.map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-brand-navy">{p.name}</p>
                      <p className="text-slate-500">
                        {formatNumber(p.qty, locale)} {isSo ? 'xabbo la iibiyay' : 'units sold'}
                      </p>
                    </div>
                    <span className="font-bold text-brand-navy tabular-nums">
                      {formatCurrency(p.revenue, currency, locale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Operational Tables: Recent Transactions, Low-Stock Alerts, Customer Debts & Recent Expenses */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Transactions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{isSo ? 'Iibkii Ugu Dambeeyay' : 'Recent Sales Transactions'}</CardTitle>
            <Link href="/app/sales" className="text-xs font-semibold text-brand-blue hover:underline">
              {t.common.viewDetails}
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {recentSales.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">{t.common.noData}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>{t.common.date}</TableHead>
                    <TableHead>{t.common.amount}</TableHead>
                    <TableHead>{t.common.status}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentSales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-semibold">
                        <Link
                          href={`/app/sales/${s.id}`}
                          className="text-brand-blue hover:underline"
                        >
                          {s.invoice_number}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDate(s.sold_at, locale, true)}
                      </TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {formatCurrency(s.total_amount, currency, locale)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            s.status === 'completed'
                              ? 'success'
                              : s.status === 'credit'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {s.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{isSo ? 'Digniinaha Alaab Yaraanta' : 'Low-Stock Alerts'}</CardTitle>
            <Link href="/app/inventory" className="text-xs font-semibold text-brand-blue hover:underline">
              {t.common.viewDetails}
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {lowStockItems.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">
                {isSo ? 'Dhammaan alaabtu way ku filan tahay.' : 'All active items are above reorder thresholds.'}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isSo ? 'Alaabta' : 'Product'}</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>{isSo ? 'Haraaga' : 'On Hand'}</TableHead>
                    <TableHead>{isSo ? 'Ugu Yar' : 'Min Level'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowStockItems.slice(0, 6).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell className="text-xs text-slate-500">{item.sku}</TableCell>
                      <TableCell>
                        <Badge variant={item.qty <= 0 ? 'danger' : 'warning'}>
                          {formatNumber(item.qty, locale)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatNumber(item.min, locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Customer Debt Summary */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{isSo ? 'Macaamiisha Deynta Lagu Leeyahay' : 'Customer Debt Summary'}</CardTitle>
            <Link href="/app/customers" className="text-xs font-semibold text-brand-blue hover:underline">
              {t.common.viewDetails}
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {customerDebtors.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">
                {isSo ? 'Wax deyn ah oo macaamiil lagu leeyahay ma jirto.' : 'No outstanding customer credit balances.'}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isSo ? 'Macmiilka' : 'Customer'}</TableHead>
                    <TableHead>{t.common.phone}</TableHead>
                    <TableHead>{isSo ? 'Haraaga Deynta' : 'Balance Due'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customerDebtors.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/app/customers/${c.id}`}
                          className="text-brand-blue hover:underline"
                        >
                          {c.full_name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">{c.phone}</TableCell>
                      <TableCell className="font-bold text-amber-700 tabular-nums">
                        {formatCurrency(c.outstanding_balance, currency, locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Recent Operating Expenses */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{isSo ? 'Kharashaadkii Ugu Dambeeyay' : 'Recent Operating Expenses'}</CardTitle>
            <Link href="/app/expenses" className="text-xs font-semibold text-brand-blue hover:underline">
              {t.common.viewDetails}
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {recentExpenses.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">{t.common.noData}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isSo ? 'Kharashka' : 'Expense'}</TableHead>
                    <TableHead>{t.common.date}</TableHead>
                    <TableHead>{t.common.amount}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentExpenses.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{e.title}</TableCell>
                      <TableCell className="text-xs text-slate-500">{e.expense_date}</TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {formatCurrency(e.amount, currency, locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
