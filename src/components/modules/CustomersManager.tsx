'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Plus, Search, DollarSign, FileText } from 'lucide-react';
import {
  upsertCustomerAction,
  collectCustomerPaymentAction,
} from '@/actions/operations';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
import { formatCurrency, formatDate } from '@/lib/utils/format';
import type { SupportedLocale } from '@/i18n';

export interface CustomerRow {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  address: string | null;
  city: string | null;
  credit_limit: number;
  total_purchases: number;
  total_paid: number;
  outstanding_balance: number;
  oldest_due_date: string | null;
  notes: string | null;
  registered_at: string;
}

export function CustomersManager({
  locale,
  currency,
  activeBranchId,
  customers,
}: {
  locale: SupportedLocale;
  currency: string;
  activeBranchId: string;
  customers: CustomerRow[];
}) {
  const isSo = locale === 'so';
  const [search, setSearch] = useState('');
  const [debtFilter, setDebtFilter] = useState<'all' | 'with_debt' | 'overdue'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [payTarget, setPayTarget] = useState<CustomerRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Customer fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [creditLimit, setCreditLimit] = useState('500');
  const [notes, setNotes] = useState('');

  // Collection fields
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('evc_plus');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);

  const filtered = customers.filter((c) => {
    if (debtFilter === 'with_debt' && c.outstanding_balance <= 0) return false;
    if (
      debtFilter === 'overdue' &&
      !(c.outstanding_balance > 0 && c.oldest_due_date && c.oldest_due_date < todayIso)
    ) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const totalDebt = filtered.reduce((acc, c) => acc + c.outstanding_balance, 0);

  const openForm = (c?: CustomerRow) => {
    setEditing(c || null);
    setFullName(c?.full_name || '');
    setPhone(c?.phone || '');
    setEmail(c?.email || '');
    setAddress(c?.address || '');
    setCity(c?.city || '');
    setCreditLimit(String(c?.credit_limit ?? 500));
    setNotes(c?.notes || '');
    setError(null);
    setCreateOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isSo ? 'Raadi macmiil ama taleefan...' : 'Search name or phone...'}
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-brand-blue focus:outline-none"
            />
          </div>
          <select
            value={debtFilter}
            onChange={(e) => setDebtFilter(e.target.value as 'all' | 'with_debt' | 'overdue')}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium"
          >
            <option value="all">{isSo ? 'Dhammaan Macaamiisha' : 'All Customers'}</option>
            <option value="with_debt">{isSo ? 'Deyn Lagu Leeyahay' : 'With Outstanding Debt'}</option>
            <option value="overdue">{isSo ? 'Wakhtigoodu Dhaafay (Overdue)' : 'Overdue Balances'}</option>
          </select>
        </div>

        <Button size="sm" onClick={() => openForm()}>
          <Plus className="h-4 w-4" />
          {isSo ? 'Diiwaangeli Macmiil' : 'Register Customer'}
        </Button>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs">
        <span>
          {isSo ? 'Macaamiisha:' : 'Customers:'} <strong>{filtered.length}</strong>
        </span>
        <span>
          {isSo ? 'Wadarta Deynta Maqan:' : 'Total Outstanding Receivables:'}{' '}
          <strong className="text-amber-700 tabular-nums">
            {formatCurrency(totalDebt, currency, locale)}
          </strong>
        </span>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isSo ? 'Macmiilka' : 'Customer'}</TableHead>
                <TableHead>{isSo ? 'Taleefanka' : 'Phone'}</TableHead>
                <TableHead>{isSo ? 'Wadarta Iibka' : 'Total Purchases'}</TableHead>
                <TableHead>{isSo ? 'La Bixiyay' : 'Paid'}</TableHead>
                <TableHead>{isSo ? 'Haraaga Deynta' : 'Balance Due'}</TableHead>
                <TableHead>{isSo ? 'Diiwaangelinta' : 'Registered'}</TableHead>
                <TableHead className="text-right">{isSo ? 'Ficilada' : 'Actions'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    {isSo ? 'Wax macmiil ah lama helin.' : 'No customers found.'}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((c) => {
                  const isOverdue =
                    c.outstanding_balance > 0 &&
                    c.oldest_due_date &&
                    c.oldest_due_date < todayIso;

                  return (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link
                          href={`/app/customers/${c.id}`}
                          className="font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                        >
                          {c.full_name}
                        </Link>
                        {c.address && (
                          <p className="text-[11px] text-slate-400">{c.address}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{c.phone}</TableCell>
                      <TableCell className="tabular-nums text-xs">
                        {formatCurrency(c.total_purchases, currency, locale)}
                      </TableCell>
                      <TableCell className="tabular-nums text-xs text-emerald-700">
                        {formatCurrency(c.total_paid, currency, locale)}
                      </TableCell>
                      <TableCell>
                        {c.outstanding_balance > 0 ? (
                          <div className="space-y-0.5">
                            <Badge variant={isOverdue ? 'danger' : 'warning'}>
                              {formatCurrency(c.outstanding_balance, currency, locale)}
                            </Badge>
                            {isOverdue && (
                              <p className="text-[10px] font-semibold text-red-600">
                                Overdue ({c.oldest_due_date})
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">$0.00</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {formatDate(c.registered_at, locale)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {c.outstanding_balance > 0 && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setPayTarget(c);
                                setPayAmount(String(c.outstanding_balance));
                                setError(null);
                              }}
                            >
                              <DollarSign className="h-3.5 w-3.5" />
                              {isSo ? 'Qabo Lacag' : 'Collect'}
                            </Button>
                          )}
                          <Link
                            href={`/app/customers/${c.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {isSo ? 'Bayaan' : 'Statement'}
                          </Link>
                          <button
                            type="button"
                            onClick={() => openForm(c)}
                            className="px-2 py-1 text-xs font-medium text-brand-blue hover:underline"
                          >
                            {isSo ? 'Beddel' : 'Edit'}
                          </button>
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

      {/* Register / Edit Customer Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          editing
            ? isSo
              ? 'Wax ka Beddel Macmiilka'
              : 'Edit Customer'
            : isSo
              ? 'Diiwaangeli Macmiil Cusub'
              : 'Register Customer'
        }
      >
        <div className="space-y-4">
          {error && <div className="rounded bg-red-50 p-2.5 text-xs text-red-700">{error}</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              label={isSo ? 'Magaca Oo Dhammaystiran' : 'Full Name'}
            />
            <Input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              label={isSo ? 'Taleefanka' : 'Phone Number'}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              label={isSo ? 'Iimaylka (Ikhtiyaari)' : 'Email (Optional)'}
            />
            <Input
              type="number"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              label={`${isSo ? 'Xadka Deynta' : 'Credit Limit'} (${currency})`}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              label={isSo ? 'Magaalada' : 'City'}
            />
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              label={isSo ? 'Cinwaanka' : 'Address'}
            />
          </div>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            label={isSo ? 'Faahfaahin' : 'Notes'}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await upsertCustomerAction({
                    id: editing?.id,
                    fullName,
                    phone,
                    email,
                    address,
                    city,
                    creditLimit: Number(creditLimit),
                    notes,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setCreateOpen(false);
                });
              }}
            >
              {isSo ? 'Kaydi' : 'Save Customer'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Collect Customer Debt Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={isSo ? 'Diiwaangeli Lacag Bixinta Deynta' : 'Collect Customer Debt Payment'}
      >
        {payTarget && (
          <div className="space-y-4">
            {error && (
              <div className="rounded bg-red-50 p-2.5 text-xs text-red-700">{error}</div>
            )}
            <div className="rounded-lg bg-slate-50 p-3 text-xs">
              <p className="font-bold text-brand-navy">{payTarget.full_name}</p>
              <p className="text-slate-600">
                {isSo ? 'Haraaga Deynta Hadda:' : 'Current Balance:'}{' '}
                <strong>
                  {formatCurrency(payTarget.outstanding_balance, currency, locale)}
                </strong>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="number"
                step="0.01"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                label={`${isSo ? 'Cadadka La Bixiyay' : 'Amount Collected'} (${currency})`}
              />
              <Select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                label={isSo ? 'Habka Lacagta' : 'Payment Method'}
              >
                <option value="cash">Cash (Caddaan)</option>
                <option value="evc_plus">EVC Plus</option>
                <option value="zaad">Zaad</option>
                <option value="sahal">Sahal</option>
                <option value="bank_transfer">Bank Transfer</option>
              </Select>
            </div>
            <Input
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              label={isSo ? 'Tixraaca SMS / Bangi' : 'Transaction Reference'}
            />
            <Input
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              label={isSo ? 'Faahfaahin' : 'Notes'}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPayTarget(null)}>
                {isSo ? 'Jooji' : 'Cancel'}
              </Button>
              <Button
                disabled={isPending}
                onClick={() => {
                  setError(null);
                  startTransition(async () => {
                    const res = await collectCustomerPaymentAction({
                      customerId: payTarget.id,
                      branchId: activeBranchId,
                      amount: Number(payAmount),
                      paymentMethod: payMethod,
                      transactionReference: payRef,
                      notes: payNotes,
                    });
                    if (!res.ok) setError(res.error || 'Error');
                    else setPayTarget(null);
                  });
                }}
              >
                {isSo ? 'Xaqiiji Lacagta' : 'Record Collection'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
