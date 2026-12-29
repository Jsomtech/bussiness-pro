'use client';

import { useState, useTransition, useMemo } from 'react';
import Link from 'next/link';
import {
  Barcode,
  Plus,
  Minus,
  Trash2,
  UserPlus,
  CheckCircle2,
  Printer,
  ShoppingCart,
} from 'lucide-react';
import {
  completePosSaleAction,
  quickCreateCustomerInPosAction,
} from '@/actions/pos';
import { calculateSaleTotals, roundMoney } from '@/lib/finance/calculations';
import { evaluateSellingPriceControl } from '@/lib/finance/costing';
import { formatCurrency, formatNumber } from '@/lib/utils/format';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { cn } from '@/lib/utils/cn';
import type { Dictionary, SupportedLocale } from '@/i18n';

export interface PosProduct {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  image_url: string | null;
  category_id: string | null;
  selling_price: number;
  standard_selling_price?: number;
  minimum_selling_price?: number;
  last_selling_price?: number;
  purchase_price: number;
  quantity_on_hand: number;
}

interface CartItem {
  product: PosProduct;
  quantity: number;
  unitPrice: number;
}

export function PosTerminal({
  locale,
  t,
  currency,
  branchId,
  branchName,
  tenantName,
  taxEnabled,
  defaultTaxRate,
  enabledPaymentMethods,
  products,
  categories,
  initialCustomers,
  canOverrideMinPrice = false,
}: {
  locale: SupportedLocale;
  t: Dictionary;
  currency: string;
  branchId: string;
  branchName: string;
  tenantName: string;
  taxEnabled: boolean;
  defaultTaxRate: number;
  enabledPaymentMethods: string[];
  products: PosProduct[];
  categories: { id: string; name: string }[];
  initialCustomers: { id: string; full_name: string; phone: string }[];
  canOverrideMinPrice?: boolean;
}) {
  const isSo = locale === 'so';
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customers, setCustomers] = useState(initialCustomers);
  const [customerId, setCustomerId] = useState<string>('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<string>(
    enabledPaymentMethods[0] || 'cash'
  );
  const [amountPaidInput, setAmountPaidInput] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<'full' | 'partial' | 'credit'>('full');
  const [paymentReference, setPaymentReference] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `pos-${Date.now()}-${Math.random()}`
  );

  const [error, setError] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<{
    saleId: string;
    invoiceNumber: string;
    totalAmount: number;
    amountPaid: number;
    balanceDue: number;
    items: CartItem[];
    method: string;
    reference: string;
  } | null>(null);
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [isPending, startTransition] = useTransition();

  const addToCart = (product: PosProduct) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1 };
        return updated;
      }
      return [...prev, { product, quantity: 1, unitPrice: product.selling_price }];
    });
  };

  const updateUnitPrice = (productId: string, nextPrice: number) => {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, unitPrice: Math.max(0, nextPrice) }
          : item
      )
    );
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && query.trim()) {
      e.preventDefault();
      const q = query.trim().toLowerCase();
      const exact = products.find(
        (p) =>
          (p.barcode && p.barcode.toLowerCase() === q) ||
          p.sku.toLowerCase() === q
      );
      if (exact) {
        addToCart(exact);
        setQuery('');
      }
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCat !== 'all' && p.category_id !== selectedCat) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [products, selectedCat, query]);

  const cartPriceEvaluations = useMemo(() => {
    return cart.map((item) => ({
      productId: item.product.id,
      productName: item.product.name,
      ...evaluateSellingPriceControl({
        proposedUnitPrice: item.unitPrice,
        standardSellingPrice: item.product.standard_selling_price ?? item.product.selling_price,
        minimumSellingPrice: item.product.minimum_selling_price ?? 0,
        lastSellingPrice: item.product.last_selling_price ?? 0,
        canOverrideMinimumPrice: canOverrideMinPrice,
      }),
    }));
  }, [cart, canOverrideMinPrice]);

  const hasBlockedMinimumPrice = cartPriceEvaluations.some(
    (e) => e.status === 'below_minimum_blocked'
  );

  const previewTotals = useMemo(() => {
    const baseTotals = calculateSaleTotals({
      lines: cart.map((c) => ({
        productId: c.product.id,
        quantity: c.quantity,
        unitPrice: c.unitPrice,
        unitCost: c.product.purchase_price,
      })),
      invoiceDiscountAmount: Number(discountAmount) || 0,
      taxEnabled,
      defaultTaxRatePercent: defaultTaxRate,
      paymentsTotal: 0,
    });

    let effectivePaid = baseTotals.totalAmount;
    if (paymentMode === 'credit') {
      effectivePaid = 0;
    } else if (paymentMode === 'partial') {
      effectivePaid = roundMoney(Math.max(0, Number(amountPaidInput) || 0));
    }

    return calculateSaleTotals({
      lines: cart.map((c) => ({
        productId: c.product.id,
        quantity: c.quantity,
        unitPrice: c.unitPrice,
        unitCost: c.product.purchase_price,
      })),
      invoiceDiscountAmount: Number(discountAmount) || 0,
      taxEnabled,
      defaultTaxRatePercent: defaultTaxRate,
      paymentsTotal: effectivePaid,
    });
  }, [cart, discountAmount, taxEnabled, defaultTaxRate, paymentMode, amountPaidInput]);

  const resetForNextSale = () => {
    setCart([]);
    setDiscountAmount('0');
    setAmountPaidInput('');
    setPaymentMode('full');
    setPaymentReference('');
    setPayerPhone('');
    setCustomerId('');
    setDueDate('');
    setCompletedSale(null);
    setError(null);
    setIdempotencyKey(
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `pos-${Date.now()}-${Math.random()}`
    );
  };

  const methodsToDisplay =
    enabledPaymentMethods.length > 0
      ? enabledPaymentMethods
      : ['cash', 'evc_plus', 'zaad', 'sahal', 'bank_transfer'];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Product Catalog & Barcode Scanner */}
      <div className="space-y-4 xl:col-span-7">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Barcode className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-brand-blue" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder={t.pos.scanOrSearch}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm shadow-sm focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={cn(
              'whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
              selectedCat === 'all'
                ? 'bg-brand-navy text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            )}
          >
            {isSo ? 'Dhammaan' : 'All Items'} ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCat(cat.id)}
              className={cn(
                'whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                selectedCat === cat.id
                  ? 'bg-brand-navy text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Product Tiles Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center text-xs text-slate-400">
              {isSo
                ? 'Alaab lama helin. Ku dar alaab qaybta "Alaabta & Kaydka".'
                : 'No products found. Add items in Products & Inventory first.'}
            </div>
          ) : (
            filteredProducts.map((prod) => (
              <button
                key={prod.id}
                type="button"
                onClick={() => addToCart(prod)}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all hover:border-brand-blue hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {prod.sku}
                    </span>
                    <Badge
                      variant={
                        prod.quantity_on_hand <= 0
                          ? 'danger'
                          : prod.quantity_on_hand <= 5
                            ? 'warning'
                            : 'default'
                      }
                    >
                      {formatNumber(prod.quantity_on_hand, locale)}
                    </Badge>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-bold text-brand-navy group-hover:text-brand-blue">
                    {prod.name}
                  </p>
                </div>
                <p className="mt-3 text-sm font-extrabold text-brand-blue tabular-nums">
                  {formatCurrency(prod.selling_price, currency, locale)}
                </p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right Cart, Customer, Mobile-Money/Cash Payment & Checkout */}
      <div className="xl:col-span-5">
        <Card className="sticky top-20">
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-brand-blue" />
                <h2 className="text-base font-bold text-brand-navy">{t.pos.cart}</h2>
              </div>
              <span className="text-xs font-medium text-slate-500">{branchName}</span>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {/* Cart Items with Minimum / Last Selling Price Guard */}
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">{t.pos.emptyCart}</p>
              ) : (
                cart.map(({ product, quantity, unitPrice }) => {
                  const evalItem = cartPriceEvaluations.find((e) => e.productId === product.id);
                  return (
                    <div
                      key={product.id}
                      className={cn(
                        'space-y-1.5 rounded-lg border px-3 py-2 text-xs',
                        evalItem?.status === 'below_minimum_blocked'
                          ? 'border-red-300 bg-red-50/70'
                          : evalItem?.status === 'below_standard_warning' ||
                              evalItem?.status === 'below_minimum_authorized'
                            ? 'border-amber-300 bg-amber-50/70'
                            : 'border-slate-100 bg-slate-50/70'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-brand-navy">{product.name}</p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-500">
                              {isSo ? 'Qiime:' : 'Price:'}
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={unitPrice}
                              onChange={(e) => updateUnitPrice(product.id, Number(e.target.value))}
                              className="h-6 w-20 rounded border border-slate-300 bg-white px-1.5 text-xs font-semibold tabular-nums text-brand-navy"
                            />
                            {Number(product.minimum_selling_price || 0) > 0 && (
                              <span className="text-[10px] text-slate-400">
                                Min: {formatCurrency(product.minimum_selling_price, currency, locale)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white hover:bg-slate-100"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center font-bold tabular-nums">{quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white hover:bg-slate-100"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) => prev.filter((i) => i.product.id !== product.id))
                            }
                            className="ml-1 rounded p-1 text-slate-400 hover:text-red-600"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {evalItem && evalItem.status !== 'ok' && (
                        <p
                          className={cn(
                            'text-[11px] font-semibold',
                            evalItem.status === 'below_minimum_blocked'
                              ? 'text-red-700'
                              : 'text-amber-800'
                          )}
                        >
                          {isSo ? evalItem.warningMessageSo : evalItem.warningMessageEn}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Customer Selector + Quick Add */}
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  label={t.pos.customer}
                >
                  <option value="">{t.pos.walkInCustomer}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.phone})
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setQuickCustOpen(true)}
                title={isSo ? 'Diiwaangeli Macmiil Cusub' : 'Quick Add Customer'}
              >
                <UserPlus className="h-4 w-4" />
              </Button>
            </div>

            {/* Discount & Payment Mode */}
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="number"
                step="0.01"
                min="0"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                label={`${t.pos.discount} (${currency})`}
              />
              <Select
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as 'full' | 'partial' | 'credit')
                }
                label={isSo ? 'Nooca Bixinta' : 'Payment Term'}
              >
                <option value="full">{isSo ? 'Bixin Buuxda' : 'Full Payment'}</option>
                <option value="partial">{isSo ? 'Qayb-bixin (Partial)' : 'Partial Payment'}</option>
                <option value="credit">{isSo ? 'Deyn (Credit Sale)' : 'Credit Sale (On Account)'}</option>
              </Select>
            </div>

            {paymentMode === 'partial' && (
              <Input
                type="number"
                step="0.01"
                min="0"
                value={amountPaidInput}
                onChange={(e) => setAmountPaidInput(e.target.value)}
                label={`${t.pos.amountTendered} (${currency})`}
              />
            )}

            {(paymentMode === 'partial' || paymentMode === 'credit') && (
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                label={isSo ? 'Taariikhda Deynta La Bixinayo' : 'Credit Due Date'}
              />
            )}

            {/* Payment Method Pills */}
            {paymentMode !== 'credit' && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700">
                  {isSo ? 'Habka Lacag-bixinta' : 'Payment Method'}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {methodsToDisplay.map((m) => {
                    const label =
                      t.paymentMethods[m as keyof typeof t.paymentMethods] || m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={cn(
                          'rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors',
                          paymentMethod === m
                            ? 'border-brand-blue bg-blue-50 text-brand-navy'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {paymentMethod !== 'cash' && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
                    <Input
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder={isSo ? 'Tixraaca SMS / Ref #' : 'Ref / SMS Txn ID'}
                    />
                    <Input
                      value={payerPhone}
                      onChange={(e) => setPayerPhone(e.target.value)}
                      placeholder={isSo ? 'Lambarka Bixiyaha' : 'Payer Phone (+252...)'}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Totals Breakdown */}
            <div className="space-y-1.5 rounded-xl bg-brand-navy p-4 text-xs text-slate-200">
              <div className="flex justify-between">
                <span>{t.pos.subtotal}</span>
                <span className="tabular-nums">
                  {formatCurrency(previewTotals.subtotal, currency, locale)}
                </span>
              </div>
              {previewTotals.invoiceDiscountAmount > 0 && (
                <div className="flex justify-between text-brand-green">
                  <span>{t.pos.discount}</span>
                  <span className="tabular-nums">
                    -{formatCurrency(previewTotals.invoiceDiscountAmount, currency, locale)}
                  </span>
                </div>
              )}
              {taxEnabled && (
                <div className="flex justify-between">
                  <span>
                    {t.pos.tax} ({defaultTaxRate}%)
                  </span>
                  <span className="tabular-nums">
                    {formatCurrency(previewTotals.taxAmount, currency, locale)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-white/15 pt-2 text-base font-extrabold text-white">
                <span>{t.pos.total}</span>
                <span className="tabular-nums text-brand-green">
                  {formatCurrency(previewTotals.totalAmount, currency, locale)}
                </span>
              </div>
              {previewTotals.balanceDue > 0 && (
                <div className="flex justify-between pt-1 text-amber-300 font-semibold">
                  <span>{t.pos.balanceDue}</span>
                  <span className="tabular-nums">
                    {formatCurrency(previewTotals.balanceDue, currency, locale)}
                  </span>
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={cart.length === 0 || isPending || !branchId || hasBlockedMinimumPrice}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await completePosSaleAction({
                    branchId,
                    customerId: customerId || null,
                    items: cart.map((c) => ({
                      product_id: c.product.id,
                      quantity: c.quantity,
                      unit_price: c.unitPrice,
                      line_discount: 0,
                    })),
                    payments:
                      previewTotals.amountPaid > 0
                        ? [
                            {
                              payment_method: paymentMethod as
                                | 'cash'
                                | 'evc_plus'
                                | 'zaad'
                                | 'sahal'
                                | 'bank_transfer'
                                | 'card'
                                | 'other',
                              amount: previewTotals.amountPaid,
                              transaction_reference: paymentReference,
                              payer_phone: payerPhone,
                            },
                          ]
                        : [],
                    discountAmount: previewTotals.invoiceDiscountAmount,
                    taxAmount: previewTotals.taxAmount,
                    dueDate: dueDate || null,
                    idempotencyKey,
                  });

                  if (!res.ok) {
                    setError(res.error || 'Checkout failed.');
                  } else {
                    setCompletedSale({
                      saleId: res.saleId!,
                      invoiceNumber: res.invoiceNumber!,
                      totalAmount: res.totalAmount!,
                      amountPaid: res.amountPaid!,
                      balanceDue: res.balanceDue!,
                      items: [...cart],
                      method: paymentMethod,
                      reference: paymentReference,
                    });
                  }
                });
              }}
            >
              {isPending
                ? isSo
                  ? 'Waa la xisaabinayaa...'
                  : 'Processing Sale...'
                : t.pos.completeSale}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Quick Create Customer Modal */}
      <Modal
        open={quickCustOpen}
        onClose={() => setQuickCustOpen(false)}
        title={isSo ? 'Diiwaangeli Macmiil Cusub' : 'Quick Register Customer'}
      >
        <div className="space-y-4">
          <Input
            required
            value={newCustName}
            onChange={(e) => setNewCustName(e.target.value)}
            label={isSo ? 'Magaca Macmiilka' : 'Customer Full Name'}
          />
          <Input
            required
            value={newCustPhone}
            onChange={(e) => setNewCustPhone(e.target.value)}
            label={t.common.phone}
            placeholder="+252 61..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setQuickCustOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await quickCreateCustomerInPosAction({
                    fullName: newCustName,
                    phone: newCustPhone,
                  });
                  if (res.ok && res.customer) {
                    setCustomers((prev) => [res.customer!, ...prev]);
                    setCustomerId(res.customer.id);
                    setNewCustName('');
                    setNewCustPhone('');
                    setQuickCustOpen(false);
                  } else if (res.error) {
                    setError(res.error);
                  }
                });
              }}
            >
              {t.common.create}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Instant Receipt Modal */}
      <Modal
        open={Boolean(completedSale)}
        onClose={resetForNextSale}
        title={t.receipt.officialReceipt}
      >
        {completedSale && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-emerald-800 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {isSo ? 'Iibka waa la dhammaystiray:' : 'Sale Completed:'}{' '}
                {completedSale.invoiceNumber}
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="text-center border-b border-dashed border-slate-200 pb-2">
                <p className="text-sm font-extrabold text-brand-navy">{tenantName}</p>
                <p className="text-slate-500">{branchName}</p>
                <p className="font-mono font-semibold text-brand-blue">
                  {completedSale.invoiceNumber}
                </p>
              </div>
              {completedSale.items.map((it) => (
                <div key={it.product.id} className="flex justify-between">
                  <span>
                    {it.product.name} × {it.quantity}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(
                      it.unitPrice * it.quantity,
                      currency,
                      locale
                    )}
                  </span>
                </div>
              ))}
              <div className="border-t border-dashed border-slate-200 pt-2 space-y-1">
                <div className="flex justify-between text-sm font-bold text-brand-navy">
                  <span>{t.receipt.total}</span>
                  <span>
                    {formatCurrency(completedSale.totalAmount, currency, locale)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t.receipt.paid}</span>
                  <span>
                    {formatCurrency(completedSale.amountPaid, currency, locale)}
                  </span>
                </div>
                {completedSale.balanceDue > 0 && (
                  <div className="flex justify-between font-bold text-amber-700">
                    <span>{t.receipt.balance}</span>
                    <span>
                      {formatCurrency(completedSale.balanceDue, currency, locale)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <Link
                href={`/app/sales/${completedSale.saleId}`}
                className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}
              >
                <Printer className="h-4 w-4" />
                {t.pos.downloadPdf}
              </Link>
              <Button variant="primary" onClick={resetForNextSale}>
                {t.pos.newSale}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
