'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { requestPlanChangeOrRenewalAction } from '@/actions/saas';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

export function SubscriptionPortal({
  locale,
  currentPlanCode,
  subscriptionStatus,
  periodEnd,
  usage,
  plans,
  billingEvents,
}: {
  locale: SupportedLocale;
  currentPlanCode: string;
  subscriptionStatus: string;
  periodEnd: string | null;
  usage: {
    branchesUsed: number;
    maxBranches: number;
    usersUsed: number;
    maxUsers: number;
    productsUsed: number;
    maxProducts: number;
  };
  plans: {
    code: string;
    name_en: string;
    name_so: string;
    monthly_price: number;
    annual_price: number;
    currency_code: string;
    features_en: string[];
    features_so: string[];
  }[];
  billingEvents: {
    id: string;
    invoice_number: string;
    event_type: string;
    billing_interval: string;
    amount: number;
    currency_code: string;
    payment_status: string;
    created_at: string;
  }[];
}) {
  const isSo = locale === 'so';
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [interval, setInterval] = useState<'monthly' | 'annual'>('monthly');
  const [method, setMethod] = useState<'evc_plus' | 'zaad' | 'sahal' | 'bank_transfer' | 'cash'>(
    'evc_plus'
  );
  const [reference, setReference] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      {/* Current Subscription & Usage Limits Summary */}
      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle>
              {isSo ? 'Xaaladda Rukunka Hadda' : 'Current Subscription & Plan Usage'}
            </CardTitle>
            <p className="mt-1 text-xs text-slate-500">
              {isSo ? 'Taariikhda Cusboonaysiinta:' : 'Current Period Ends:'}{' '}
              <strong>{formatDate(periodEnd, locale)}</strong>
            </p>
          </div>
          <Badge
            variant={
              subscriptionStatus === 'active' || subscriptionStatus === 'trialing'
                ? 'success'
                : 'warning'
            }
          >
            {currentPlanCode.toUpperCase()} • {subscriptionStatus.toUpperCase()}
          </Badge>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 p-4 text-xs">
            <p className="text-slate-500">{isSo ? 'Laamaha' : 'Active Branches'}</p>
            <p className="mt-1 text-lg font-extrabold text-brand-navy">
              {usage.branchesUsed} / {usage.maxBranches}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 text-xs">
            <p className="text-slate-500">{isSo ? 'Shaqaalaha' : 'Staff Accounts'}</p>
            <p className="mt-1 text-lg font-extrabold text-brand-navy">
              {usage.usersUsed} / {usage.maxUsers}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4 text-xs">
            <p className="text-slate-500">{isSo ? 'Alaabta' : 'Catalog Products'}</p>
            <p className="mt-1 text-lg font-extrabold text-brand-navy">
              {usage.productsUsed} / {usage.maxProducts}
            </p>
          </div>
        </CardContent>
      </Card>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
          {message}
        </div>
      )}

      {/* Available Plans for Upgrade / Downgrade / Renewal */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => {
          const isCurrent = p.code === currentPlanCode;
          const features = isSo ? p.features_so : p.features_en;
          return (
            <Card
              key={p.code}
              className={isCurrent ? 'border-2 border-brand-blue' : ''}
            >
              <CardContent className="flex h-full flex-col justify-between p-5 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-brand-navy">
                      {isSo ? p.name_so : p.name_en}
                    </h3>
                    {isCurrent && <Badge variant="info">Current</Badge>}
                  </div>
                  <div>
                    <p className="text-2xl font-extrabold text-brand-navy tabular-nums">
                      {formatCurrency(p.monthly_price, p.currency_code, locale)}
                      <span className="text-xs font-normal text-slate-500">/mo</span>
                    </p>
                    <p className="text-xs text-emerald-700">
                      {formatCurrency(p.annual_price, p.currency_code, locale)}/yr
                    </p>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-blue" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  variant={isCurrent ? 'outline' : 'primary'}
                  size="sm"
                  onClick={() => setSelectedPlan(p.code)}
                >
                  {isCurrent
                    ? isSo
                      ? 'Cusboonaysii (Renew)'
                      : 'Renew Current Plan'
                    : isSo
                      ? 'U Wareeg Xirmadan'
                      : 'Select Plan'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Data Retention Guarantee */}
      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600">
        <ShieldCheck className="h-4 w-4 shrink-0 text-brand-blue" />
        <span>
          {isSo
            ? 'Damaanadda Xogta J-Som Tech: Xogta iibka, kaydka, iyo macaamiisha ganacsigaaga weligeed lama tirtiro xitaa haddii rukunku dhaco.'
            : 'J-Som Tech Data Retention Guarantee: Your business sales, stock, and customer records are never deleted if a subscription expires.'}
        </span>
      </div>

      {/* Billing History & Invoices */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isSo ? 'Taariikhda Biilasha & Qaansheegyada Rukunka' : 'Subscription Billing History & Invoices'}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>{isSo ? 'Taariikhda' : 'Date'}</TableHead>
                <TableHead>{isSo ? 'Nooca' : 'Event'}</TableHead>
                <TableHead>{isSo ? 'Muddada' : 'Cycle'}</TableHead>
                <TableHead>{isSo ? 'Cadadka' : 'Amount'}</TableHead>
                <TableHead>{isSo ? 'Xaaladda' : 'Status'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {billingEvents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-xs text-slate-400">
                    No billing invoices yet.
                  </TableCell>
                </TableRow>
              ) : (
                billingEvents.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {ev.invoice_number}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatDate(ev.created_at, locale)}
                    </TableCell>
                    <TableCell className="text-xs">{ev.event_type}</TableCell>
                    <TableCell className="text-xs capitalize">{ev.billing_interval}</TableCell>
                    <TableCell className="font-bold tabular-nums text-xs">
                      {formatCurrency(ev.amount, ev.currency_code, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          ev.payment_status === 'paid' || ev.payment_status === 'waived'
                            ? 'success'
                            : 'warning'
                        }
                      >
                        {ev.payment_status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Renewal / Upgrade Submission Modal */}
      <Modal
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title={isSo ? 'Xaqiiji Rukunka & Tixraaca Lacagta' : 'Submit Subscription Renewal / Plan Change'}
      >
        {selectedPlan && (
          <div className="space-y-4 text-xs">
            <Select
              value={interval}
              onChange={(e) => setInterval(e.target.value as 'monthly' | 'annual')}
              label={isSo ? 'Muddada Rukunka' : 'Billing Cycle'}
            >
              <option value="monthly">{isSo ? 'Bishiiba (Monthly)' : 'Monthly'}</option>
              <option value="annual">{isSo ? 'Sanadkii (Annual — Save 2 Months)' : 'Annual'}</option>
            </Select>
            <Select
              value={method}
              onChange={(e) =>
                setMethod(
                  e.target.value as 'evc_plus' | 'zaad' | 'sahal' | 'bank_transfer' | 'cash'
                )
              }
              label={isSo ? 'Habka Lacag-bixinta J-Som Tech' : 'Payment Channel to J-Som Tech'}
            >
              <option value="evc_plus">EVC Plus</option>
              <option value="zaad">Zaad</option>
              <option value="sahal">Sahal</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash Office Receipt</option>
            </Select>
            <Input
              required
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              label={isSo ? 'Tixraaca Lacag-bixinta (Reference #)' : 'Payment Transaction Reference'}
              placeholder="SMS / Bank Ref #"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSelectedPlan(null)}>
                {isSo ? 'Jooji' : 'Cancel'}
              </Button>
              <Button
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    const res = await requestPlanChangeOrRenewalAction({
                      planCode: selectedPlan,
                      billingInterval: interval,
                      paymentMethod: method,
                      paymentReference: reference,
                    });
                    if (res.ok) {
                      setMessage(
                        `Billing invoice ${res.invoiceNumber} submitted for J-Som Tech confirmation.`
                      );
                      setSelectedPlan(null);
                    }
                  });
                }}
              >
                {isSo ? 'Gudbi Biilka' : 'Submit Billing Request'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
