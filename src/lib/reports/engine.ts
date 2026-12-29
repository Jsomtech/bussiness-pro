import { createSupabaseServerClient } from '@/lib/supabase/server';
import { calculateProfitAndLossEstimate, roundMoney } from '@/lib/finance/calculations';
import type { VerifiedWorkspaceContext } from '@/lib/auth/context';
import type { ResolvedDateRange } from '@/lib/utils/dates';

export type ReportCode =
  | 'daily_sales'
  | 'weekly_sales'
  | 'monthly_sales'
  | 'annual_sales'
  | 'profit_loss'
  | 'expenses'
  | 'inventory'
  | 'stock_valuation'
  | 'low_stock'
  | 'customer_debt'
  | 'supplier_debt'
  | 'payments'
  | 'product_performance'
  | 'employee_activity'
  | 'branch_performance';

export interface ReportCatalogEntry {
  code: ReportCode;
  titleEn: string;
  titleSo: string;
  financialPermissionRequired?: boolean;
}

export const REPORT_CATALOG: ReportCatalogEntry[] = [
  { code: 'daily_sales', titleEn: '1. Daily Sales Report', titleSo: '1. Warbixinta Iibka Maalinlaha' },
  { code: 'weekly_sales', titleEn: '2. Weekly Sales Report', titleSo: '2. Warbixinta Iibka Todobaadlaha' },
  { code: 'monthly_sales', titleEn: '3. Monthly Sales Report', titleSo: '3. Warbixinta Iibka Billaha' },
  { code: 'annual_sales', titleEn: '4. Annual Sales Report', titleSo: '4. Warbixinta Iibka Sanadlaha' },
  {
    code: 'profit_loss',
    titleEn: '5. Profit & Loss Estimate',
    titleSo: '5. Qiyaasta Faa\'iidada & Khasaaraha',
    financialPermissionRequired: true,
  },
  { code: 'expenses', titleEn: '6. Expense Report', titleSo: '6. Warbixinta Kharashaadka', financialPermissionRequired: true },
  { code: 'inventory', titleEn: '7. Inventory Balance Report', titleSo: '7. Warbixinta Kaydka Alaabta' },
  { code: 'stock_valuation', titleEn: '8. Stock Valuation Report', titleSo: '8. Qiimeynta Hantida Kaydka', financialPermissionRequired: true },
  { code: 'low_stock', titleEn: '9. Low Stock Report', titleSo: '9. Warbixinta Alaabta Gabaabsiga ah' },
  { code: 'customer_debt', titleEn: '10. Customer Debt Report', titleSo: '10. Warbixinta Deymaha Macaamiisha' },
  { code: 'supplier_debt', titleEn: '11. Supplier Debt Report', titleSo: '11. Warbixinta Deymaha Alaab-qeybiyeyaasha' },
  { code: 'payments', titleEn: '12. Payment Method Report', titleSo: '12. Warbixinta Hababka Lacag-bixinta' },
  { code: 'product_performance', titleEn: '13. Product Performance', titleSo: '13. Waxqabadka Alaabta' },
  { code: 'employee_activity', titleEn: '14. Employee Activity', titleSo: '14. Waxqabadka Shaqaalaha' },
  { code: 'branch_performance', titleEn: '15. Branch Performance', titleSo: '15. Isbarbardhigga Laamaha', financialPermissionRequired: true },
];

export interface GeneratedReportResult {
  code: ReportCode;
  titleEn: string;
  titleSo: string;
  columns: { key: string; label: string }[];
  rows: Record<string, string | number>[];
  summaryMetrics: { label: string; value: string }[];
  chartPoints: { label: string; value: number }[];
}

