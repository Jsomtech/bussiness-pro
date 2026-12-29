/**
 * GANACSI PRO — DECIMAL-SAFE PRODUCT COSTING, MULTI-UNIT PACKAGING,
 * SMART PRICING, MINIMUM PRICE CONTROL & FIFO VALUATION ENGINE
 *
 * All calculations use scaled integer rounding (4-decimal precision for unit costs
 * like $0.875/piece, 2-decimal precision for invoice/batch totals) to prevent
 * IEEE-754 floating-point drift.
 */

export const PACKAGING_UNITS = [
  'container',
  'pallet',
  'carton',
  'box',
  'dozen',
  'pack',
  'piece',
  'kg',
  'liter',
  'custom',
] as const;

export type PackagingUnit = (typeof PACKAGING_UNITS)[number];

export type PricingMethod =
  | 'fixed_profit'
  | 'markup_percent'
  | 'margin_percent'
  | 'manual';

export type CostAllocationMethod =
  | 'per_carton'
  | 'equal_per_carton'
  | 'proportional_by_value'
  | 'manual';

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function round4(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

export interface LandedCostInput {
  cartonsPurchased: number;
  purchasePricePerCarton: number;
  loadingFeePerCarton?: number;
  transportationCost?: number;
  shippingCost?: number;
  customsCost?: number;
  warehouseHandlingCost?: number;
  otherAdditionalCost?: number;
  dozensPerCarton: number;
  piecesPerDozen?: number;
}

export interface LandedCostBreakdown {
  cartonsPurchased: number;
  dozensPerCarton: number;
  piecesPerDozen: number;
  piecesPerCarton: number;
  totalDozens: number;
  totalPieces: number;
  totalPurchaseCost: number;
  totalLoadingCost: number;
  totalOtherAdditionalCosts: number;
  totalAdditionalCosts: number;
  totalLandedCost: number;
  costPerCarton: number;
  costPerDozen: number;
  costPerPiece: number;
}

export function calculateLandedCost(input: LandedCostInput): LandedCostBreakdown {
  const cartons = Math.max(0.0001, Number(input.cartonsPurchased) || 0);
  const pricePerCarton = Math.max(0, Number(input.purchasePricePerCarton) || 0);
  const loadingPerCarton = Math.max(0, Number(input.loadingFeePerCarton) || 0);
  const transport = Math.max(0, Number(input.transportationCost) || 0);
  const shipping = Math.max(0, Number(input.shippingCost) || 0);
  const customs = Math.max(0, Number(input.customsCost) || 0);
  const warehouse = Math.max(0, Number(input.warehouseHandlingCost) || 0);
  const other = Math.max(0, Number(input.otherAdditionalCost) || 0);

  const dozensPerCarton = Math.max(0.0001, Number(input.dozensPerCarton) || 1);
  const piecesPerDozen = Math.max(0.0001, Number(input.piecesPerDozen) || 12);

  const piecesPerCarton = round4(dozensPerCarton * piecesPerDozen);
  const totalDozens = round4(cartons * dozensPerCarton);
  const totalPieces = round4(cartons * piecesPerCarton);

  const totalPurchaseCost = round2(cartons * pricePerCarton);
  const totalLoadingCost = round2(cartons * loadingPerCarton);
  const totalOtherAdditionalCosts = round2(
    transport + shipping + customs + warehouse + other
  );
  const totalAdditionalCosts = round2(totalLoadingCost + totalOtherAdditionalCosts);
  const totalLandedCost = round2(totalPurchaseCost + totalAdditionalCosts);

  const costPerCarton = round4(totalLandedCost / cartons);
  const costPerDozen = round4(costPerCarton / dozensPerCarton);
  const costPerPiece = round4(costPerDozen / piecesPerDozen);

  return {
    cartonsPurchased: round4(cartons),
    dozensPerCarton: round4(dozensPerCarton),
    piecesPerDozen: round4(piecesPerDozen),
    piecesPerCarton,
    totalDozens,
    totalPieces,
    totalPurchaseCost,
    totalLoadingCost,
    totalOtherAdditionalCosts,
    totalAdditionalCosts,
    totalLandedCost,
    costPerCarton,
    costPerDozen,
    costPerPiece,
  };
}

export interface BatchAllocationItemInput {
  id: string;
  cartons: number;
  purchasePricePerCarton: number;
  manualAmount?: number;
}

export interface BatchAllocationResult {
  id: string;
  allocatedAmount: number;
  sharePercent: number;
}

/**
 * Allocates shared shipment expenses (transport, shipping, customs, warehouse, etc.)
 * across multiple purchased products so that sum(allocatedAmount) === totalExpense
 * down to the exact cent.
 */
export function allocateBatchAdditionalCosts(params: {
  items: BatchAllocationItemInput[];
  totalExpense: number;
  method: 'equal_per_carton' | 'proportional_by_value' | 'manual';
}): { ok: boolean; error?: string; allocations: BatchAllocationResult[] } {
  const total = round2(Math.max(0, Number(params.totalExpense) || 0));
  if (params.items.length === 0) {
    return { ok: true, allocations: [] };
  }

  if (total === 0) {
    return {
      ok: true,
      allocations: params.items.map((it) => ({
        id: it.id,
        allocatedAmount: 0,
        sharePercent: 0,
      })),
    };
  }

  if (params.method === 'manual') {
    const manualSum = round2(
      params.items.reduce((acc, it) => acc + Math.max(0, Number(it.manualAmount) || 0), 0)
    );
    if (Math.abs(manualSum - total) > 0.01) {
      return {
        ok: false,
        error: `Manual allocations (${manualSum.toFixed(2)}) must equal total additional expenses (${total.toFixed(2)}).`,
        allocations: [],
      };
    }
    return {
      ok: true,
      allocations: params.items.map((it) => {
        const amt = round2(Math.max(0, Number(it.manualAmount) || 0));
        return {
          id: it.id,
          allocatedAmount: amt,
          sharePercent: round2((amt / total) * 100),
        };
      }),
    };
  }

  const weights = params.items.map((it) => {
    const cartons = Math.max(0, Number(it.cartons) || 0);
    if (params.method === 'equal_per_carton') {
      return cartons;
    }
    return cartons * Math.max(0, Number(it.purchasePricePerCarton) || 0);
  });

  const weightSum = weights.reduce((a, b) => a + b, 0);
  const effectiveWeights = weightSum > 0 ? weights : params.items.map(() => 1);
  const effectiveSum = effectiveWeights.reduce((a, b) => a + b, 0);

  let runningAllocated = 0;
  const allocations: BatchAllocationResult[] = params.items.map((it, idx) => {
    const isLast = idx === params.items.length - 1;
    const share = effectiveWeights[idx] / effectiveSum;
    const allocated = isLast
      ? round2(total - runningAllocated)
      : round2(total * share);
    runningAllocated = round2(runningAllocated + allocated);
    return {
      id: it.id,
      allocatedAmount: allocated,
      sharePercent: round2(share * 100),
    };
  });

  return { ok: true, allocations };
}

export interface SmartPricingInput {
  unitCost: number;
  pricingMethod: PricingMethod;
  desiredProfitValue: number; // Fixed $ amount OR Markup % OR Margin %
  manualSellingPrice?: number;
  dozensPerCarton?: number;
  totalSellingUnits?: number;
  customMinimumSellingPrice?: number;
  customLastSellingPrice?: number;
  customRecommendedPrice?: number;
}

export interface SmartPricingResult {
  unitCost: number;
  pricingMethod: PricingMethod;
  sellingPrice: number;
  recommendedSellingPrice: number;
  standardSellingPrice: number;
  minimumSellingPrice: number;
  lastSellingPrice: number;
  profitPerUnit: number;
  markupPercent: number;
  marginPercent: number;
  profitPerCarton: number;
  expectedTotalRevenue: number;
  expectedTotalProfit: number;
}

/**
 * Calculates Smart Selling Price & Expected Profits:
 * - Fixed Profit:    Selling Price = Cost + Desired Profit
 * - Markup %:        Selling Price = Cost × (1 + Markup% / 100)
 * - Profit Margin %: Selling Price = Cost / (1 - Margin% / 100)
 * - Manual:          Uses custom selling price and back-calculates profit, markup & margin
 */
export function calculateSmartPricing(input: SmartPricingInput): SmartPricingResult {
  const unitCost = round4(Math.max(0, Number(input.unitCost) || 0));
  const val = Math.max(0, Number(input.desiredProfitValue) || 0);
  const dozensPerCarton = Math.max(0.0001, Number(input.dozensPerCarton) || 1);
  const totalSellingUnits = Math.max(0, Number(input.totalSellingUnits) || 0);

  let sellingPrice = unitCost;

  if (input.pricingMethod === 'fixed_profit') {
    sellingPrice = round2(unitCost + val);
  } else if (input.pricingMethod === 'markup_percent') {
    sellingPrice = round2(unitCost * (1 + val / 100));
  } else if (input.pricingMethod === 'margin_percent') {
    const safeMargin = Math.min(99.9, val);
    sellingPrice = safeMargin >= 99.9 ? round2(unitCost * 10) : round2(unitCost / (1 - safeMargin / 100));
  } else {
    sellingPrice = round2(Math.max(0, Number(input.manualSellingPrice) || 0));
  }

  const profitPerUnit = round4(sellingPrice - unitCost);
  const markupPercent = unitCost > 0 ? round2((profitPerUnit / unitCost) * 100) : 0;
  const marginPercent = sellingPrice > 0 ? round2((profitPerUnit / sellingPrice) * 100) : 0;

  // Smart defaults for Recommended (+5% cushion above standard) and Minimum (Cost + 5% safety floor)
  const recommendedSellingPrice =
    input.customRecommendedPrice !== undefined && input.customRecommendedPrice > 0
      ? round2(input.customRecommendedPrice)
      : round2(Math.max(sellingPrice, unitCost * 1.05));

  const minimumSellingPrice =
    input.customMinimumSellingPrice !== undefined && input.customMinimumSellingPrice >= 0
      ? round2(input.customMinimumSellingPrice)
      : round2(Math.min(sellingPrice, round2(unitCost * 1.05)));

  const lastSellingPrice =
    input.customLastSellingPrice !== undefined && input.customLastSellingPrice >= 0
      ? round2(input.customLastSellingPrice)
      : minimumSellingPrice;

  const profitPerCarton = round2(profitPerUnit * dozensPerCarton);
  const expectedTotalRevenue = round2(sellingPrice * totalSellingUnits);
  const expectedTotalProfit = round2(profitPerUnit * totalSellingUnits);

  return {
    unitCost,
    pricingMethod: input.pricingMethod,
    sellingPrice,
    recommendedSellingPrice,
    standardSellingPrice: sellingPrice,
    minimumSellingPrice,
    lastSellingPrice,
    profitPerUnit,
    markupPercent,
    marginPercent,
    profitPerCarton,
    expectedTotalRevenue,
    expectedTotalProfit,
  };
}

export type PriceControlStatus =
  | 'ok'
  | 'below_standard_warning'
  | 'below_minimum_authorized'
  | 'below_minimum_blocked';

export function evaluateSellingPriceControl(params: {
  proposedUnitPrice: number;
  standardSellingPrice: number;
  minimumSellingPrice: number;
  lastSellingPrice?: number;
  canOverrideMinimumPrice: boolean;
}): {
  status: PriceControlStatus;
  floorPrice: number;
  warningMessageEn?: string;
  warningMessageSo?: string;
} {
  const proposed = round4(params.proposedUnitPrice);
  const standard = round4(Math.max(0, params.standardSellingPrice || 0));
  const floorPrice = round4(
    Math.max(0, params.minimumSellingPrice || 0, params.lastSellingPrice || 0)
  );

  if (floorPrice > 0 && proposed + 0.0001 < floorPrice) {
    if (params.canOverrideMinimumPrice) {
      return {
        status: 'below_minimum_authorized',
        floorPrice,
        warningMessageEn: `Price ($${proposed.toFixed(2)}) is below minimum ($${floorPrice.toFixed(2)}). Proceeding with Owner/Manager override (logged).`,
        warningMessageSo: `Qiimuhu ($${proposed.toFixed(2)}) wuxuu ka hooseeyaa qiimaha ugu yar ($${floorPrice.toFixed(2)}). Waxaa lagu ansixiyay awoodda Mulkiilaha/Maamulaha.`,
      };
    }
    return {
      status: 'below_minimum_blocked',
      floorPrice,
      warningMessageEn: `Blocked: Price ($${proposed.toFixed(2)}) cannot fall below the minimum selling price ($${floorPrice.toFixed(2)}) without Owner or Manager authorization.`,
      warningMessageSo: `Lama Oggola: Qiimaha iibinta ($${proposed.toFixed(2)}) kama hoos mari karo qiimaha ugu yar ($${floorPrice.toFixed(2)}) iyadoon ogolaansho Mulkiile/Maamule jirin.`,
    };
  }

  if (standard > 0 && proposed + 0.0001 < standard) {
    return {
      status: 'below_standard_warning',
      floorPrice,
      warningMessageEn: `Notice: Price ($${proposed.toFixed(2)}) is below standard price ($${standard.toFixed(2)}), but above minimum ($${floorPrice.toFixed(2)}).`,
      warningMessageSo: `Digniin: Qiimuhu ($${proposed.toFixed(2)}) wuxuu ka hooseeyaa qiimaha caadiga ah ($${standard.toFixed(2)}), laakiin wuu ka sarreeyaa qiimaha ugu yar.`,
    };
  }

  return { status: 'ok', floorPrice };
}

export interface FifoBatchInput {
  id: string;
  remainingUnits: number;
  unitCost: number;
}

/**
 * Computes FIFO Cost of Goods Sold across chronological purchase batches
 * without overwriting historical unit costs.
 */
export function calculateFifoCogs(
  batchesOldestFirst: FifoBatchInput[],
  quantitySold: number
): {
  totalCogs: number;
  averageFifoUnitCost: number;
  consumptions: { batchId: string; consumedUnits: number; unitCost: number }[];
} {
  let remainingToFulfill = Math.max(0, quantitySold);
  let totalCogs = 0;
  const consumptions: { batchId: string; consumedUnits: number; unitCost: number }[] = [];

  for (const batch of batchesOldestFirst) {
    if (remainingToFulfill <= 0) break;
    const avail = Math.max(0, batch.remainingUnits);
    if (avail <= 0) continue;

    const take = Math.min(avail, remainingToFulfill);
    totalCogs = round2(totalCogs + round2(take * batch.unitCost));
    remainingToFulfill = round4(remainingToFulfill - take);
    consumptions.push({
      batchId: batch.id,
      consumedUnits: take,
      unitCost: batch.unitCost,
    });
  }

  const fulfilled = Math.max(0, quantitySold - remainingToFulfill);
  const averageFifoUnitCost = fulfilled > 0 ? round4(totalCogs / fulfilled) : 0;

  return {
    totalCogs,
    averageFifoUnitCost,
    consumptions,
  };
}
