'use client';

import { useState, useTransition } from 'react';
import { ArrowLeftRight, ClipboardCheck, PlusCircle } from 'lucide-react';
import {
  recordStockMovementAction,
  recordPhysicalStockCountAction,
} from '@/actions/catalog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
import { formatDate, formatNumber } from '@/lib/utils/format';
import type { SupportedLocale } from '@/i18n';
import type { BranchSummary } from '@/lib/auth/context';

export interface MovementRow {
  id: string;
  product_name: string;
  sku: string;
  branch_name: string;
  movement_type: string;
  quantity_delta: number;
  quantity_before: number;
  quantity_after: number;
  reason: string;
  created_at: string;
}

export function InventoryManager({
  locale,
  activeBranchId,
  branches,
  products,
  movements,
}: {
  locale: SupportedLocale;
  activeBranchId: string;
  branches: BranchSummary[];
  products: { id: string; name: string; sku: string; qty: number }[];
  movements: MovementRow[];
}) {
  const isSo = locale === 'so';
  const [adjOpen, setAdjOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [countOpen, setCountOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [productId, setProductId] = useState(products[0]?.id || '');
  const [branchId, setBranchId] = useState(activeBranchId || branches[0]?.id || '');
  const [destBranchId, setDestBranchId] = useState(
    branches.find((b) => b.id !== activeBranchId)?.id || ''
  );
  const [movementType, setMovementType] = useState<'adjustment_in' | 'adjustment_out'>(
    'adjustment_in'
  );
  const [quantity, setQuantity] = useState('1');
  const [countedQuantity, setCountedQuantity] = useState('0');
  const [reason, setReason] = useState('');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setError(null);
            setAdjOpen(true);
          }}
        >
          <PlusCircle className="h-4 w-4" />
          {isSo ? 'Guddoon / Sixid Kayd' : 'Receive / Adjust Stock'}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setError(null);
            setCountOpen(true);
          }}
        >
          <ClipboardCheck className="h-4 w-4" />
          {isSo ? 'Tirinta Kaydka (Stock Count)' : 'Physical Stock Count'}
        </Button>

        {branches.length > 1 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setError(null);
              setTransferOpen(true);
            }}
          >
            <ArrowLeftRight className="h-4 w-4" />
            {isSo ? 'U Wareeji Laan Kale' : 'Transfer Between Branches'}
          </Button>
        )}
      </div>

      {/* Immutable Stock Movement Ledger */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isSo
              ? 'Diiwaanka Dhaqdhaqaaqa Kaydka (Immutable Stock Movement Ledger)'
              : 'Immutable Stock Movement Ledger'}
          </CardTitle>
          <CardDescription>
            {isSo
              ? 'Dhaqdhaqaaq kasta oo kaydka ah waa la diiwaangeliyaa lamana tirtiri karo si loo ilaaliyo hufnaanta xisaabta.'
              : 'Append-only audit trail of every stock receipt, POS deduction, return, transfer, and count variance.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isSo ? 'Taariikhda' : 'Timestamp'}</TableHead>
                <TableHead>{isSo ? 'Alaabta' : 'Product'}</TableHead>
                <TableHead>{isSo ? 'Laanta' : 'Branch'}</TableHead>
                <TableHead>{isSo ? 'Nooca' : 'Type'}</TableHead>
                <TableHead>{isSo ? 'Isbeddelka' : 'Delta'}</TableHead>
                <TableHead>{isSo ? 'Hore → Hadda' : 'Before → After'}</TableHead>
                <TableHead>{isSo ? 'Sababta / Tixraaca' : 'Reason / Reference'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    {isSo ? 'Weli wax dhaqdhaqaaq kayd ah ma jiro.' : 'No stock movements recorded yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(m.created_at, locale, true)}
                    </TableCell>
                    <TableCell>
                      <p className="font-semibold text-brand-navy">{m.product_name}</p>
                      <p className="text-[11px] text-slate-400">{m.sku}</p>
                    </TableCell>
                    <TableCell className="text-xs">{m.branch_name}</TableCell>
                    <TableCell>
                      <Badge variant={m.quantity_delta > 0 ? 'success' : 'warning'}>
                        {m.movement_type}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={`font-bold tabular-nums ${
                        m.quantity_delta > 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {m.quantity_delta > 0 ? '+' : ''}
                      {formatNumber(m.quantity_delta, locale)}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-slate-600">
                      {formatNumber(m.quantity_before, locale)} →{' '}
                      <strong>{formatNumber(m.quantity_after, locale)}</strong>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-slate-600">
                      {m.reason}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Stock Adjustment Modal */}
      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title={isSo ? 'Diiwaangeli Sixitaan Kayd' : 'Receive or Adjust Stock'}
      >
        <div className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</div>
          )}
          <Select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            label={isSo ? 'Laanta' : 'Branch'}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            label={isSo ? 'Alaabta' : 'Product'}
          >
            <option value="">—</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku}) — On Hand: {p.qty}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Select
              value={movementType}
              onChange={(e) =>
                setMovementType(e.target.value as 'adjustment_in' | 'adjustment_out')
              }
              label={isSo ? 'Nooca Sixitaanka' : 'Adjustment Direction'}
            >
              <option value="adjustment_in">
                {isSo ? 'Ku Dar Kayd (+)' : 'Stock In / Addition (+)'}
              </option>
              <option value="adjustment_out">
                {isSo ? 'Ka Jar Kayd / Xumaaday (-)' : 'Stock Out / Shrinkage (-)'}
              </option>
            </Select>
            <Input
              type="number"
              step="0.01"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              label={isSo ? 'Tirada' : 'Quantity'}
            />
          </div>
          <Input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            label={isSo ? 'Sababta (Qasab)' : 'Reason (Required for Ledger)'}
            placeholder={
              isSo ? 'Tusaale: Alaab cusub oo la keenay' : 'e.g. Restock delivery or damaged goods'
            }
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAdjOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await recordStockMovementAction({
                    productId,
                    branchId,
                    movementType,
                    quantity: Number(quantity),
                    reason,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else {
                    setReason('');
                    setAdjOpen(false);
                  }
                });
              }}
            >
              {isSo ? 'Kaydi Dhaqdhaqaaqa' : 'Commit to Ledger'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Inter-Branch Transfer Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title={isSo ? 'Wareejinta Kaydka ee Laamaha' : 'Inter-Branch Stock Transfer'}
      >
        <div className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              label={isSo ? 'Ka Qaad Laanta' : 'From Source Branch'}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
            <Select
              value={destBranchId}
              onChange={(e) => setDestBranchId(e.target.value)}
              label={isSo ? 'U Gee Laanta' : 'To Destination Branch'}
            >
              <option value="">—</option>
              {branches
                .filter((b) => b.id !== branchId)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </Select>
          </div>
          <Select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            label={isSo ? 'Alaabta' : 'Product'}
          >
            <option value="">—</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </Select>
          <Input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            label={isSo ? 'Tirada La Wareejinayo' : 'Transfer Quantity'}
          />
          <Input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            label={isSo ? 'Sababta / Tixraaca Gaadiidka' : 'Transfer Note / Dispatch Reference'}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTransferOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await recordStockMovementAction({
                    productId,
                    branchId,
                    movementType: 'transfer_out',
                    quantity: Number(quantity),
                    reason,
                    destinationBranchId: destBranchId,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setTransferOpen(false);
                });
              }}
            >
              {isSo ? 'Wareeji Hadda' : 'Execute Transfer'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Physical Stock Count Modal */}
      <Modal
        open={countOpen}
        onClose={() => setCountOpen(false)}
        title={isSo ? 'Tirinta Tooska ah ee Kaydka' : 'Physical Stock Count Reconciliation'}
      >
        <div className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-xs text-red-700">{error}</div>
          )}
          <Select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            label={isSo ? 'Laanta' : 'Branch'}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            label={isSo ? 'Alaabta La Tiriyay' : 'Product Counted'}
          >
            <option value="">—</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — Expected: {p.qty}
              </option>
            ))}
          </Select>
          <Input
            type="number"
            value={countedQuantity}
            onChange={(e) => setCountedQuantity(e.target.value)}
            label={isSo ? 'Tirada Dhabta ah ee La Helay' : 'Actual Physical Counted Qty'}
          />
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            label={isSo ? 'Faahfaahin' : 'Count Notes'}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCountOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await recordPhysicalStockCountAction({
                    branchId,
                    productId,
                    countedQuantity: Number(countedQuantity),
                    notes: reason,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setCountOpen(false);
                });
              }}
            >
              {isSo ? 'Ansixi Tirinta' : 'Record Count & Reconcile'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