function getIsoWeekKey(isoDate: string): string {
  const d = new Date(isoDate);
  const year = d.getUTCFullYear();
  const startOfYear = new Date(Date.UTC(year, 0, 1));
  const days = Math.floor((d.getTime() - startOfYear.getTime()) / 86400000);
  const week = Math.ceil((days + startOfYear.getUTCDay() + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export async function generateWorkspaceReport(params: {
  ctx: VerifiedWorkspaceContext;
  reportCode: ReportCode;
  dateRange: ResolvedDateRange;
}): Promise<GeneratedReportResult> {
  const { ctx, reportCode, dateRange } = params;
  const meta =
    REPORT_CATALOG.find((r) => r.code === reportCode) || REPORT_CATALOG[0];

  if (
    meta.financialPermissionRequired &&
    !ctx.permissions.has('reports.view_financial')
  ) {
    throw new Error('Forbidden: Missing reports.view_financial permission.');
  }

  const supabase = createSupabaseServerClient();
  const branchId = ctx.selectedBranchFilterId;

  // Sales period reports (1, 2, 3, 4)
  if (
    reportCode === 'daily_sales' ||
    reportCode === 'weekly_sales' ||
    reportCode === 'monthly_sales' ||
    reportCode === 'annual_sales'
  ) {
    let q = supabase
      .from('sales')
      .select('invoice_number, total_amount, refunded_amount, cost_of_goods_sold, amount_paid, balance_due, sold_at')
      .eq('tenant_id', ctx.tenantId)
      .neq('status', 'voided')
      .gte('sold_at', dateRange.from)
      .lte('sold_at', dateRange.to)
      .order('sold_at', { ascending: true });

    if (branchId) q = q.eq('branch_id', branchId);
    const { data } = await q;

    const buckets = new Map<
      string,
      { count: number; netSales: number; paid: number; credit: number; grossProfit: number }
    >();

    for (const s of data || []) {
      const bucketKey =
        reportCode === 'daily_sales'
          ? String(s.sold_at).slice(0, 10)
          : reportCode === 'weekly_sales'
            ? getIsoWeekKey(s.sold_at)
            : reportCode === 'monthly_sales'
              ? String(s.sold_at).slice(0, 7)
              : String(s.sold_at).slice(0, 4);

      const cur = buckets.get(bucketKey) || {
        count: 0,
        netSales: 0,
        paid: 0,
        credit: 0,
        grossProfit: 0,
      };
      const net = roundMoney(Number(s.total_amount) - Number(s.refunded_amount || 0));
      cur.count += 1;
      cur.netSales = roundMoney(cur.netSales + net);
      cur.paid = roundMoney(cur.paid + Number(s.amount_paid));
      cur.credit = roundMoney(cur.credit + Number(s.balance_due));
      cur.grossProfit = roundMoney(cur.grossProfit + (net - Number(s.cost_of_goods_sold || 0)));
      buckets.set(bucketKey, cur);
    }

    const rows = Array.from(buckets.entries()).map(([period, b]) => ({
      period,
      invoices: b.count,
      net_sales: b.netSales,
      collected: b.paid,
      credit_due: b.credit,
      gross_profit_est: b.grossProfit,
    }));

    const totalNet = rows.reduce((a, r) => roundMoney(a + Number(r.net_sales)), 0);

    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'period', label: 'Period' },
        { key: 'invoices', label: 'Invoices' },
        { key: 'net_sales', label: `Net Sales (${ctx.currency})` },
        { key: 'collected', label: `Collected (${ctx.currency})` },
        { key: 'credit_due', label: `Credit Balance (${ctx.currency})` },
        { key: 'gross_profit_est', label: `Gross Profit Est. (${ctx.currency})` },
      ],
      rows,
      summaryMetrics: [
        { label: 'Total Periods', value: String(rows.length) },
        { label: `Total Net Sales (${ctx.currency})`, value: totalNet.toFixed(2) },
      ],
      chartPoints: rows.map((r) => ({ label: String(r.period), value: Number(r.net_sales) })),
    };
  }

  // 5. Profit & Loss Estimate
  if (reportCode === 'profit_loss') {
    let sq = supabase
      .from('sales')
      .select('total_amount, refunded_amount, cost_of_goods_sold')
      .eq('tenant_id', ctx.tenantId)
      .neq('status', 'voided')
      .gte('sold_at', dateRange.from)
      .lte('sold_at', dateRange.to);
    if (branchId) sq = sq.eq('branch_id', branchId);

    let eq = supabase
      .from('expenses')
      .select('amount')
      .eq('tenant_id', ctx.tenantId)
      .in('status', ['approved', 'paid'])
      .gte('expense_date', dateRange.fromDate)
      .lte('expense_date', dateRange.toDate);
    if (branchId) eq = eq.eq('branch_id', branchId);

    const [sRes, eRes] = await Promise.all([sq, eq]);
    const grossSales = (sRes.data || []).reduce((a, s) => roundMoney(a + Number(s.total_amount)), 0);
    const refunds = (sRes.data || []).reduce((a, s) => roundMoney(a + Number(s.refunded_amount || 0)), 0);
    const cogs = (sRes.data || []).reduce((a, s) => roundMoney(a + Number(s.cost_of_goods_sold || 0)), 0);
    const expenses = (eRes.data || []).reduce((a, e) => roundMoney(a + Number(e.amount)), 0);

    const pnl = calculateProfitAndLossEstimate({
      grossSalesTotal: grossSales,
      refundedTotal: refunds,
      costOfGoodsSoldTotal: cogs,
      approvedOperatingExpensesTotal: expenses,
    });

    const rows = [
      { line_item: 'Gross Sales', formula: 'Sum of finalized invoices', amount: pnl.grossSales },
      { line_item: 'Less: Customer Returns & Refunds', formula: 'Approved return amounts', amount: -pnl.refunds },
      { line_item: 'Net Sales Revenue', formula: 'Gross Sales − Refunds', amount: pnl.netSales },
      { line_item: 'Less: Cost of Goods Sold (COGS)', formula: 'Sold qty × unit cost at sale time', amount: -pnl.costOfGoodsSold },
      { line_item: 'Gross Profit Estimate', formula: 'Net Sales − COGS', amount: pnl.grossProfitEstimate },
      { line_item: 'Less: Approved Operating Expenses', formula: 'Approved/Paid expenses (excludes inventory POs)', amount: -pnl.operatingExpenses },
      { line_item: 'Net Profit Estimate (Management Estimate)', formula: 'Gross Profit Estimate − Operating Expenses', amount: pnl.netProfitEstimate },
    ];

    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'line_item', label: 'P&L Line Item' },
        { key: 'formula', label: 'Calculation Definition' },
        { key: 'amount', label: `Amount (${ctx.currency})` },
      ],
      rows,
      summaryMetrics: [
        { label: 'Gross Margin Est.', value: `${pnl.grossMarginPercent}%` },
        { label: 'Net Margin Est.', value: `${pnl.netMarginPercent}%` },
      ],
      chartPoints: [
        { label: 'Net Sales', value: pnl.netSales },
        { label: 'COGS', value: pnl.costOfGoodsSold },
        { label: 'Gross Profit', value: pnl.grossProfitEstimate },
        { label: 'Expenses', value: pnl.operatingExpenses },
        { label: 'Net Profit', value: pnl.netProfitEstimate },
      ],
    };
  }

  // 6. Expense Report
  if (reportCode === 'expenses') {
    let q = supabase
      .from('expenses')
      .select('expense_number, expense_date, title, payee_name, payment_method, amount, status, expense_categories(name_en)')
      .eq('tenant_id', ctx.tenantId)
      .gte('expense_date', dateRange.fromDate)
      .lte('expense_date', dateRange.toDate)
      .order('expense_date', { ascending: false });
    if (branchId) q = q.eq('branch_id', branchId);
    const { data } = await q;

    const rows = (data || []).map((e) => {
      const cat = Array.isArray(e.expense_categories) ? e.expense_categories[0] : e.expense_categories;
      return {
        expense_number: e.expense_number,
        date: e.expense_date,
        category: cat?.name_en || 'Other',
        title: e.title,
        method: e.payment_method,
        status: e.status,
        amount: Number(e.amount),
      };
    });

    const total = rows.reduce((a, r) => roundMoney(a + r.amount), 0);
    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'expense_number', label: 'Ref #' },
        { key: 'date', label: 'Date' },
        { key: 'category', label: 'Category' },
        { key: 'title', label: 'Title' },
        { key: 'method', label: 'Method' },
        { key: 'status', label: 'Status' },
        { key: 'amount', label: `Amount (${ctx.currency})` },
      ],
      rows,
      summaryMetrics: [{ label: `Total Recorded (${ctx.currency})`, value: total.toFixed(2) }],
      chartPoints: rows.slice(0, 12).map((r) => ({ label: r.title, value: r.amount })),
    };
  }

  // 7, 8, 9: Inventory, Stock Valuation, Low Stock
  if (
    reportCode === 'inventory' ||
    reportCode === 'stock_valuation' ||
    reportCode === 'low_stock'
  ) {
    let q = supabase
      .from('inventory_balances')
      .select('quantity_on_hand, average_unit_cost, branches(name), products!inner(name, sku, purchase_price, selling_price, minimum_stock_level, status)')
      .eq('tenant_id', ctx.tenantId);
    if (branchId) q = q.eq('branch_id', branchId);
    const { data } = await q;

    let rows = (data || []).map((r) => {
      const p = Array.isArray(r.products) ? r.products[0] : r.products;
      const b = Array.isArray(r.branches) ? r.branches[0] : r.branches;
      const qty = Number(r.quantity_on_hand || 0);
      const unitCost = Number(r.average_unit_cost || p?.purchase_price || 0);
      const sellPrice = Number(p?.selling_price || 0);
      return {
        sku: p?.sku || '',
        product: p?.name || '',
        branch: b?.name || '',
        qty_on_hand: qty,
        min_level: Number(p?.minimum_stock_level || 0),
        unit_cost: unitCost,
        cost_valuation: roundMoney(Math.max(0, qty) * unitCost),
        retail_valuation: roundMoney(Math.max(0, qty) * sellPrice),
      };
    });

    if (reportCode === 'low_stock') {
      rows = rows.filter((r) => r.qty_on_hand <= r.min_level);
    }

    const totalCostVal = rows.reduce((a, r) => roundMoney(a + r.cost_valuation), 0);

    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'sku', label: 'SKU' },
        { key: 'product', label: 'Product' },
        { key: 'branch', label: 'Branch' },
        { key: 'qty_on_hand', label: 'On Hand' },
        { key: 'min_level', label: 'Min Level' },
        { key: 'unit_cost', label: `Unit Cost (${ctx.currency})` },
        { key: 'cost_valuation', label: `Cost Value (${ctx.currency})` },
        { key: 'retail_valuation', label: `Retail Value (${ctx.currency})` },
      ],
      rows,
      summaryMetrics: [
        { label: 'Rows', value: String(rows.length) },
        { label: `Total Stock Cost Value (${ctx.currency})`, value: totalCostVal.toFixed(2) },
      ],
      chartPoints: rows.slice(0, 10).map((r) => ({ label: r.product, value: r.cost_valuation })),
    };
  }

  // 10. Customer Debt Report
  if (reportCode === 'customer_debt') {
    const { data } = await supabase
      .from('customers')
      .select('full_name, phone, total_purchases, total_paid, outstanding_balance, oldest_due_date')
      .eq('tenant_id', ctx.tenantId)
      .gt('outstanding_balance', 0)
      .order('outstanding_balance', { ascending: false });

    const rows = (data || []).map((c) => ({
      customer: c.full_name,
      phone: c.phone,
      total_purchases: Number(c.total_purchases),
      total_paid: Number(c.total_paid),
      outstanding_balance: Number(c.outstanding_balance),
      due_date: c.oldest_due_date || '—',
    }));

    const total = rows.reduce((a, r) => roundMoney(a + r.outstanding_balance), 0);
    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'customer', label: 'Customer' },
        { key: 'phone', label: 'Phone' },
        { key: 'total_purchases', label: `Purchases (${ctx.currency})` },
        { key: 'total_paid', label: `Paid (${ctx.currency})` },
        { key: 'outstanding_balance', label: `Balance Due (${ctx.currency})` },
        { key: 'due_date', label: 'Oldest Due Date' },
      ],
      rows,
      summaryMetrics: [{ label: `Total Receivables (${ctx.currency})`, value: total.toFixed(2) }],
      chartPoints: rows.slice(0, 10).map((r) => ({ label: r.customer, value: r.outstanding_balance })),
    };
  }

  // 11. Supplier Debt Report
  if (reportCode === 'supplier_debt') {
    const { data } = await supabase
      .from('suppliers')
      .select('name, phone, total_purchased, total_paid, outstanding_balance')
      .eq('tenant_id', ctx.tenantId)
      .gt('outstanding_balance', 0)
      .order('outstanding_balance', { ascending: false });

    const rows = (data || []).map((s) => ({
      supplier: s.name,
      phone: s.phone || '—',
      total_purchased: Number(s.total_purchased),
      total_paid: Number(s.total_paid),
      outstanding_balance: Number(s.outstanding_balance),
    }));

    const total = rows.reduce((a, r) => roundMoney(a + r.outstanding_balance), 0);
    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'supplier', label: 'Supplier' },
        { key: 'phone', label: 'Phone' },
        { key: 'total_purchased', label: `Purchased (${ctx.currency})` },
        { key: 'total_paid', label: `Paid (${ctx.currency})` },
        { key: 'outstanding_balance', label: `Payable Balance (${ctx.currency})` },
      ],
      rows,
      summaryMetrics: [{ label: `Total Payables (${ctx.currency})`, value: total.toFixed(2) }],
      chartPoints: rows.slice(0, 10).map((r) => ({ label: r.supplier, value: r.outstanding_balance })),
    };
  }

  // 12. Payment Report
  if (reportCode === 'payments') {
    let q = supabase
      .from('payments')
      .select('payment_method, direction, status, amount')
      .eq('tenant_id', ctx.tenantId)
      .gte('paid_at', dateRange.from)
      .lte('paid_at', dateRange.to);
    if (branchId) q = q.eq('branch_id', branchId);
    const { data } = await q;

    const map = new Map<string, { inbound: number; outbound: number; count: number }>();
    for (const p of data || []) {
      const cur = map.get(p.payment_method) || { inbound: 0, outbound: 0, count: 0 };
      cur.count += 1;
      if (p.direction === 'inbound') cur.inbound = roundMoney(cur.inbound + Number(p.amount));
      else cur.outbound = roundMoney(cur.outbound + Number(p.amount));
      map.set(p.payment_method, cur);
    }

    const rows = Array.from(map.entries()).map(([method, v]) => ({
      method,
      transactions: v.count,
      inbound: v.inbound,
      outbound: v.outbound,
      net_flow: roundMoney(v.inbound - v.outbound),
    }));

    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'method', label: 'Payment Method' },
        { key: 'transactions', label: 'Transactions' },
        { key: 'inbound', label: `Inbound (${ctx.currency})` },
        { key: 'outbound', label: `Outbound (${ctx.currency})` },
        { key: 'net_flow', label: `Net Flow (${ctx.currency})` },
      ],
      rows,
      summaryMetrics: [{ label: 'Active Channels', value: String(rows.length) }],
      chartPoints: rows.map((r) => ({ label: r.method, value: r.inbound })),
    };
  }

  // 13. Product Performance
  if (reportCode === 'product_performance') {
    const { data } = await supabase
      .from('sale_items')
      .select('sku_snapshot, product_name_snapshot, quantity, returned_quantity, unit_cost, line_total')
      .eq('tenant_id', ctx.tenantId)
      .gte('created_at', dateRange.from)
      .lte('created_at', dateRange.to);

    const agg = new Map<string, { sku: string; name: string; qty: number; rev: number; cost: number }>();
    for (const i of data || []) {
      const netQty = Number(i.quantity) - Number(i.returned_quantity || 0);
      if (netQty <= 0) continue;
      const cur = agg.get(i.sku_snapshot) || {
        sku: i.sku_snapshot,
        name: i.product_name_snapshot,
        qty: 0,
        rev: 0,
        cost: 0,
      };
      cur.qty += netQty;
      cur.rev = roundMoney(cur.rev + Number(i.line_total));
      cur.cost = roundMoney(cur.cost + netQty * Number(i.unit_cost));
      agg.set(i.sku_snapshot, cur);
    }

    const rows = Array.from(agg.values())
      .sort((a, b) => b.rev - a.rev)
      .map((r) => ({
        sku: r.sku,
        product: r.name,
        units_sold: r.qty,
        revenue: r.rev,
        cogs: r.cost,
        gross_margin_est: roundMoney(r.rev - r.cost),
      }));

    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'sku', label: 'SKU' },
        { key: 'product', label: 'Product' },
        { key: 'units_sold', label: 'Net Units Sold' },
        { key: 'revenue', label: `Revenue (${ctx.currency})` },
        { key: 'cogs', label: `COGS (${ctx.currency})` },
        { key: 'gross_margin_est', label: `Gross Margin Est. (${ctx.currency})` },
      ],
      rows,
      summaryMetrics: [{ label: 'Products Sold', value: String(rows.length) }],
      chartPoints: rows.slice(0, 10).map((r) => ({ label: r.product, value: r.revenue })),
    };
  }

  // 14. Employee Activity
  if (reportCode === 'employee_activity') {
    const { data } = await supabase
      .from('sales')
      .select('total_amount, profiles!sales_cashier_id_fkey(full_name)')
      .eq('tenant_id', ctx.tenantId)
      .neq('status', 'voided')
      .gte('sold_at', dateRange.from)
      .lte('sold_at', dateRange.to);

    const map = new Map<string, { count: number; total: number }>();
    for (const s of data || []) {
      const p = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
      const name = p?.full_name || 'Staff';
      const cur = map.get(name) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total = roundMoney(cur.total + Number(s.total_amount));
      map.set(name, cur);
    }

    const rows = Array.from(map.entries()).map(([staff, v]) => ({
      employee: staff,
      sales_processed: v.count,
      sales_volume: v.total,
    }));

    return {
      code: reportCode,
      titleEn: meta.titleEn,
      titleSo: meta.titleSo,
      columns: [
        { key: 'employee', label: 'Employee' },
        { key: 'sales_processed', label: 'Sales Processed' },
        { key: 'sales_volume', label: `Total Sales (${ctx.currency})` },
      ],
      rows,
      summaryMetrics: [{ label: 'Active Staff', value: String(rows.length) }],
      chartPoints: rows.map((r) => ({ label: r.employee, value: r.sales_volume })),
    };
  }

  // 15. Branch Performance (Consolidated)
  const [branchesRes, salesRes, expRes] = await Promise.all([
    supabase.from('branches').select('id, name, code').eq('tenant_id', ctx.tenantId),
    supabase
      .from('sales')
      .select('branch_id, total_amount, refunded_amount, cost_of_goods_sold')
      .eq('tenant_id', ctx.tenantId)
      .neq('status', 'voided')
      .gte('sold_at', dateRange.from)
      .lte('sold_at', dateRange.to),
    supabase
      .from('expenses')
      .select('branch_id, amount')
      .eq('tenant_id', ctx.tenantId)
      .in('status', ['approved', 'paid'])
      .gte('expense_date', dateRange.fromDate)
      .lte('expense_date', dateRange.toDate),
  ]);

  const rows = (branchesRes.data || []).map((b) => {
    const bSales = (salesRes.data || []).filter((s) => s.branch_id === b.id);
    const bExp = (expRes.data || []).filter((e) => e.branch_id === b.id);
    const netSales = bSales.reduce(
      (a, s) => roundMoney(a + Number(s.total_amount) - Number(s.refunded_amount || 0)),
      0
    );
    const cogs = bSales.reduce((a, s) => roundMoney(a + Number(s.cost_of_goods_sold || 0)), 0);
    const expenses = bExp.reduce((a, e) => roundMoney(a + Number(e.amount)), 0);
    const netProfit = roundMoney(netSales - cogs - expenses);
    return {
      branch: `${b.name} (${b.code})`,
      sales_count: bSales.length,
      net_sales: netSales,
      expenses,
      net_profit_est: netProfit,
    };
  });

  return {
    code: 'branch_performance',
    titleEn: meta.titleEn,
    titleSo: meta.titleSo,
    columns: [
      { key: 'branch', label: 'Branch' },
      { key: 'sales_count', label: 'Sales Count' },
      { key: 'net_sales', label: `Net Sales (${ctx.currency})` },
      { key: 'expenses', label: `Expenses (${ctx.currency})` },
      { key: 'net_profit_est', label: `Net Profit Est. (${ctx.currency})` },
    ],
    rows,
    summaryMetrics: [{ label: 'Branches Compared', value: String(rows.length) }],
    chartPoints: rows.map((r) => ({ label: r.branch, value: r.net_sales })),
  };
}
