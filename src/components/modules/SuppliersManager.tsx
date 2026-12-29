'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Plus, DollarSign, FileText } from 'lucide-react';
import {
  upsertSupplierAction,
  recordSupplierPaymentAction,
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
import { formatCurrency } from '@/lib/utils/format';
import type { SupportedLocale } from '@/i18n';

export interface SupplierRow {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  payment_terms_days: number;
  total_purchased: number;
  total_paid: number;
  outstanding_balance: number;
  notes: string | null;
}

export function SuppliersManager({
  locale,
  currency,
  activeBranchId,
  suppliers,
}: {
  locale: SupportedLocale;
  currency: string;
  activeBranchId: string;
  suppliers: SupplierRow[];
}) {
  const isSo = locale === 'so';
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [payTarget, setPayTarget] = useState<SupplierRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [terms, setTerms] = useState('14');
  const [notes, setNotes] = useState('');

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('bank_transfer');
  const [payRef, setPayRef] = useState('');

  const openModal = (s?: SupplierRow) => {
    setEditing(s || null);
    setName(s?.name || '');
    setContactPerson(s?.contact_person || '');
    setPhone(s?.phone || '');
    setEmail(s?.email || '');
    setCity(s?.city || '');
    setTerms(String(s?.payment_terms_days ?? 14));
    setNotes(s?.notes || '');
    setError(null);
    setOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          {isSo ? 'Ku Dar Alaab-qeybiye' : 'Add Supplier'}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isSo ? 'Shirkadda / Alaab-qeybiyaha' : 'Supplier'}</TableHead>
                <TableHead>{isSo ? 'Xiriiriyaha & Taleefanka' : 'Contact'}</TableHead>
                <TableHead>{isSo ? 'Wadarta Iibsiga' : 'Total Purchased'}</TableHead>
                <TableHead>{isSo ? 'La Bixiyay' : 'Paid'}</TableHead>
                <TableHead>{isSo ? 'Lagu Leeyahay (Payable)' : 'Payable Balance'}</TableHead>
                <TableHead className="text-right">{isSo ? 'Ficilada' : 'Actions'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {suppliers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    {isSo ? 'Alaab-qeybiye weli lama diiwaangelin.' : 'No suppliers registered yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                suppliers.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <Link
                        href={`/app/suppliers/${s.id}`}
                        className="font-semibold text-brand-navy hover:text-brand-blue hover:underline"
                      >
                        {s.name}
                      </Link>
                      {s.city && <p className="text-[11px] text-slate-400">{s.city}</p>}
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>{s.contact_person || '—'}</div>
                      <div className="text-slate-500">{s.phone}</div>
                    </TableCell>
                    <TableCell className="tabular-nums text-xs">
                      {formatCurrency(s.total_purchased, currency, locale)}
                    </TableCell>
                    <TableCell className="tabular-nums text-xs text-emerald-700">
                      {formatCurrency(s.total_paid, currency, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={s.outstanding_balance > 0 ? 'warning' : 'default'}>
                        {formatCurrency(s.outstanding_balance, currency, locale)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {s.outstanding_balance > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPayTarget(s);
                              setPayAmount(String(s.outstanding_balance));
                              setError(null);
                            }}
                          >
                            <DollarSign className="h-3.5 w-3.5" />
                            {isSo ? 'Bixi' : 'Pay'}
                          </Button>
                        )}
                        <Link
                          href={`/app/suppliers/${s.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {isSo ? 'Bayaan' : 'Statement'}
                        </Link>
                        <button
                          type="button"
                          onClick={() => openModal(s)}
                          className="px-2 py-1 text-xs font-medium text-brand-blue hover:underline"
                        >
                          {isSo ? 'Beddel' : 'Edit'}
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={isSo ? 'Xogta Alaab-qeybiyaha' : 'Supplier Details'}
      >
        <div className="space-y-4">
          {error && <div className="rounded bg-red-50 p-2 text-xs text-red-700">{error}</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              label={isSo ? 'Magaca Shirkadda' : 'Supplier Company Name'}
            />
            <Input
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              label={isSo ? 'Qofka lala xiriirayo' : 'Contact Person'}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              label={isSo ? 'Taleefanka' : 'Phone'}
            />
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              label="Email"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              label={isSo ? 'Magaalada' : 'City'}
            />
            <Input
              type="number"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              label={isSo ? 'Maalmaha Deynta (Terms Days)' : 'Payment Terms (Days)'}
            />
          </div>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            label={isSo ? 'Faahfaahin' : 'Notes'}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await upsertSupplierAction({
                    id: editing?.id,
                    name,
                    contactPerson,
                    phone,
                    email,
                    city,
                    paymentTermsDays: Number(terms),
                    notes,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setOpen(false);
                });
              }}
            >
              {isSo ? 'Kaydi' : 'Save Supplier'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={isSo ? 'Bixi Deynta Alaab-qeybiyaha' : 'Record Supplier Payment'}
      >
        {payTarget && (
          <div className="space-y-4">
            {error && <div className="rounded bg-red-50 p-2 text-xs text-red-700">{error}</div>}
            <Input
              type="number"
              step="0.01"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              label={`${isSo ? 'Cadadka Lacagta' : 'Payment Amount'} (${currency})`}
            />
            <Select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              label={isSo ? 'Habka Lacagta' : 'Payment Method'}
            >
              <option value="bank_transfer">Bank Transfer</option>
              <option value="evc_plus">EVC Plus</option>
              <option value="zaad">Zaad</option>
              <option value="sahal">Sahal</option>
              <option value="cash">Cash</option>
            </Select>
            <Input
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              label={isSo ? 'Tixraaca Lacagta' : 'Reference #'}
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
                    const res = await recordSupplierPaymentAction({
                      supplierId: payTarget.id,
                      branchId: activeBranchId,
                      amount: Number(payAmount),
                      paymentMethod: payMethod,
                      transactionReference: payRef,
                    });
                    if (!res.ok) setError(res.error || 'Error');
                    else setPayTarget(null);
                  });
                }}
              >
                {isSo ? 'Kaydi Lacag-bixinta' : 'Record Payment'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
