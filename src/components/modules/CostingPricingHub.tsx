'use client';

import { useState, useMemo, useTransition } from 'react';
import Link from 'next/link';
import {
  Calculator,
  Truck,
  ShieldAlert,
  Upload,
  Download,
  History,
  Plus,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import {
  calculateLandedCost,
  calculateSmartPricing,
  allocateBatchAdditionalCosts,
  PACKAGING_UNITS,
  round2,
  type PricingMethod,
} from '@/lib/finance/costing';
import {
  recordLandedCostPurchaseAction,
  updateProductSmartPricingAction,
  updateInventoryValuationMethodAction,
} from '@/actions/costing';
import { formatCurrency, formatNumber } from '@/lib/utils/format';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils/cn';
import type { Dictionary, SupportedLocale } from '@/i18n';

export interface CostingProductSummary {
  id: string;
  name: string;
  sku: string;
  purchase_price: number;
  selling_price: number;
  standard_selling_price: number;
  recommended_selling_price: number;
  minimum_selling_price: number;
  last_selling_price: number;
  dozens_per_carton: number;
  pieces_per_dozen: number;
  purchase_package_unit: string;
  selling_package_unit: string;
  pricing_method: PricingMethod;
  desired_profit_value: number;
  latest_landed_cost_per_carton: number;
  latest_landed_cost_per_dozen: number;
  latest_landed_cost_per_piece: number;
}

interface PurchaseLineDraft {
  productId: string;
  cartons: number;
  pricePerCarton: number;
  loadingPerCarton: number;
  dozensPerCarton: number;
  piecesPerDozen: number;
  manualAdditional: number;
  pricingMethod: PricingMethod;
  desiredProfit: number;
  minPrice: number;
}

export function CostingPricingHub({
  locale,
  t,
  currency,
  activeBranchId,
  valuationMethod,
  products,
  suppliers,
}: {
  locale: SupportedLocale;
  t: Dictionary;
  currency: string;
  activeBranchId: string;
  valuationMethod: 'weighted_average' | 'fifo';
  products: CostingProductSummary[];
  suppliers: { id: string; name: string }[];
}) {
  const isSo = locale === 'so';
  const [activeTab, setActiveTab] = useState<'calculator' | 'purchase' | 'pricing'>('calculator');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // =========================================================================
  // TAB 1: INTERACTIVE PRODUCT COST & PROFIT CALCULATOR
  // =========================================================================
  const [calcProductId, setCalcProductId] = useState(products[0]?.id || '');
  const [purchasePkg, setPurchasePkg] = useState('carton');
  const [sellingPkg, setSellingPkg] = useState('dozen');
  const [cartons, setCartons] = useState('10');
  const [pricePerCarton, setPricePerCarton] = useState('200');
  const [loadingPerCarton, setLoadingPerCarton] = useState('10');
  const [transportCost, setTransportCost] = useState('0');
  const [shippingCost, setShippingCost] = useState('0');
  const [customsCost, setCustomsCost] = useState('0');
  const [warehouseCost, setWarehouseCost] = useState('0');
  const [otherCost, setOtherCost] = useState('0');
  const [dozensPerCarton, setDozensPerCarton] = useState('20');
  const [piecesPerDozen, setPiecesPerDozen] = useState('12');

  const [pricingMethod, setPricingMethod] = useState<PricingMethod>('fixed_profit');
  const [desiredProfit, setDesiredProfit] = useState('3');
  const [manualPrice, setManualPrice] = useState('13.50');
  const [customMinPrice, setCustomMinPrice] = useState('11');
  const [customLastPrice, setCustomLastPrice] = useState('11');
  const [customRecommendedPrice, setCustomRecommendedPrice] = useState('14');

  const calcLanded = useMemo(
    () =>
      calculateLandedCost({
        cartonsPurchased: Number(cartons) || 1,
        purchasePricePerCarton: Number(pricePerCarton) || 0,
        loadingFeePerCarton: Number(loadingPerCarton) || 0,
        transportationCost: Number(transportCost) || 0,
        shippingCost: Number(shippingCost) || 0,
        customsCost: Number(customsCost) || 0,
        warehouseHandlingCost: Number(warehouseCost) || 0,
        otherAdditionalCost: Number(otherCost) || 0,
        dozensPerCarton: Number(dozensPerCarton) || 1,
        piecesPerDozen: Number(piecesPerDozen) || 12,
      }),
    [
      cartons,
      pricePerCarton,
      loadingPerCarton,
      transportCost,
      shippingCost,
      customsCost,
      warehouseCost,
      otherCost,
      dozensPerCarton,
      piecesPerDozen,
    ]
  );

  const calcPricing = useMemo(
    () =>
      calculateSmartPricing({
        unitCost: calcLanded.costPerDozen,
        pricingMethod,
        desiredProfitValue: Number(desiredProfit) || 0,
        manualSellingPrice: Number(manualPrice) || 0,
        dozensPerCarton: calcLanded.dozensPerCarton,
        totalSellingUnits: calcLanded.totalDozens,
        customMinimumSellingPrice: customMinPrice !== '' ? Number(customMinPrice) : undefined,
        customLastSellingPrice: customLastPrice !== '' ? Number(customLastPrice) : undefined,
        customRecommendedPrice:
          customRecommendedPrice !== '' ? Number(customRecommendedPrice) : undefined,
      }),
    [
      calcLanded,
      pricingMethod,
      desiredProfit,
      manualPrice,
      customMinPrice,
      customLastPrice,
      customRecommendedPrice,
    ]
  );

  // =========================================================================
  // TAB 2: MULTI-PRODUCT LANDED-COST PURCHASE & EXPENSE ALLOCATION
  // =========================================================================
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [referenceNo, setReferenceNo] = useState(`INV-IMP-${Date.now().toString().slice(-4)}`);
  const [allocationMethod, setAllocationMethod] = useState<
    'equal_per_carton' | 'proportional_by_value' | 'manual'
  >('equal_per_carton');
  const [batchTransport, setBatchTransport] = useState('0');
  const [batchShipping, setBatchShipping] = useState('0');
  const [batchCustoms, setBatchCustoms] = useState('0');
  const [batchWarehouse, setBatchWarehouse] = useState('0');
  const [batchOther, setBatchOther] = useState('0');
  const [purchaseIdemKey, setPurchaseIdemKey] = useState(() => `lcp-${Date.now()}`);

  const [lines, setLines] = useState<PurchaseLineDraft[]>(() =>
    products[0]
      ? [
          {
            productId: products[0].id,
            cartons: 5,
            pricePerCarton: 200,
            loadingPerCarton: 10,
            dozensPerCarton: products[0].dozens_per_carton || 20,
            piecesPerDozen: products[0].pieces_per_dozen || 12,
            manualAdditional: 0,
            pricingMethod: 'fixed_profit',
            desiredProfit: 3,
            minPrice: 11,
          },
        ]
      : []
  );

  const sharedBatchTotal = round2(
    (Number(batchTransport) || 0) +
      (Number(batchShipping) || 0) +
      (Number(batchCustoms) || 0) +
      (Number(batchWarehouse) || 0) +
      (Number(batchOther) || 0)
  );

  const allocationPreview = useMemo(
    () =>
      allocateBatchAdditionalCosts({
        items: lines.map((l) => ({
          id: l.productId,
          cartons: l.cartons,
          purchasePricePerCarton: l.pricePerCarton,
          manualAmount: l.manualAdditional,
        })),
        totalExpense: sharedBatchTotal,
        method: allocationMethod,
      }),
    [lines, sharedBatchTotal, allocationMethod]
  );

  // =========================================================================
  // TAB 3: VALUATION METHOD STATE
  // =========================================================================
  const [valMethod, setValMethod] = useState<'weighted_average' | 'fifo'>(valuationMethod);

  return (
    <div className="space-y-6">
      {/* Header & Quick Links to Bulk Import & Export */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
            {t.costing.calculatorTitle}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">{t.costing.calculatorSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/app/products/import"
            className={cn(buttonVariants({ variant: 'primary', size: 'sm' }))}
          >
            <Upload className="h-4 w-4" />
            {t.costing.bulkImport}
          </Link>
          <Link
            href="/app/products/export"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <Download className="h-4 w-4" />
            {t.costing.bulkExport}
          </Link>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button
          size="sm"
          variant={activeTab === 'calculator' ? 'navy' : 'outline'}
          onClick={() => setActiveTab('calculator')}
        >
          <Calculator className="h-4 w-4" />
          {t.costing.calculatorTitle}
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'purchase' ? 'navy' : 'outline'}
          onClick={() => setActiveTab('purchase')}
        >
          <Truck className="h-4 w-4" />
          {t.costing.purchaseLandedCost}
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'pricing' ? 'navy' : 'outline'}
          onClick={() => setActiveTab('pricing')}
        >
          <ShieldAlert className="h-4 w-4" />
          {t.costing.smartPricing}
        </Button>
      </div>

      {feedback && (
        <div
          className={cn(
            'flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold',
            feedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          )}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: INTERACTIVE PRODUCT COST & PROFIT CALCULATOR               */}
      {/* ================================================================= */}
      {activeTab === 'calculator' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Inputs */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>{t.costing.calculatorTitle}</CardTitle>
              <CardDescription>
                {isSo
                  ? 'Wax kasta oo aad beddesho si toos ah ayuu u xisaabinayaa qiimaha kartoonka, darzanka, xabbadda, iyo faa\'iidada.'
                  : 'Every field change recalculates carton, dozen, and piece landed costs plus profit projections instantly.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Packaging Hierarchy */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Select
                  value={purchasePkg}
                  onChange={(e) => setPurchasePkg(e.target.value)}
                  label={isSo ? 'Halbeegga Iibsiga' : 'Purchase Package'}
                >
                  {PACKAGING_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u.toUpperCase()}
                    </option>
                  ))}
                </Select>
                <Select
                  value={sellingPkg}
                  onChange={(e) => setSellingPkg(e.target.value)}
                  label={isSo ? 'Halbeegga Iibinta' : 'Selling Unit'}
                >
                  {PACKAGING_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u.toUpperCase()}
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  step="0.01"
                  value={dozensPerCarton}
                  onChange={(e) => setDozensPerCarton(e.target.value)}
                  label={isSo ? 'Darzan / Kartoon' : 'Dozens / Carton'}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={piecesPerDozen}
                  onChange={(e) => setPiecesPerDozen(e.target.value)}
                  label={isSo ? 'Xabbo / Darzan' : 'Pieces / Dozen'}
                />
              </div>

              {/* Purchase & Landed Costs */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  type="number"
                  step="0.01"
                  value={cartons}
                  onChange={(e) => setCartons(e.target.value)}
                  label={isSo ? 'Tirada Kartoonada' : 'Number of Cartons'}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={pricePerCarton}
                  onChange={(e) => setPricePerCarton(e.target.value)}
                  label={`${isSo ? 'Qiimaha Kartoonka' : 'Price / Carton'} (${currency})`}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={loadingPerCarton}
                  onChange={(e) => setLoadingPerCarton(e.target.value)}
                  label={`${isSo ? 'Xammaal / Loading' : 'Loading Fee / Carton'} (${currency})`}
                />
              </div>

              {/* Additional Landed Costs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <Input
                  type="number"
                  step="0.01"
                  value={transportCost}
                  onChange={(e) => setTransportCost(e.target.value)}
                  label={isSo ? 'Gaadiid' : 'Transport'}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={shippingCost}
                  onChange={(e) => setShippingCost(e.target.value)}
                  label={isSo ? 'Shixnad' : 'Shipping'}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={customsCost}
                  onChange={(e) => setCustomsCost(e.target.value)}
                  label={isSo ? 'Canshuur' : 'Customs'}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={warehouseCost}
                  onChange={(e) => setWarehouseCost(e.target.value)}
                  label={isSo ? 'Bakhaar' : 'Warehouse'}
                />
                <Input
                  type="number"
                  step="0.01"
                  value={otherCost}
                  onChange={(e) => setOtherCost(e.target.value)}
                  label={isSo ? 'Kale' : 'Other'}
                />
              </div>

              {/* Smart Pricing Method */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-brand-navy">
                  {t.costing.smartPricing}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    value={pricingMethod}
                    onChange={(e) => setPricingMethod(e.target.value as PricingMethod)}
                    label={isSo ? 'Habka Faa\'iidada' : 'Pricing Method'}
                  >
                    <option value="fixed_profit">{t.costing.fixedProfit}</option>
                    <option value="markup_percent">{t.costing.markupPercent}</option>
                    <option value="margin_percent">{t.costing.marginPercent}</option>
                    <option value="manual">{t.costing.manualPrice}</option>
                  </Select>

                  {pricingMethod === 'manual' ? (
                    <Input
                      type="number"
                      step="0.01"
                      value={manualPrice}
                      onChange={(e) => setManualPrice(e.target.value)}
                      label={`${isSo ? 'Qiimaha Iibinta Gacanta' : 'Manual Selling Price'} (${currency})`}
                    />
                  ) : (
                    <Input
                      type="number"
                      step="0.01"
                      value={desiredProfit}
                      onChange={(e) => setDesiredProfit(e.target.value)}
                      label={
                        pricingMethod === 'fixed_profit'
                          ? `${isSo ? 'Faa\'iidada La Rabo' : 'Desired Profit'} (${currency})`
                          : pricingMethod === 'markup_percent'
                            ? 'Markup % (Selling = Cost × (1 + %))'
                            : 'Profit Margin % (Selling = Cost / (1 - %))'
                      }
                    />
                  )}
                </div>

                {/* Recommended, Minimum & Last Selling Price Controls */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    type="number"
                    step="0.01"
                    value={customRecommendedPrice}
                    onChange={(e) => setCustomRecommendedPrice(e.target.value)}
                    label={isSo ? 'Qiimaha La Taliyay (Rec.)' : 'Recommended Price'}
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={customMinPrice}
                    onChange={(e) => setCustomMinPrice(e.target.value)}
                    label={isSo ? 'Qiimaha Ugu Yar (Min)' : 'Minimum Selling Price'}
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={customLastPrice}
                    onChange={(e) => setCustomLastPrice(e.target.value)}
                    label={isSo ? 'Qiimaha Ugu Dambeeya (Last)' : 'Last Selling Price'}
                  />
                </div>
              </div>

              {/* Save Pricing Directly to an Existing Product */}
              {products.length > 0 && (
                <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
                  <div className="flex-1 min-w-[200px]">
                    <Select
                      value={calcProductId}
                      onChange={(e) => setCalcProductId(e.target.value)}
                      label={isSo ? 'Ku Dabaq Alaabtaan (Apply Pricing)' : 'Apply Smart Pricing to Product'}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    disabled={isPending || !calcProductId}
                    onClick={() => {
                      setFeedback(null);
                      startTransition(async () => {
                        const res = await updateProductSmartPricingAction({
                          productId: calcProductId,
                          purchasePackageUnit: purchasePkg,
                          sellingPackageUnit: sellingPkg,
                          dozensPerCarton: calcLanded.dozensPerCarton,
                          piecesPerDozen: calcLanded.piecesPerDozen,
                          unitCost: calcLanded.costPerDozen,
                          pricingMethod,
                          desiredProfitValue: Number(desiredProfit) || 0,
                          manualSellingPrice: Number(manualPrice) || 0,
                          recommendedSellingPrice: calcPricing.recommendedSellingPrice,
                          minimumSellingPrice: calcPricing.minimumSellingPrice,
                          lastSellingPrice: calcPricing.lastSellingPrice,
                        });
                        setFeedback(
                          res.ok
                            ? {
                                ok: true,
                                text: isSo
                                  ? 'Qiimaha iibinta iyo xadka ugu yar si guul leh ayaa loo cusboonaysiiyay!'
                                  : 'Smart pricing & minimum selling price lock updated on product!',
                              }
                            : { ok: false, text: res.error || 'Error' }
                        );
                      });
                    }}
                  >
                    {isSo ? 'Ku Kaydi Alaabta' : 'Apply to Product'}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right Live Landed Cost & Profit Breakdown Card */}
          <div className="space-y-4 lg:col-span-5">
            <Card className="bg-brand-navy text-white border-brand-secondary">
              <CardHeader className="border-white/10">
                <Badge variant="accent">{t.costing.costBreakdown}</Badge>
                <CardTitle className="mt-2 text-white">
                  {isSo ? 'Natiijada Qiimaha Dhabta ah' : 'Live Landed Cost & Profit Projection'}
                </CardTitle>
                <p className="text-xs text-slate-300">
                  1 {purchasePkg} = {calcLanded.dozensPerCarton} {sellingPkg} ={' '}
                  {calcLanded.piecesPerCarton} pcs • Batch: {calcLanded.totalDozens} {sellingPkg} (
                  {calcLanded.totalPieces} pcs)
                </p>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="space-y-1.5 rounded-xl bg-brand-secondary/70 p-4">
                  <div className="flex justify-between">
                    <span className="text-slate-300">
                      {isSo ? 'Wadarta Qiimaha Iibsiga' : 'Total Purchase Cost'}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatCurrency(calcLanded.totalPurchaseCost, currency, locale)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">
                      {isSo ? 'Wadarta Kharashka Dheeraadka ah' : 'Total Additional Costs'}
                    </span>
                    <span className="font-bold tabular-nums text-amber-300">
                      +{formatCurrency(calcLanded.totalAdditionalCosts, currency, locale)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-white/15 pt-2 text-sm font-extrabold">
                    <span>{isSo ? 'Wadarta Qiimaha Dhabta ah (Landed)' : 'Total Landed Cost'}</span>
                    <span className="text-brand-green tabular-nums">
                      {formatCurrency(calcLanded.totalLandedCost, currency, locale)}
                    </span>
                  </div>
                </div>

                {/* Unit Cost Hierarchy */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-white/10 p-3">
                    <p className="text-[10px] uppercase text-slate-300">Cost / {purchasePkg}</p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      ${calcLanded.costPerCarton.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-brand-blue p-3">
                    <p className="text-[10px] uppercase text-blue-100">Cost / {sellingPkg}</p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      ${calcLanded.costPerDozen.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/10 p-3">
                    <p className="text-[10px] uppercase text-slate-300">Cost / Piece</p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      ${calcLanded.costPerPiece.toFixed(3)}
                    </p>
                  </div>
                </div>

                {/* Selling Prices & Margins */}
                <div className="space-y-2 rounded-xl border border-white/15 p-4">
                  <div className="flex justify-between">
                    <span className="text-slate-300">
                      {isSo ? 'Qiimaha Iibinta (Standard)' : 'Standard Selling Price'}
                    </span>
                    <span className="text-base font-extrabold text-brand-green tabular-nums">
                      {formatCurrency(calcPricing.sellingPrice, currency, locale)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">
                      {isSo ? 'Qiimaha La Taliyay (Recommended)' : 'Recommended Selling Price'}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(calcPricing.recommendedSellingPrice, currency, locale)}
                    </span>
                  </div>
                  <div className="flex justify-between text-amber-300">
                    <span>
                      {isSo ? 'Xadka Qiimaha Ugu Yar (Min/Last)' : 'Minimum / Last Price Lock'}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatCurrency(
                        Math.max(calcPricing.minimumSellingPrice, calcPricing.lastSellingPrice),
                        currency,
                        locale
                      )}
                    </span>
                  </div>
                </div>

                {/* Profit Summary */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-emerald-950/60 border border-emerald-500/30 p-3">
                    <p className="text-[10px] text-emerald-200">
                      {isSo ? 'Faa\'iidada Halkii Unit' : 'Profit / Selling Unit'}
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-brand-green tabular-nums">
                      {formatCurrency(calcPricing.profitPerUnit, currency, locale)}
                    </p>
                    <p className="text-[10px] text-emerald-200">
                      Markup {calcPricing.markupPercent}% • Margin {calcPricing.marginPercent}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-950/60 border border-emerald-500/30 p-3">
                    <p className="text-[10px] text-emerald-200">
                      {isSo ? 'Faa\'iidada Kartoonkiiba' : 'Profit / Carton'}
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-brand-green tabular-nums">
                      {formatCurrency(calcPricing.profitPerCarton, currency, locale)}
                    </p>
                    <p className="text-[10px] text-emerald-200">
                      Batch Total: {formatCurrency(calcPricing.expectedTotalProfit, currency, locale)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: RECORD MULTI-PRODUCT LANDED-COST PURCHASE                  */}
      {/* ================================================================= */}
      {activeTab === 'purchase' && (
        <Card>
          <CardHeader>
            <CardTitle>{t.costing.purchaseLandedCost}</CardTitle>
            <CardDescription>
              {isSo
                ? 'Diiwaangeli shixnad hal alaab ama alaabo badan leh, u qeybi kharashka gaadiidka & canshuurta, oo si toos ah ugu dar kaydka iyo taariikhda qiimaha.'
                : 'Record single or multi-product supplier shipments, allocate shared costs accurately, update stock once, and log batch cost history.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                label={isSo ? 'Alaab-qeybiyaha' : 'Supplier'}
              >
                <option value="">— {isSo ? 'Ikhtiyaari' : 'Optional'} —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                label={isSo ? 'Taariikhda Iibsiga' : 'Purchase Date'}
              />
              <Input
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                label={isSo ? 'Tixraaca Qaansheegta' : 'Invoice / Batch Ref #'}
              />
              <Select
                value={allocationMethod}
                onChange={(e) =>
                  setAllocationMethod(
                    e.target.value as 'equal_per_carton' | 'proportional_by_value' | 'manual'
                  )
                }
                label={isSo ? 'Habka Qeybinta Kharashka' : 'Shared Cost Allocation'}
              >
                <option value="equal_per_carton">
                  {isSo ? 'Si isku mid ah Kartoonkiiba' : 'Equally per Carton'}
                </option>
                <option value="proportional_by_value">
                  {isSo ? 'Saamiga Qiimaha Iibsiga' : 'Proportionally by Purchase Value'}
                </option>
                <option value="manual">
                  {isSo ? 'Gacanta (Manual per Product)' : 'Manually Assigned Amounts'}
                </option>
              </Select>
            </div>

            {/* Shared Shipment Costs */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-brand-navy">
                  {isSo ? 'Kharashaadka Guud ee Shixnadda' : 'Shared Batch Additional Expenses'}
                </p>
                <Badge variant="info">
                  Total Shared: {formatCurrency(sharedBatchTotal, currency, locale)}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <Input type="number" step="0.01" value={batchTransport} onChange={(e) => setBatchTransport(e.target.value)} label={isSo ? 'Gaadiid' : 'Transportation'} />
                <Input type="number" step="0.01" value={batchShipping} onChange={(e) => setBatchShipping(e.target.value)} label={isSo ? 'Shixnad' : 'Shipping'} />
                <Input type="number" step="0.01" value={batchCustoms} onChange={(e) => setBatchCustoms(e.target.value)} label={isSo ? 'Canshuur' : 'Customs'} />
                <Input type="number" step="0.01" value={batchWarehouse} onChange={(e) => setBatchWarehouse(e.target.value)} label={isSo ? 'Bakhaar' : 'Warehouse'} />
                <Input type="number" step="0.01" value={batchOther} onChange={(e) => setBatchOther(e.target.value)} label={isSo ? 'Kale' : 'Other'} />
              </div>
              {!allocationPreview.ok && (
                <p className="text-xs font-semibold text-red-600">{allocationPreview.error}</p>
              )}
            </div>

            {/* Product Lines */}
            <div className="space-y-3">
              {lines.map((line, idx) => {
                const alloc = allocationPreview.allocations.find((a) => a.id === line.productId);
                const landed = calculateLandedCost({
                  cartonsPurchased: line.cartons,
                  purchasePricePerCarton: line.pricePerCarton,
                  loadingFeePerCarton: line.loadingPerCarton,
                  otherAdditionalCost: alloc?.allocatedAmount || 0,
                  dozensPerCarton: line.dozensPerCarton,
                  piecesPerDozen: line.piecesPerDozen,
                });
                const pricing = calculateSmartPricing({
                  unitCost: landed.costPerDozen,
                  pricingMethod: line.pricingMethod,
                  desiredProfitValue: line.desiredProfit,
                  dozensPerCarton: line.dozensPerCarton,
                  totalSellingUnits: landed.totalDozens,
                  customMinimumSellingPrice: line.minPrice,
                });

                const patchLine = (patch: Partial<PurchaseLineDraft>) => {
                  setLines((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                  );
                };

                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-brand-navy">
                        Line #{idx + 1} — Landed Cost/Dozen:{' '}
                        <strong className="text-brand-blue">
                          ${landed.costPerDozen.toFixed(2)}
                        </strong>{' '}
                        | Cost/Piece: <strong>${landed.costPerPiece.toFixed(3)}</strong> | Sell:{' '}
                        <strong className="text-emerald-700">${pricing.sellingPrice.toFixed(2)}</strong>
                      </span>
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                      <div className="col-span-2">
                        <Select
                          value={line.productId}
                          onChange={(e) => patchLine({ productId: e.target.value })}
                          label={isSo ? 'Alaabta' : 'Product'}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </Select>
                      </div>
                      <Input
                        type="number"
                        value={String(line.cartons)}
                        onChange={(e) => patchLine({ cartons: Number(e.target.value) })}
                        label={isSo ? 'Kartoonada' : 'Cartons'}
                      />
                      <Input
                        type="number"
                        step="0.01"
                        value={String(line.pricePerCarton)}
                        onChange={(e) => patchLine({ pricePerCarton: Number(e.target.value) })}
                        label={isSo ? 'Qiime/Kartoon' : 'Price/Carton'}
                      />
                      <Input
                        type="number"
                        step="0.01"
                        value={String(line.loadingPerCarton)}
                        onChange={(e) => patchLine({ loadingPerCarton: Number(e.target.value) })}
                        label={isSo ? 'Loading/Kartoon' : 'Loading Fee'}
                      />
                      <Input
                        type="number"
                        value={String(line.dozensPerCarton)}
                        onChange={(e) => patchLine({ dozensPerCarton: Number(e.target.value) })}
                        label={isSo ? 'Darzan/Kartoon' : 'Dozens/Carton'}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      <Input
                        type="number"
                        value={String(line.piecesPerDozen)}
                        onChange={(e) => patchLine({ piecesPerDozen: Number(e.target.value) })}
                        label="Pieces/Dozen"
                      />
                      <Select
                        value={line.pricingMethod}
                        onChange={(e) =>
                          patchLine({ pricingMethod: e.target.value as PricingMethod })
                        }
                        label={isSo ? 'Habka Faa\'iidada' : 'Profit Type'}
                      >
                        <option value="fixed_profit">Fixed Profit ($)</option>
                        <option value="markup_percent">Markup (%)</option>
                        <option value="margin_percent">Margin (%)</option>
                      </Select>
                      <Input
                        type="number"
                        step="0.01"
                        value={String(line.desiredProfit)}
                        onChange={(e) => patchLine({ desiredProfit: Number(e.target.value) })}
                        label={isSo ? 'Faa\'iidada' : 'Desired Profit'}
                      />
                      <Input
                        type="number"
                        step="0.01"
                        value={String(line.minPrice)}
                        onChange={(e) => patchLine({ minPrice: Number(e.target.value) })}
                        label={isSo ? 'Qiime Ugu Yar' : 'Min Sell Price'}
                      />
                      {allocationMethod === 'manual' ? (
                        <Input
                          type="number"
                          step="0.01"
                          value={String(line.manualAdditional)}
                          onChange={(e) =>
                            patchLine({ manualAdditional: Number(e.target.value) })
                          }
                          label="Manual Alloc ($)"
                        />
                      ) : (
                        <div className="flex flex-col justify-end text-xs text-slate-500 pb-2">
                          <span>Allocated Shared:</span>
                          <strong className="text-brand-navy">
                            {formatCurrency(alloc?.allocatedAmount || 0, currency, locale)} (
                            {alloc?.sharePercent || 0}%)
                          </strong>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              <div className="flex flex-wrap justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={products.length === 0}
                  onClick={() => {
                    const nextProd = products[lines.length % products.length];
                    if (!nextProd) return;
                    setLines((prev) => [
                      ...prev,
                      {
                        productId: nextProd.id,
                        cartons: 5,
                        pricePerCarton: 150,
                        loadingPerCarton: 10,
                        dozensPerCarton: nextProd.dozens_per_carton || 12,
                        piecesPerDozen: nextProd.pieces_per_dozen || 12,
                        manualAdditional: 0,
                        pricingMethod: 'fixed_profit',
                        desiredProfit: 3,
                        minPrice: 11,
                      },
                    ]);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  {isSo ? 'Ku Dar Alaab Kale Shixnadda' : 'Add Another Product to Batch'}
                </Button>

                <Button
                  disabled={
                    isPending || lines.length === 0 || !allocationPreview.ok || !activeBranchId
                  }
                  onClick={() => {
                    setFeedback(null);
                    startTransition(async () => {
                      const res = await recordLandedCostPurchaseAction({
                        branchId: activeBranchId,
                        supplierId: supplierId || null,
                        purchaseDate,
                        referenceNumber: referenceNo,
                        currency,
                        allocationMethod,
                        sharedTransportationCost: Number(batchTransport) || 0,
                        sharedShippingCost: Number(batchShipping) || 0,
                        sharedCustomsCost: Number(batchCustoms) || 0,
                        sharedWarehouseCost: Number(batchWarehouse) || 0,
                        sharedOtherCost: Number(batchOther) || 0,
                        idempotencyKey: purchaseIdemKey,
                        items: lines.map((l) => ({
                          productId: l.productId,
                          cartonsPurchased: l.cartons,
                          purchasePricePerCarton: l.pricePerCarton,
                          loadingFeePerCarton: l.loadingPerCarton,
                          dozensPerCarton: l.dozensPerCarton,
                          piecesPerDozen: l.piecesPerDozen,
                          manualAdditionalCost: l.manualAdditional,
                          pricingMethod: l.pricingMethod,
                          desiredProfitValue: l.desiredProfit,
                          minimumSellingPrice: l.minPrice,
                          lastSellingPrice: l.minPrice,
                        })),
                      });

                      if (res.ok) {
                        setFeedback({
                          ok: true,
                          text: `Batch ${res.batchReference} recorded! Total Landed Cost: ${formatCurrency(res.totalLandedCost, currency, locale)}. Inventory & Cost History updated.`,
                        });
                        setPurchaseIdemKey(`lcp-${Date.now()}`);
                        setReferenceNo(`INV-IMP-${Date.now().toString().slice(-4)}`);
                      } else {
                        setFeedback({ ok: false, text: res.error || 'Error' });
                      }
                    });
                  }}
                >
                  {isPending
                    ? isSo
                      ? 'Waa la xisaabinayaa...'
                      : 'Recording Purchase...'
                    : isSo
                      ? 'Xaqiiji Iibsiga & Cusboonaysii Kaydka'
                      : 'Confirm Purchase & Update Inventory'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ================================================================= */}
      {/* TAB 3: SMART PRICING MATRIX, MIN-PRICE LOCKS & VALUATION POLICY   */}
      {/* ================================================================= */}
      {activeTab === 'pricing' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>
                {isSo ? 'Habka Qiimeynta Kaydka (Inventory Valuation Method)' : 'Inventory Valuation Method'}
              </CardTitle>
              <CardDescription>
                {isSo
                  ? 'Dooro Weighted Average Cost ama FIFO (First-In, First-Out) oo lagu dabaqo dhammaan warbixinada kaydka iyo faa\'iidada.'
                  : 'Select Weighted Average Cost (default) or FIFO (First-In, First-Out) for consistent batch cost tracking.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              <select
                value={valMethod}
                onChange={(e) =>
                  setValMethod(e.target.value as 'weighted_average' | 'fifo')
                }
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-brand-navy"
              >
                <option value="weighted_average">Weighted Average Cost (Default)</option>
                <option value="fifo">FIFO — First-In, First-Out (Batch Chronological)</option>
              </select>
              <Button
                size="sm"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await updateInventoryValuationMethodAction(valMethod);
                    setFeedback(
                      res.ok
                        ? { ok: true, text: `Inventory valuation method set to ${valMethod}.` }
                        : { ok: false, text: res.error || 'Error' }
                    );
                  });
                }}
              >
                {t.common.save}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                {isSo ? 'Shaxda Qiimaha & Xadka Ugu Yar ee Alaabta' : 'Catalog Pricing, Minimum Price Locks & Cost History'}
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Cost/Carton</th>
                    <th className="px-4 py-3">Cost/Dozen</th>
                    <th className="px-4 py-3">Cost/Piece</th>
                    <th className="px-4 py-3">Recommended</th>
                    <th className="px-4 py-3">Standard</th>
                    <th className="px-4 py-3">Min / Last Lock</th>
                    <th className="px-4 py-3 text-right">History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400">
                        {t.common.noData}
                      </td>
                    </tr>
                  ) : (
                    products.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-bold text-brand-navy">{p.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {p.sku} • {formatNumber(p.dozens_per_carton, locale)} doz/ctn
                          </p>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatCurrency(p.latest_landed_cost_per_carton, currency, locale)}
                        </td>
                        <td className="px-4 py-3 font-semibold tabular-nums">
                          {formatCurrency(p.latest_landed_cost_per_dozen || p.purchase_price, currency, locale)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          ${Number(p.latest_landed_cost_per_piece || 0).toFixed(3)}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-600">
                          {formatCurrency(p.recommended_selling_price || p.selling_price, currency, locale)}
                        </td>
                        <td className="px-4 py-3 font-bold tabular-nums text-brand-blue">
                          {formatCurrency(p.selling_price, currency, locale)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="warning">
                            {formatCurrency(
                              Math.max(p.minimum_selling_price, p.last_selling_price),
                              currency,
                              locale
                            )}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/app/products/${p.id}/cost-history`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-brand-navy hover:bg-slate-100"
                          >
                            <History className="h-3.5 w-3.5 text-brand-blue" />
                            {isSo ? 'Taariikhda' : 'History'}
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
