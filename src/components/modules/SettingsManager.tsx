'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { updateWorkspaceSettingsAction } from '@/actions/workspace';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { SupportedLocale } from '@/i18n';

const ALL_METHODS = [
  { code: 'cash', label: 'Cash (Caddaan)' },
  { code: 'evc_plus', label: 'EVC Plus' },
  { code: 'zaad', label: 'Zaad' },
  { code: 'sahal', label: 'Sahal' },
  { code: 'bank_transfer', label: 'Bank Transfer' },
  { code: 'card', label: 'Card' },
  { code: 'other', label: 'Other' },
];

export function SettingsManager({
  locale,
  canManage,
  initial,
}: {
  locale: SupportedLocale;
  canManage: boolean;
  initial: {
    businessName: string;
    city: string;
    address: string;
    phone: string;
    defaultCurrency: string;
    defaultLanguage: 'so' | 'en';
    taxEnabled: boolean;
    defaultTaxRate: number;
    invoicePrefix: string;
    receiptFooter: string;
    expenseApprovalThreshold: number;
    enabledPaymentMethods: string[];
  };
}) {
  const isSo = locale === 'so';
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggleMethod = (code: string) => {
    setForm((prev) => ({
      ...prev,
      enabledPaymentMethods: prev.enabledPaymentMethods.includes(code)
        ? prev.enabledPaymentMethods.filter((c) => c !== code)
        : [...prev.enabledPaymentMethods, code],
    }));
  };

  return (
    <div className="max-w-4xl space-y-6">
      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {isSo
              ? 'Go\'aamada ganacsiga si guul leh ayaa loo kaydiyay.'
              : 'Workspace settings saved successfully.'}
          </span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            {isSo ? 'Aqoonsiga Ganacsiga & Lacagta' : 'Business Identity, Currency & Language'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              disabled={!canManage}
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              label={isSo ? 'Magaca Ganacsiga' : 'Business Name'}
            />
            <Input
              disabled={!canManage}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              label={isSo ? 'Taleefanka' : 'Business Phone'}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              disabled={!canManage}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              label={isSo ? 'Magaalada' : 'City'}
            />
            <Input
              disabled={!canManage}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              label={isSo ? 'Cinwaanka' : 'Address'}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              disabled={!canManage}
              value={form.defaultCurrency}
              onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}
              label={isSo ? 'Lacagta Aasaasiga ah' : 'Base Currency'}
            >
              <option value="USD">USD — US Dollar</option>
              <option value="SOS">SOS — Somali Shilling</option>
              <option value="KES">KES — Kenyan Shilling</option>
            </Select>
            <Select
              disabled={!canManage}
              value={form.defaultLanguage}
              onChange={(e) =>
                setForm({ ...form, defaultLanguage: e.target.value as 'so' | 'en' })
              }
              label={isSo ? 'Luuqadda Goobta Shaqada' : 'Default Workspace Language'}
            >
              <option value="so">Af-Soomaali</option>
              <option value="en">English</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            {isSo
              ? 'Rasiidka, Canshuurta & Hababka Lacag-bixinta'
              : 'Receipt Numbering, Taxes, Expenses & Payment Channels'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              disabled={!canManage}
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              label={isSo ? 'Horgalaha Qaansheegta' : 'Invoice Prefix'}
            />
            <Input
              disabled={!canManage}
              type="number"
              step="0.01"
              value={String(form.defaultTaxRate)}
              onChange={(e) =>
                setForm({ ...form, defaultTaxRate: Number(e.target.value) })
              }
              label={isSo ? 'Boqolleyda Canshuurta (%)' : 'Default Tax Rate (%)'}
            />
            <Input
              disabled={!canManage}
              type="number"
              value={String(form.expenseApprovalThreshold)}
              onChange={(e) =>
                setForm({
                  ...form,
                  expenseApprovalThreshold: Number(e.target.value),
                })
              }
              label={isSo ? 'Xadka Ansixinta Kharashka' : 'Expense Approval Threshold'}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={form.taxEnabled}
              onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })}
            />
            <span>
              {isSo
                ? 'Kici xisaabinta canshuurta ee iibka POS'
                : 'Enable automatic tax calculation on POS sales'}
            </span>
          </label>

          <Input
            disabled={!canManage}
            value={form.receiptFooter}
            onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
            label={isSo ? 'Qoraalka Hoose ee Rasiidka' : 'Receipt Footer Text'}
          />

          <div>
            <p className="mb-2 text-xs font-medium text-slate-700">
              {isSo ? 'Hababka Lacag-bixinta ee Shaqeynaya' : 'Enabled Payment Methods'}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ALL_METHODS.map((m) => {
                const active = form.enabledPaymentMethods.includes(m.code);
                return (
                  <button
                    key={m.code}
                    type="button"
                    disabled={!canManage}
                    onClick={() => toggleMethod(m.code)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold ${
                      active
                        ? 'border-brand-blue bg-blue-50 text-brand-navy'
                        : 'border-slate-200 bg-white text-slate-500'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {canManage && (
            <Button
              disabled={isPending}
              onClick={() => {
                setSaved(false);
                setError(null);
                startTransition(async () => {
                  const res = await updateWorkspaceSettingsAction(form);
                  if (!res.ok) setError(res.error || 'Error');
                  else setSaved(true);
                });
              }}
            >
              {isSo ? 'Kaydi Isbeddelka' : 'Save Workspace Settings'}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
