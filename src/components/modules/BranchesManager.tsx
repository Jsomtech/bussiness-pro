'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Plus, Building2, Edit3, ArrowLeftRight } from 'lucide-react';
import { upsertBranchAction } from '@/actions/workspace';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import { formatCurrency } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';
import type { SupportedLocale } from '@/i18n';

export interface BranchDetailRow {
  id: string;
  name: string;
  code: string;
  city: string | null;
  address: string | null;
  phone: string | null;
  is_main: boolean;
  is_active: boolean;
  sales_total: number;
  expenses_total: number;
}

export function BranchesManager({
  locale,
  currency,
  canManage,
  maxBranches,
  branches,
}: {
  locale: SupportedLocale;
  currency: string;
  canManage: boolean;
  maxBranches: number;
  branches: BranchDetailRow[];
}) {
  const isSo = locale === 'so';
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BranchDetailRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('Baidoa');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');

  const openModal = (b?: BranchDetailRow) => {
    setEditing(b || null);
    setName(b?.name || '');
    setCode(b?.code || `BR-${branches.length + 1}`);
    setCity(b?.city || 'Baidoa');
    setAddress(b?.address || '');
    setPhone(b?.phone || '');
    setError(null);
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs">
        <span>
          {isSo ? 'Laamaha Shaqeynaya:' : 'Active Branches:'}{' '}
          <strong>
            {branches.filter((b) => b.is_active).length} / {maxBranches}
          </strong>
        </span>

        <div className="flex items-center gap-2">
          <Link
            href="/app/inventory"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <ArrowLeftRight className="h-4 w-4" />
            {isSo ? 'Wareeji Kaydka Laamaha' : 'Stock Transfers'}
          </Link>
          {canManage && (
            <Button size="sm" onClick={() => openModal()}>
              <Plus className="h-4 w-4" />
              {isSo ? 'Abuur Laan Cusub' : 'New Branch'}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {branches.map((b) => (
          <Card key={b.id}>
            <CardHeader className="flex flex-row items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-brand-blue">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base">{b.name}</CardTitle>
                  <p className="text-xs text-slate-500">
                    {b.code} {b.city ? `• ${b.city}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {b.is_main && <Badge variant="navy">Main</Badge>}
                <Badge variant={b.is_active ? 'success' : 'default'}>
                  {b.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3">
                <div>
                  <p className="text-slate-500">{isSo ? 'Wadarta Iibka' : 'Branch Sales'}</p>
                  <p className="mt-0.5 font-bold text-brand-navy tabular-nums">
                    {formatCurrency(b.sales_total, currency, locale)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">{isSo ? 'Kharashaadka' : 'Expenses'}</p>
                  <p className="mt-0.5 font-bold text-slate-700 tabular-nums">
                    {formatCurrency(b.expenses_total, currency, locale)}
                  </p>
                </div>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openModal(b)}
                  className="inline-flex items-center gap-1 font-semibold text-brand-blue hover:underline"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  {isSo ? 'Wax ka beddel laanta' : 'Edit Branch'}
                </button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={
          editing
            ? isSo
              ? 'Wax ka Beddel Laanta'
              : 'Edit Branch'
            : isSo
              ? 'Abuur Laan Cusub'
              : 'Create Branch'
        }
      >
        <div className="space-y-4">
          {error && <div className="rounded bg-red-50 p-2.5 text-xs text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              label={isSo ? 'Magaca Laanta' : 'Branch Name'}
            />
            <Input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              label={isSo ? 'Koodhka Laanta' : 'Branch Code'}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              label={isSo ? 'Magaalada' : 'City'}
            />
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              label={isSo ? 'Taleefanka' : 'Phone'}
            />
          </div>
          <Input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            label={isSo ? 'Cinwaanka' : 'Address'}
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
                  const res = await upsertBranchAction({
                    id: editing?.id,
                    name,
                    code,
                    city,
                    address,
                    phone,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setOpen(false);
                });
              }}
            >
              {isSo ? 'Kaydi Laanta' : 'Save Branch'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
