'use client';

import { useState, useMemo, useTransition } from 'react';
import Link from 'next/link';
import {
  Plus,
  Edit3,
  Archive,
  Tags,
  Search,
  Calculator,
  Upload,
  Download,
  History,
} from 'lucide-react';
import {
  upsertProductAction,
  archiveProductAction,
  createCategoryAction,
  createUnitAction,
} from '@/actions/catalog';
import {
  calculateLandedCost,
  calculateSmartPricing,
  type PricingMethod,
} from '@/lib/finance/costing';
import { Card, CardContent } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCurrency, formatNumber } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import type { SupportedLocale } from '@/i18n';

export interface ProductListItem {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  description: string | null;
  category_id: string | null;
  category_name: string | null;
  unit_id: string | null;
  unit_abbr: string | null;
  supplier_id: string | null;
  supplier_name: string | null;
  purchase_price: number;
  selling_price: number;
  minimum_selling_price?: number;
  last_selling_price?: number;
  dozens_per_carton?: number;
  pieces_per_dozen?: number;
  minimum_stock_level: number;
  quantity_on_hand: number;
  status: 'active' | 'archived' | 'draft';
}

export function ProductsManager({
  locale,
  currency,
  activeBranchId,
  products,
  categories,
  units,
  suppliers,
}: {
  locale: SupportedLocale;
  currency: string;
  activeBranchId: string;
  products: ProductListItem[];
  categories: { id: string; name: string }[];
  units: { id: string; name: string; abbreviation: string }[];
  suppliers: { id: string; name: string }[];
}) {
  const isSo = locale === 'so';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'archived'>('active');

  const [modalOpen, setModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductListItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Form fields
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [sellingPrice, setSellingPrice] = useState('0');
  const [minimumSellingPrice, setMinimumSellingPrice] = useState('0');
  const [minimumStock, setMinimumStock] = useState('5');
  const [initialQuantity, setInitialQuantity] = useState('0');

  // Inline Interactive Cost & Profit Calculator inside Add/Edit Product Modal (Section 6)
  const [useCalc, setUseCalc] = useState(false);
  const [calcCartons, setCalcCartons] = useState('1');
  const [calcCartonPrice, setCalcCartonPrice] = useState('200');
  const [calcLoadingFee, setCalcLoadingFee] = useState('10');
  const [calcTransport, setCalcTransport] = useState('0');
  const [calcDozensPerCarton, setCalcDozensPerCarton] = useState('20');
  const [calcPiecesPerDozen, setCalcPiecesPerDozen] = useState('12');
  const [calcMethod, setCalcMethod] = useState<PricingMethod>('fixed_profit');
  const [calcDesiredProfit, setCalcDesiredProfit] = useState('3');

  const inlineLanded = useMemo(
    () =>
      calculateLandedCost({
        cartonsPurchased: Number(calcCartons) || 1,
        purchasePricePerCarton: Number(calcCartonPrice) || 0,
        loadingFeePerCarton: Number(calcLoadingFee) || 0,
        transportationCost: Number(calcTransport) || 0,
        dozensPerCarton: Number(calcDozensPerCarton) || 1,
        piecesPerDozen: Number(calcPiecesPerDozen) || 12,
      }),
    [calcCartons, calcCartonPrice, calcLoadingFee, calcTransport, calcDozensPerCarton, calcPiecesPerDozen]
  );

  const inlinePricing = useMemo(
    () =>
      calculateSmartPricing({
        unitCost: inlineLanded.costPerDozen,
        pricingMethod: calcMethod,
        desiredProfitValue: Number(calcDesiredProfit) || 0,
        manualSellingPrice: Number(sellingPrice) || 0,
        dozensPerCarton: inlineLanded.dozensPerCarton,
        totalSellingUnits: inlineLanded.totalDozens,
      }),
    [inlineLanded, calcMethod, calcDesiredProfit, sellingPrice]
  );

  // Category/Unit quick form
  const [newCatName, setNewCatName] = useState('');
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitAbbr, setNewUnitAbbr] = useState('');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSku(`SKU-${Math.floor(1000 + Math.random() * 9000)}`);
    setBarcode('');
    setDescription('');
    setCategoryId(categories[0]?.id || '');
    setUnitId(units[0]?.id || '');
    setSupplierId('');
    setPurchasePrice('0');
    setSellingPrice('0');
    setMinimumSellingPrice('0');
    setMinimumStock('5');
    setInitialQuantity('0');
    setUseCalc(false);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: ProductListItem) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode || '');
    setDescription(p.description || '');
    setCategoryId(p.category_id || '');
    setUnitId(p.unit_id || '');
    setSupplierId(p.supplier_id || '');
    setPurchasePrice(String(p.purchase_price));
    setSellingPrice(String(p.selling_price));
    setMinimumSellingPrice(String(p.minimum_selling_price || 0));
    setMinimumStock(String(p.minimum_stock_level));
    setCalcDozensPerCarton(String(p.dozens_per_carton || 1));
    setCalcPiecesPerDozen(String(p.pieces_per_dozen || 12));
    setInitialQuantity('0');
    setUseCalc(false);
    setError(null);
    setModalOpen(true);
  };

  const filtered = products.filter((p) => {
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (categoryFilter !== 'all' && p.category_id !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const totalValuation = filtered.reduce(
    (sum, p) => sum + Math.max(0, p.quantity_on_hand) * p.purchase_price,
    0
  );

  return (
    <div className="space-y-5">
      {/* Action Bar */}
      <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isSo ? 'Raadi magaca, SKU ama Barcode...' : 'Search name, SKU or barcode...'
              }
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-brand-blue focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium"
          >
            <option value="all">{isSo ? 'Dhammaan Qaybaha' : 'All Categories'}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'active' | 'all' | 'archived')}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium"
          >
            <option value="active">{isSo ? 'Shaqeynaya' : 'Active'}</option>
            <option value="archived">{isSo ? 'La Kaydiyay' : 'Archived'}</option>
            <option value="all">{isSo ? 'Dhammaan' : 'All'}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/app/costing"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <Calculator className="h-4 w-4 text-brand-blue" />
            {isSo ? 'Xisaabiyaha Qiimaha' : 'Cost Calculator'}
          </Link>
          <Link
            href="/app/products/import"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <Upload className="h-4 w-4" />
            {isSo ? 'Soo Geli (Import)' : 'Bulk Import'}
          </Link>
          <Link
            href="/app/products/export"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <Download className="h-4 w-4" />
            {isSo ? 'Dhoofi (Export)' : 'Bulk Export'}
          </Link>
          <Button variant="outline" size="sm" onClick={() => setCatModalOpen(true)}>
            <Tags className="h-4 w-4" />
            {isSo ? 'Qaybaha' : 'Categories'}
          </Button>
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {isSo ? 'Ku Dar Alaab' : 'Add Product'}
          </Button>
        </div>
      </div>

      {/* Stock Valuation Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs">
        <span className="text-slate-600">
          {isSo ? 'Tirada Alaabta La Soo Bandhigay:' : 'Showing Products:'}{' '}
          <strong className="text-brand-navy">{filtered.length}</strong>
        </span>
        <span className="text-slate-600">
          {isSo ? 'Qiimaha Kaydka (Stock Valuation @ Cost):' : 'Stock Valuation (At Cost):'}{' '}
          <strong className="text-brand-navy tabular-nums">
            {formatCurrency(totalValuation, currency, locale)}
          </strong>
        </span>
      </div>

      {/* Products Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isSo ? 'Alaabta' : 'Product'}</TableHead>
                <TableHead>SKU / Barcode</TableHead>
                <TableHead>{isSo ? 'Qaybta' : 'Category'}</TableHead>
                <TableHead>{isSo ? 'Qiimaha Dhabta ah' : 'Unit Cost'}</TableHead>
                <TableHead>{isSo ? 'Qiimaha Iibinta' : 'Selling / Min'}</TableHead>
                <TableHead>{isSo ? 'Kaydka Hadda' : 'On Hand'}</TableHead>
                <TableHead>{isSo ? 'Xaaladda' : 'Status'}</TableHead>
                <TableHead className="text-right">{isSo ? 'Ficilada' : 'Actions'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    {isSo
                      ? 'Wax alaab ah lama helin. Guji "Ku Dar Alaab" ama "Soo Geli (Import)".'
                      : 'No products match this filter. Click "Add Product" or "Bulk Import".'}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((p) => {
                  const isLow = p.quantity_on_hand <= p.minimum_stock_level;
                  const minFloor = Math.max(p.minimum_selling_price || 0, p.last_selling_price || 0);
                  return (
                    <TableRow key={p.id}>
                      <TableCell>
                        <p className="font-semibold text-brand-navy">{p.name}</p>
                        {p.supplier_name && (
                          <p className="text-[11px] text-slate-500">{p.supplier_name}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <div>{p.sku}</div>
                        {p.barcode && <div className="text-[11px] text-slate-400">{p.barcode}</div>}
                      </TableCell>
                      <TableCell className="text-xs">{p.category_name || '—'}</TableCell>
                      <TableCell className="tabular-nums text-xs">
                        {formatCurrency(p.purchase_price, currency, locale)}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold tabular-nums text-brand-navy">
                          {formatCurrency(p.selling_price, currency, locale)}
                        </div>
                        {minFloor > 0 && (
                          <div className="text-[11px] font-medium text-amber-700">
                            Min: {formatCurrency(minFloor, currency, locale)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.quantity_on_hand <= 0 ? 'danger' : isLow ? 'warning' : 'success'}>
                          {formatNumber(p.quantity_on_hand, locale)} {p.unit_abbr || 'pcs'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.status === 'active' ? 'info' : 'default'}>
                          {p.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/app/products/${p.id}/cost-history`}
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-brand-blue"
                            title={isSo ? 'Taariikhda Qiimaha' : 'Cost History'}
                          >
                            <History className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-brand-blue"
                            title="Edit"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {p.status !== 'archived' && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                startTransition(async () => {
                                  await archiveProductAction(p.id);
                                });
                              }}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              title="Archive"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add / Edit Product Modal WITH Integrated Interactive Cost & Profit Calculator */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? isSo
              ? 'Wax ka Beddel Alaabta'
              : 'Edit Product'
            : isSo
              ? 'Ku Dar Alaab Cusub'
              : 'Add New Product'
        }
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              label={isSo ? 'Magaca Alaabta' : 'Product Name'}
            />
            <Input
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              label="SKU"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              label="Barcode (EAN/UPC)"
              placeholder="Optional"
            />
            <Select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              label={isSo ? 'Qaybta' : 'Category'}
            >
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              label={isSo ? 'Halbeegga' : 'Unit'}
            >
              <option value="">—</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.abbreviation})
                </option>
              ))}
            </Select>
          </div>

          {/* Toggle Interactive Product Cost & Profit Calculator */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-brand-navy">
                <Calculator className="h-4 w-4 text-brand-blue" />
                <span>
                  {isSo
                    ? 'Xisaabiyaha Qiimaha iyo Faa\'iidada Alaabta'
                    : 'Product Cost & Profit Calculator'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setUseCalc((prev) => !prev)}
                className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-brand-blue border border-blue-200 hover:bg-blue-50"
              >
                {useCalc
                  ? isSo
                    ? 'Qari Xisaabiyaha'
                    : 'Hide Calculator'
                  : isSo
                    ? 'Fur Xisaabiyaha Kartoonka'
                    : 'Calculate from Carton Cost'}
              </button>
            </div>

            {useCalc && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <Input
                    type="number"
                    value={calcCartons}
                    onChange={(e) => setCalcCartons(e.target.value)}
                    label="Cartons"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={calcCartonPrice}
                    onChange={(e) => setCalcCartonPrice(e.target.value)}
                    label="Price/Carton"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={calcLoadingFee}
                    onChange={(e) => setCalcLoadingFee(e.target.value)}
                    label="Loading/Carton"
                  />
                  <Input
                    type="number"
                    step="0.01"
                    value={calcTransport}
                    onChange={(e) => setCalcTransport(e.target.value)}
                    label="Transport/Extra"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <Input
                    type="number"
                    value={calcDozensPerCarton}
                    onChange={(e) => setCalcDozensPerCarton(e.target.value)}
                    label="Dozens/Carton"
                  />
                  <Input
                    type="number"
                    value={calcPiecesPerDozen}
                    onChange={(e) => setCalcPiecesPerDozen(e.target.value)}
                    label="Pieces/Dozen"
                  />
                  <Select
                    value={calcMethod}
                    onChange={(e) => setCalcMethod(e.target.value as PricingMethod)}
                    label="Profit Method"
                  >
                    <option value="fixed_profit">Fixed Profit ($)</option>
                    <option value="markup_percent">Markup (%)</option>
                    <option value="margin_percent">Margin (%)</option>
                  </Select>
                  <Input
                    type="number"
                    step="0.01"
                    value={calcDesiredProfit}
                    onChange={(e) => setCalcDesiredProfit(e.target.value)}
                    label="Desired Profit"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-navy px-3.5 py-2.5 text-xs text-white">
                  <div className="flex flex-wrap gap-4">
                    <span>
                      Carton: <strong>${inlineLanded.costPerCarton.toFixed(2)}</strong>
                    </span>
                    <span>
                      Dozen: <strong className="text-brand-green">${inlineLanded.costPerDozen.toFixed(2)}</strong>
                    </span>
                    <span>
                      Piece: <strong>${inlineLanded.costPerPiece.toFixed(3)}</strong>
                    </span>
                    <span>
                      Sell: <strong className="text-brand-green">${inlinePricing.sellingPrice.toFixed(2)}</strong>
                    </span>
                    <span>
                      Min: <strong>${inlinePricing.minimumSellingPrice.toFixed(2)}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPurchasePrice(String(inlineLanded.costPerDozen));
                      setSellingPrice(String(inlinePricing.sellingPrice));
                      setMinimumSellingPrice(String(inlinePricing.minimumSellingPrice));
                      if (!editing) setInitialQuantity(String(inlineLanded.totalDozens));
                    }}
                    className="rounded bg-brand-green px-2.5 py-1 text-[11px] font-extrabold text-brand-navy"
                  >
                    {isSo ? 'Buuxi Qiimaha ↓' : 'Apply Values ↓'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <Input
              type="number"
              step="0.01"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              label={`${isSo ? 'Qiimaha Dhabta (Cost)' : 'Unit Cost'} (${currency})`}
            />
            <Input
              type="number"
              step="0.01"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              label={`${isSo ? 'Qiimaha Iibinta' : 'Selling Price'} (${currency})`}
            />
            <Input
              type="number"
              step="0.01"
              value={minimumSellingPrice}
              onChange={(e) => setMinimumSellingPrice(e.target.value)}
              label={`${isSo ? 'Qiimaha Ugu Yar (Min)' : 'Min Selling Price'} (${currency})`}
            />
            <Input
              type="number"
              value={minimumStock}
              onChange={(e) => setMinimumStock(e.target.value)}
              label={isSo ? 'Digniinta Kaydka' : 'Reorder Alert Qty'}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              label={isSo ? 'Alaab-qeybiyaha' : 'Preferred Supplier'}
            >
              <option value="">—</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            {!editing && (
              <Input
                type="number"
                value={initialQuantity}
                onChange={(e) => setInitialQuantity(e.target.value)}
                label={isSo ? 'Tirada Furitaanka (Opening Stock)' : 'Opening Stock Quantity'}
              />
            )}
          </div>

          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            label={isSo ? 'Faahfaahin' : 'Description'}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await upsertProductAction({
                    id: editing?.id,
                    name,
                    sku,
                    barcode,
                    description,
                    categoryId,
                    unitId,
                    supplierId,
                    purchasePrice: Number(purchasePrice),
                    sellingPrice: Number(sellingPrice),
                    minimumSellingPrice: Number(minimumSellingPrice),
                    lastSellingPrice: Number(minimumSellingPrice),
                    recommendedSellingPrice: useCalc
                      ? inlinePricing.recommendedSellingPrice
                      : Number(sellingPrice),
                    dozensPerCarton: Number(calcDozensPerCarton) || 1,
                    piecesPerDozen: Number(calcPiecesPerDozen) || 12,
                    pricingMethod: calcMethod,
                    desiredProfitValue: Number(calcDesiredProfit) || 0,
                    latestCostPerCarton: useCalc ? inlineLanded.costPerCarton : Number(purchasePrice),
                    latestCostPerDozen: useCalc ? inlineLanded.costPerDozen : Number(purchasePrice),
                    latestCostPerPiece: useCalc
                      ? inlineLanded.costPerPiece
                      : Number((Number(purchasePrice) / 12).toFixed(4)),
                    minimumStockLevel: Number(minimumStock),
                    initialQuantity: editing ? 0 : Number(initialQuantity),
                    branchId: activeBranchId,
                    status: 'active',
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setModalOpen(false);
                });
              }}
            >
              {isPending
                ? isSo
                  ? 'Waa la kaydinayaa...'
                  : 'Saving...'
                : isSo
                  ? 'Kaydi Alaabta'
                  : 'Save Product'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Categories & Units Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={isSo ? 'Maamul Qaybaha & Halbeegyada' : 'Manage Categories & Units'}
      >
        <div className="space-y-6">
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-brand-navy">
              {isSo ? 'Ku Dar Qayb Cusub (Category)' : 'Add Product Category'}
            </h4>
            <div className="flex gap-2">
              <Input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder={isSo ? 'Tusaale: Cabitaanno' : 'e.g. Beverages'}
              />
              <Button
                size="md"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await createCategoryAction(newCatName);
                    if (res.ok) setNewCatName('');
                  });
                }}
              >
                {isSo ? 'Ku Dar' : 'Add'}
              </Button>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <h4 className="text-sm font-bold text-brand-navy">
              {isSo ? 'Ku Dar Halbeeg Cusub (Unit)' : 'Add Unit of Measure'}
            </h4>
            <div className="grid grid-cols-3 gap-2">
              <Input
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                placeholder="Dozen"
              />
              <Input
                value={newUnitAbbr}
                onChange={(e) => setNewUnitAbbr(e.target.value)}
                placeholder="doz"
              />
              <Button
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await createUnitAction(newUnitName, newUnitAbbr, false);
                    if (res.ok) {
                      setNewUnitName('');
                      setNewUnitAbbr('');
                    }
                  });
                }}
              >
                {isSo ? 'Ku Dar' : 'Add'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
