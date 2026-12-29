'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, Scale, ShieldCheck } from 'lucide-react';
import {
  markPaymentReconciledAction,
  createPaymentReconciliationBatchAction,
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
import type { Dictionary, SupportedLocale } from '@/i18n';

export interface PaymentRecordRow {
  id: string;
  direction: 'inbound' | 'outbound';
  payment_method: string;
  transaction_reference: string | null;
  payer_phone: string | null;
  status: string;
  amount: number;
  notes: string | null;
  paid_at: string;
}

export function PaymentsManager({
  locale,
  t,
  currency,
  activeBranchId,
  canReconcile,
  payments,
}: {
  locale: SupportedLocale;
  t: Dictionary;
  currency: string;
  activeBranchId: string;
  canReconcile: boolean;
  payments: PaymentRecordRow[];
}) {
  const isSo = locale === 'so';
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchMethod, setBatchMethod] = useState('evc_plus');
  const [countedTotal, setCountedTotal] = useState('0');
  const [statementRef, setStatementRef] = useState('');
  const [isPending, startTransition] = useTransition();

  const filtered = payments.filter((p) => {
    if (methodFilter !== 'all' && p.payment_method !== methodFilter) return false;
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    return true;
  });

  const expectedBatchTotal = payments
    .filter((p) => p.payment_method === batchMethod && p.direction === 'inbound')
    .reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="space-y-5">
      {/* Important Provider Disclosure per Section 16 */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-slate-700">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
        <div>
          <p className="font-bold text-brand-navy">
            {isSo
              ? 'Habka Diiwaangelinta & Is-waafajinta Lacagaha Moobilka (Manual Reference & Reconciliation)'
              : 'Manual Reference Recording & Statement Reconciliation Mode'}
          </p>
          <p className="mt-0.5">
            {isSo
              ? 'Lacagaha EVC Plus, Zaad, Sahal, iyo Bangiga waxaa lagu diiwaangeliyaa lambarka tixraaca (SMS Reference) si xisaabiyuhu ula hubiyo bayaanka shirkadda isgaarsiinta. Ma jiro API qarsoon ama xog sir ah oo ku jirta browser-ka.'
              : 'EVC Plus, Zaad, Sahal, and Bank transfers are recorded via verified transaction references and reconciled against merchant statements. Direct provider API settlement is gated behind formal merchant credentials and server-only sandbox onboarding.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium"
          >
            <option value="all">{isSo ? 'Dhammaan Hababka' : 'All Methods'}</option>
            <option value="cash">Cash</option>
            <option value="evc_plus">EVC Plus</option>
            <option value="zaad">Zaad</option>
            <option value="sahal">Sahal</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="card">Card</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium"
          >
            <option value="all">{isSo ? 'Dhammaan Xaaladaha' : 'All Statuses'}</option>
            <option value="recorded">Recorded (Pending Check)</option>
            <option value="reconciled">Reconciled (Verified)</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>

        {canReconcile && (
          <Button size="sm" variant="outline" onClick={() => setBatchOpen(true)}>
            <Scale className="h-4 w-4" />
            {isSo ? 'Is-waafaji Bayaanka (Reconcile Statement)' : 'Reconcile Statement'}
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.common.date}</TableHead>
                <TableHead>{isSo ? 'Jihada' : 'Flow'}</TableHead>
                <TableHead>{isSo ? 'Habka' : 'Method'}</TableHead>
                <TableHead>{isSo ? 'Tixraaca / Taleefanka' : 'Reference / Payer'}</TableHead>
                <TableHead>{t.common.amount}</TableHead>
                <TableHead>{t.common.status}</TableHead>
                {canReconcile && (
                  <TableHead className="text-right">{isSo ? 'Hubin' : 'Verify'}</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    {t.common.noData}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(p.paid_at, locale, true)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={p.direction === 'inbound' ? 'success' : 'warning'}>
                        {p.direction === 'inbound'
                          ? isSo
                            ? 'Soo Galay'
                            : 'Inbound'
                          : isSo
                            ? 'Baxay'
                            : 'Outbound'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {t.paymentMethods[
                        p.payment_method as keyof typeof t.paymentMethods
                      ] || p.payment_method}
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-mono">{p.transaction_reference || '—'}</div>
                      {p.payer_phone && (
                        <div className="text-[11px] text-slate-400">{p.payer_phone}</div>
                      )}
                    </TableCell>
                    <TableCell className="font-bold tabular-nums">
                      {formatCurrency(p.amount, currency, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          p.status === 'reconciled'
                            ? 'success'
                            : p.status === 'disputed'
                              ? 'danger'
                              : 'info'
                        }
                      >
                        {p.status}
                      </Badge>
                    </TableCell>
                    {canReconcile && (
                      <TableCell className="text-right">
                        {p.status === 'recorded' && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await markPaymentReconciledAction(p.id, 'reconciled');
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isSo ? 'Xaqiiji' : 'Verify'}
                          </button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        title={isSo ? 'Is-waafajinta Xisaabta & Bayaanka' : 'Statement Reconciliation'}
      >
        <div className="space-y-4 text-xs">
          <Select
            value={batchMethod}
            onChange={(e) => setBatchMethod(e.target.value)}
            label={isSo ? 'Habka Lacag-bixinta' : 'Payment Channel'}
          >
            <option value="evc_plus">EVC Plus</option>
            <option value="zaad">Zaad</option>
            <option value="sahal">Sahal</option>
            <option value="cash">Cash Drawer</option>
            <option value="bank_transfer">Bank Statement</option>
          </Select>

          <div className="rounded-lg bg-slate-50 p-3">
            <span>{isSo ? 'Wadarta Nidaamka Ku Jirta:' : 'System Expected Inbound:'} </span>
            <strong>{formatCurrency(expectedBatchTotal, currency, locale)}</strong>
          </div>

          <Input
            type="number"
            step="0.01"
            value={countedTotal}
            onChange={(e) => setCountedTotal(e.target.value)}
            label={`${isSo ? 'Wadarta Bayaanka Dhabta ah' : 'Actual Statement Total'} (${currency})`}
          />

          <Input
            value={statementRef}
            onChange={(e) => setStatementRef(e.target.value)}
            label={isSo ? 'Lambarka Bayaanka' : 'Statement Reference'}
          />

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBatchOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10);
                startTransition(async () => {
                  await createPaymentReconciliationBatchAction({
                    branchId: activeBranchId,
                    paymentMethod: batchMethod,
                    periodStart: today,
                    periodEnd: today,
                    systemExpectedTotal: expectedBatchTotal,
                    countedStatementTotal: Number(countedTotal),
                    externalStatementRef: statementRef,
                  });
                  setBatchOpen(false);
                });
              }}
            >
              {isSo ? 'Kaydi Is-waafajinta' : 'Save Reconciliation'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
