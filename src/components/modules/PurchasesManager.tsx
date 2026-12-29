'use client';

import { useState, useTransition } from 'react';
import { Plus, PackageCheck } from 'lucide-react';
import {
  createPurchaseOrderAction,
  receivePurchaseOrderGoodsAction,
} from '@/actions/operations';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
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
import { formatCurrency, formatDate } from '@/lib/utils/format';
import type { SupportedLocale } from '@/i18n';

export interface PurchaseOrderRow {
  id: string;
  po_number: string;
  supplier_name: string;
  supplier_invoice_number: string | null;
  status: string;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  created_at: string;
  items: {
    id: string;
    product_name: string;
    ordered_quantity: number;
    received_quantity: number;
    unit_cost: number;
  }[];
}

export function PurchasesManager({
  locale,
  currency,
  activeBranchId,
  suppliers,
  products,
  orders,
}: {
  locale: SupportedLocale;
  currency: string;
  activeBranchId: string;
  suppliers: { id: string; name: string }[];
  products: { id: string; name: string; purchase_price: number }[];
  orders: PurchaseOrderRow[];
}) {
  const isSo = locale === 'so';
  const [createOpen, setCreateOpen] = useState(false);
  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrderRow | null>(null);
  const [idemKey, setIdemKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Create PO form
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [supplierInvoice, setSupplierInvoice] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [selectedProdId, setSelectedProdId] = useState(products[0]?.id || '');
  const [orderQty, setOrderQty] = useState('10');
  const [unitCost, setUnitCost] = useState(
    String(products[0]?.purchase_price || 0)
  );
  const [lines, setLines] = useState<
    { productId: string; productName: string; orderedQuantity: number; unitCost: number }[]
  >([]);

  const addLine = () => {
    const prod = products.find((p) => p.id === selectedProdId);
    if (!prod || Number(orderQty) <= 0) return;
    setLines((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        orderedQuantity: Number(orderQty),
        unitCost: Number(unitCost),
      },
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button
          size="sm"
          onClick={() => {
            setLines([]);
            setError(null);
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          {isSo ? 'Abuur Dalab Iibsi (PO)' : 'Create Purchase Order'}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PO #</TableHead>
                <TableHead>{isSo ? 'Alaab-qeybiyaha' : 'Supplier'}</TableHead>
                <TableHead>{isSo ? 'Qaansheegta' : 'Supplier Inv'}</TableHead>
                <TableHead>{isSo ? 'Taariikhda' : 'Date'}</TableHead>
                <TableHead>{isSo ? 'Wadarta' : 'Total'}</TableHead>
                <TableHead>{isSo ? 'Haraaga' : 'Payable'}</TableHead>
                <TableHead>{isSo ? 'Xaaladda' : 'Status'}</TableHead>
                <TableHead className="text-right">{isSo ? 'Guddoon' : 'Receive'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    {isSo ? 'Dalab iibsi weli lama samayn.' : 'No purchase orders recorded yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                orders.map((po) => (
                  <TableRow key={po.id}>
                    <TableCell className="font-bold text-brand-navy">{po.po_number}</TableCell>
                    <TableCell className="font-medium">{po.supplier_name}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {po.supplier_invoice_number || '—'}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(po.created_at, locale)}
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">
                      {formatCurrency(po.total_amount, currency, locale)}
                    </TableCell>
                    <TableCell className="tabular-nums text-amber-700">
                      {formatCurrency(po.balance_due, currency, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          po.status === 'received'
                            ? 'success'
                            : po.status === 'partially_received'
                              ? 'warning'
                              : 'info'
                        }
                      >
                        {po.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {po.status !== 'received' && po.status !== 'cancelled' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReceiveTarget(po);
                            setIdemKey(`grn-${po.id}-${Date.now()}`);
                            setError(null);
                          }}
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          {isSo ? 'Guddoon Alaabta' : 'Receive Goods'}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Purchase Order Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={isSo ? 'Dalab Cusub oo Iibsi (Purchase Order)' : 'New Purchase Order'}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          {error && <div className="rounded bg-red-50 p-2 text-xs text-red-700">{error}</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              label={isSo ? 'Alaab-qeybiyaha' : 'Supplier'}
            >
              <option value="">—</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Input
              value={supplierInvoice}
              onChange={(e) => setSupplierInvoice(e.target.value)}
              label={isSo ? 'Lambarka Qaansheegta' : 'Supplier Invoice #'}
            />
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              label={isSo ? 'Taariikhda Bixinta' : 'Payment Due Date'}
            />
          </div>

          <div className="grid grid-cols-1 items-end gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-4">
            <Select
              value={selectedProdId}
              onChange={(e) => {
                setSelectedProdId(e.target.value);
                const found = products.find((p) => p.id === e.target.value);
                if (found) setUnitCost(String(found.purchase_price));
              }}
              label={isSo ? 'Alaabta' : 'Product'}
            >
              <option value="">—</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Input
              type="number"
              value={orderQty}
              onChange={(e) => setOrderQty(e.target.value)}
              label={isSo ? 'Tirada' : 'Qty'}
            />
            <Input
              type="number"
              step="0.01"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              label={isSo ? 'Qiimaha Xabbadda' : 'Unit Cost'}
            />
            <Button type="button" variant="outline" onClick={addLine}>
              + {isSo ? 'Ku Dar' : 'Add Line'}
            </Button>
          </div>

          {lines.length > 0 && (
            <div className="space-y-1.5 text-xs">
              {lines.map((l, idx) => (
                <div
                  key={idx}
                  className="flex justify-between rounded border border-slate-200 px-3 py-2"
                >
                  <span>
                    {l.productName} × {l.orderedQuantity} @ {formatCurrency(l.unitCost, currency, locale)}
                  </span>
                  <strong>
                    {formatCurrency(l.orderedQuantity * l.unitCost, currency, locale)}
                  </strong>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending || lines.length === 0}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await createPurchaseOrderAction({
                    branchId: activeBranchId,
                    supplierId,
                    supplierInvoiceNumber: supplierInvoice,
                    dueDate,
                    items: lines.map((l) => ({
                      productId: l.productId,
                      orderedQuantity: l.orderedQuantity,
                      unitCost: l.unitCost,
                    })),
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setCreateOpen(false);
                });
              }}
            >
              {isSo ? 'Abuur Dalabka' : 'Submit Purchase Order'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Idempotent Receive Goods Modal */}
      <Modal
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={isSo ? 'Guddoon Alaabta & Geli Kaydka' : 'Receive Goods into Inventory'}
      >
        {receiveTarget && (
          <div className="space-y-4 text-xs">
            {error && <div className="rounded bg-red-50 p-2 text-red-700">{error}</div>}
            <p className="text-slate-600">
              {isSo
                ? ' xaqiiji guddoonka alaabta ee PO '
                : 'Confirm receipt of remaining items on '}
              <strong>{receiveTarget.po_number}</strong>. Idempotency protection prevents duplicate stock additions if retried.
            </p>
            <div className="space-y-2">
              {receiveTarget.items.map((it) => (
                <div
                  key={it.id}
                  className="flex justify-between rounded-lg border border-slate-200 p-2.5"
                >
                  <span>{it.product_name}</span>
                  <span>
                    Receiving:{' '}
                    <strong>{it.ordered_quantity - it.received_quantity}</strong>
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReceiveTarget(null)}>
                {isSo ? 'Jooji' : 'Cancel'}
              </Button>
              <Button
                disabled={isPending}
                onClick={() => {
                  setError(null);
                  startTransition(async () => {
                    const res = await receivePurchaseOrderGoodsAction({
                      purchaseOrderId: receiveTarget.id,
                      idempotencyKey: idemKey,
                      items: receiveTarget.items
                        .filter((i) => i.ordered_quantity - i.received_quantity > 0)
                        .map((i) => ({
                          purchase_order_item_id: i.id,
                          received_quantity: i.ordered_quantity - i.received_quantity,
                        })),
                    });
                    if (!res.ok) setError(res.error || 'Error');
                    else setReceiveTarget(null);
                  });
                }}
              >
                {isSo ? 'Xaqiiji Guddoonka & Kaydka' : 'Confirm Goods Receipt'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
