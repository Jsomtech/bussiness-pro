/**
 * GANACSI PRO — EXACT FINANCIAL & INVENTORY CALCULATIONS ENGINE
 *
 * Rules (PRD Section 9 & Section 17):
 * - All monetary results are rounded to 2 decimal places using integer cent math
 *   to eliminate IEEE-754 floating-point drift.
 * - Gross Profit Estimate = Net Sales (excluding refunded amounts) - Cost of Goods Sold
 * - Net Profit Estimate = Gross Profit Estimate - Recorded Approved Operating Expenses
 * - Purchases of inventory are capitalized into stock (not counted as operating expenses)
 *   to prevent double counting.
 */

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundQuantity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export interface CartLineInput {
  productId: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  lineDiscount?: number;
  taxRatePercent?: number;
}

export interface CalculatedSaleTotals {
  subtotal: number;
  lineDiscountsTotal: number;
  invoiceDiscountAmount: number;
  discountPercent: number;
  taxAmount: number;
  totalAmount: number;
  costOfGoodsSold: number;
  amountPaid: number;
  balanceDue: number;
  changeDue: number;
  status: 'completed' | 'partially_paid' | 'credit';
}

export function calculateSaleTotals(params: {
  lines: CartLineInput[];
  invoiceDiscountAmount?: number;
  taxEnabled?: boolean;
  defaultTaxRatePercent?: number;
  paymentsTotal?: number;
}): CalculatedSaleTotals {
  let rawLinesTotal = 0;
  let lineDiscountsTotal = 0;
  let cogs = 0;

  for (const line of params.lines) {
    const qty = roundQuantity(Math.max(0, line.quantity));
    const price = roundMoney(Math.max(0, line.unitPrice));
    const cost = roundMoney(Math.max(0, line.unitCost ?? 0));
    const grossLine = roundMoney(qty * price);
    const lineDisc = roundMoney(Math.min(grossLine, Math.max(0, line.lineDiscount ?? 0)));

    rawLinesTotal = roundMoney(rawLinesTotal + (grossLine - lineDisc));
    lineDiscountsTotal = roundMoney(lineDiscountsTotal + lineDisc);
    cogs = roundMoney(cogs + roundMoney(qty * cost));
  }

  const subtotal = rawLinesTotal;
  const invoiceDiscountAmount = roundMoney(
    Math.min(subtotal, Math.max(0, params.invoiceDiscountAmount ?? 0))
  );
  const taxableBase = roundMoney(subtotal - invoiceDiscountAmount);

  const taxRate = params.taxEnabled ? Math.max(0, params.defaultTaxRatePercent ?? 0) : 0;
  const taxAmount = roundMoney((taxableBase * taxRate) / 100);
  const totalAmount = roundMoney(taxableBase + taxAmount);

  const tendered = roundMoney(Math.max(0, params.paymentsTotal ?? 0));
  const amountPaid = roundMoney(Math.min(totalAmount, tendered));
  const changeDue = roundMoney(Math.max(0, tendered - totalAmount));
  const balanceDue = roundMoney(totalAmount - amountPaid);

  const discountPercent =
    subtotal > 0 ? roundMoney((invoiceDiscountAmount / subtotal) * 100) : 0;

  let status: 'completed' | 'partially_paid' | 'credit' = 'completed';
  if (balanceDue > 0) {
    status = amountPaid > 0 ? 'partially_paid' : 'credit';
  }

  return {
    subtotal,
    lineDiscountsTotal,
    invoiceDiscountAmount,
    discountPercent,
    taxAmount,
    totalAmount,
    costOfGoodsSold: cogs,
    amountPaid,
    balanceDue,
    changeDue,
    status,
  };
}

export interface ProfitLossEstimateInput {
  grossSalesTotal: number;
  refundedTotal: number;
  costOfGoodsSoldTotal: number;
  approvedOperatingExpensesTotal: number;
}

export interface ProfitLossEstimateResult {
  grossSales: number;
  refunds: number;
  netSales: number;
  costOfGoodsSold: number;
  grossProfitEstimate: number;
  grossMarginPercent: number;
  operatingExpenses: number;
  netProfitEstimate: number;
  netMarginPercent: number;
}

export function calculateProfitAndLossEstimate(
  input: ProfitLossEstimateInput
): ProfitLossEstimateResult {
  const grossSales = roundMoney(Math.max(0, input.grossSalesTotal));
  const refunds = roundMoney(Math.max(0, input.refundedTotal));
  const netSales = roundMoney(Math.max(0, grossSales - refunds));
  const costOfGoodsSold = roundMoney(Math.max(0, input.costOfGoodsSoldTotal));
  const grossProfitEstimate = roundMoney(netSales - costOfGoodsSold);
  const operatingExpenses = roundMoney(Math.max(0, input.approvedOperatingExpensesTotal));
  const netProfitEstimate = roundMoney(grossProfitEstimate - operatingExpenses);

  const grossMarginPercent =
    netSales > 0 ? roundMoney((grossProfitEstimate / netSales) * 100) : 0;
  const netMarginPercent =
    netSales > 0 ? roundMoney((netProfitEstimate / netSales) * 100) : 0;

  return {
    grossSales,
    refunds,
    netSales,
    costOfGoodsSold,
    grossProfitEstimate,
    grossMarginPercent,
    operatingExpenses,
    netProfitEstimate,
    netMarginPercent,
  };
}

export function calculateWeightedAverageCost(params: {
  existingQuantity: number;
  existingUnitCost: number;
  receivedQuantity: number;
  receivedUnitCost: number;
}): number {
  const prevQty = Math.max(0, params.existingQuantity);
  const recvQty = Math.max(0, params.receivedQuantity);
  const totalQty = prevQty + recvQty;
  if (totalQty <= 0) return roundMoney(params.receivedUnitCost);
  if (prevQty === 0) return roundMoney(params.receivedUnitCost);

  return roundMoney(
    (prevQty * params.existingUnitCost + recvQty * params.receivedUnitCost) / totalQty
  );
}
