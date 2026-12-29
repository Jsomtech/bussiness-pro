'use client';

import { useState, useTransition } from 'react';
import { Printer, RotateCcw } from 'lucide-react';
import { processSaleReturnAction } from '@/actions/pos';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import type { SupportedLocale } from '@/i18n';

export function ReceiptAndReturnControls({
  locale,
  saleId,
  canRefund,
  items,
}: {
  locale: SupportedLocale;
  saleId: string;
  canRefund: boolean;
  items: {
    id: string;
    product_name_snapshot: string;
    quantity: number;
    returned_quantity: number;
  }[];
}) {
  const isSo = locale === 'so';
  const [returnOpen, setReturnOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(true);
  const [refundMethod, setRefundMethod] = useState('cash');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const eligibleItems = items.filter((i) => i.quantity - i.returned_quantity > 0);

  return (
    <div className="no-print flex flex-wrap items-center gap-2.5">
      <Button variant="primary" size="sm" onClick={() => window.print()}>
        <Printer className="h-4 w-4" />
        {isSo ? 'Daabac / Kaydi PDF' : 'Print / Save PDF Receipt'}
      </Button>

      {canRefund && eligibleItems.length > 0 && (
        <Button variant="outline" size="sm" onClick={() => setReturnOpen(true)}>
          <RotateCcw className="h-4 w-4" />
          {isSo ? 'Maamul Alaab Celin (Return)' : 'Process Return / Refund'}
        </Button>
      )}

      <Modal
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        title={isSo ? 'Alaab Celin & Lacag Celin' : 'Process Sale Return & Refund'}
      >
        <div className="space-y-4 text-xs">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-red-700">{error}</div>
          )}
          <div className="space-y-2">
            {eligibleItems.map((it) => {
              const maxRet = it.quantity - it.returned_quantity;
              return (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-2.5"
                >
                  <div>
                    <p className="font-semibold text-brand-navy">
                      {it.product_name_snapshot}
                    </p>
                    <p className="text-slate-500">Max returnable: {maxRet}</p>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={maxRet}
                    value={quantities[it.id] || 0}
                    onChange={(e) =>
                      setQuantities((prev) => ({
                        ...prev,
                        [it.id]: Math.min(maxRet, Math.max(0, Number(e.target.value))),
                      }))
                    }
                    className="h-9 w-20 rounded border border-slate-300 px-2 text-right font-semibold"
                  />
                </div>
              );
            })}
          </div>

          <Input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            label={isSo ? 'Sababta Alaab Celinta' : 'Reason for Return (Required)'}
          />

          <Select
            value={refundMethod}
            onChange={(e) => setRefundMethod(e.target.value)}
            label={isSo ? 'Habka Lacag Celinta' : 'Refund Method'}
          >
            <option value="cash">Cash</option>
            <option value="evc_plus">EVC Plus</option>
            <option value="zaad">Zaad</option>
            <option value="sahal">Sahal</option>
            <option value="bank_transfer">Bank Transfer</option>
          </Select>

          <label className="flex items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={restock}
              onChange={(e) => setRestock(e.target.checked)}
            />
            <span>
              {isSo
                ? 'Dib ugu celi alaabta kaydka laanta'
                : 'Restock returned items into branch inventory'}
            </span>
          </label>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReturnOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                const selected = Object.entries(quantities)
                  .filter(([, q]) => q > 0)
                  .map(([sale_item_id, quantity]) => ({ sale_item_id, quantity }));

                startTransition(async () => {
                  const res = await processSaleReturnAction({
                    saleId,
                    reason,
                    restockItems: restock,
                    refundMethod: refundMethod as 'cash' | 'evc_plus' | 'zaad' | 'sahal' | 'bank_transfer',
                    items: selected,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setReturnOpen(false);
                });
              }}
            >
              {isSo ? 'Ansixi Soo Celinta' : 'Confirm Return'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
