'use client';

import { useState, useTransition } from 'react';
import { Plus, Check, X, Edit3 } from 'lucide-react';
import {
  createOrUpdateExpenseAction,
  reviewExpenseApprovalAction,
  uploadExpenseReceiptAction,
} from '@/actions/operations';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import type { BranchSummary } from '@/lib/auth/context';

export interface ExpenseRow {
  id: string;
  expense_number: string;
  title: string;
  description: string | null;
  payee_name: string | null;
  category_id: string;
  category_name: string;
  branch_id: string;
  branch_name: string;
  payment_method: string;
  amount: number;
  expense_date: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected' | 'paid';
}

export function ExpensesManager({
  locale,
  currency,
  canApprove,
  activeBranchId,
  branches,
  categories,
  expenses,
}: {
  locale: SupportedLocale;
  currency: string;
  canApprove: boolean;
  activeBranchId: string;
  branches: BranchSummary[];
  categories: { id: string; name_en: string; name_so: string }[];
  expenses: ExpenseRow[];
}) {
  const isSo = locale === 'so';
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [branchId, setBranchId] = useState(activeBranchId || branches[0]?.id || '');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [title, setTitle] = useState('');
  const [payeeName, setPayeeName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [saveAsDraft, setSaveAsDraft] = useState(false);

  const openModal = (e?: ExpenseRow) => {
    setEditing(e || null);
    setBranchId(e?.branch_id || activeBranchId || branches[0]?.id || '');
    setCategoryId(e?.category_id || categories[0]?.id || '');
    setTitle(e?.title || '');
    setPayeeName(e?.payee_name || '');
    setPaymentMethod(e?.payment_method || 'cash');
    setAmount(e ? String(e.amount) : '');
    setExpenseDate(e?.expense_date || new Date().toISOString().slice(0, 10));
    setDescription(e?.description || '');
    setSaveAsDraft(e?.status === 'draft');
    setError(null);
    setOpen(true);
  };

  // Group approved expenses by category for visual breakdown
  const byCategory = new Map<string, number>();
  for (const ex of expenses) {
    if (ex.status === 'approved' || ex.status === 'paid') {
      byCategory.set(
        ex.category_name,
        (byCategory.get(ex.category_name) || 0) + ex.amount
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          {isSo ? 'Diiwaangeli Kharash' : 'Record Expense'}
        </Button>
      </div>

      {byCategory.size > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {isSo
                ? 'Qaybaha Kharashaadka La Ansixiyay'
                : 'Approved Operating Expenses by Category'}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from(byCategory.entries()).map(([cat, total]) => (
              <div
                key={cat}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
              >
                <p className="text-slate-500">{cat}</p>
                <p className="mt-1 text-sm font-bold text-brand-navy tabular-nums">
                  {formatCurrency(total, currency, locale)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ref #</TableHead>
                <TableHead>{isSo ? 'Taariikhda' : 'Date'}</TableHead>
                <TableHead>{isSo ? 'Kharashka' : 'Title'}</TableHead>
                <TableHead>{isSo ? 'Qaybta' : 'Category'}</TableHead>
                <TableHead>{isSo ? 'Laanta' : 'Branch'}</TableHead>
                <TableHead>{isSo ? 'Habka' : 'Method'}</TableHead>
                <TableHead>{isSo ? 'Cadadka' : 'Amount'}</TableHead>
                <TableHead>{isSo ? 'Xaaladda' : 'Status'}</TableHead>
                <TableHead className="text-right">{isSo ? 'Ficilada' : 'Actions'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {expenses.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-xs text-slate-400">
                    {isSo ? 'Wax kharash ah weli lama diiwaangelin.' : 'No expenses recorded yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                expenses.map((ex) => (
                  <TableRow key={ex.id}>
                    <TableCell className="text-xs font-mono">{ex.expense_number}</TableCell>
                    <TableCell className="text-xs">{ex.expense_date}</TableCell>
                    <TableCell>
                      <p className="font-semibold text-brand-navy">{ex.title}</p>
                      {ex.payee_name && (
                        <p className="text-[11px] text-slate-400">{ex.payee_name}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{ex.category_name}</TableCell>
                    <TableCell className="text-xs">{ex.branch_name}</TableCell>
                    <TableCell className="text-xs uppercase">{ex.payment_method}</TableCell>
                    <TableCell className="font-bold tabular-nums">
                      {formatCurrency(ex.amount, currency, locale)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          ex.status === 'approved' || ex.status === 'paid'
                            ? 'success'
                            : ex.status === 'rejected'
                              ? 'danger'
                              : ex.status === 'pending_approval'
                                ? 'warning'
                                : 'default'
                        }
                      >
                        {ex.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        {ex.status === 'draft' && (
                          <button
                            type="button"
                            onClick={() => openModal(ex)}
                            className="rounded p-1 text-brand-blue hover:bg-blue-50"
                            title="Edit Draft"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                        {canApprove && ex.status === 'pending_approval' && (
                          <>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  await reviewExpenseApprovalAction(ex.id, 'approved');
                                })
                              }
                              className="rounded bg-emerald-50 p-1 text-emerald-700 hover:bg-emerald-100"
                              title="Approve"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  await reviewExpenseApprovalAction(ex.id, 'rejected');
                                })
                              }
                              className="rounded bg-red-50 p-1 text-red-700 hover:bg-red-100"
                              title="Reject"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </>
                        )}
                        <label
                          className="cursor-pointer rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                          title="Attach Receipt"
                        >
                          + {isSo ? 'Rasiid' : 'Receipt'}
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            className="hidden"
                            onChange={(ev) => {
                              const file = ev.target.files?.[0];
                              if (!file) return;
                              const fd = new FormData();
                              fd.set('expenseId', ex.id);
                              fd.set('file', file);
                              startTransition(async () => {
                                await uploadExpenseReceiptAction(fd);
                              });
                            }}
                          />
                        </label>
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
        title={isSo ? 'Diiwaangeli Kharashka Ganacsiga' : 'Record Business Expense'}
      >
        <div className="space-y-4">
          {error && <div className="rounded bg-red-50 p-2 text-xs text-red-700">{error}</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              label={isSo ? 'Qaybta Kharashka' : 'Expense Category'}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {isSo ? c.name_so : c.name_en}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              label={isSo ? 'Cinwaanka Kharashka' : 'Expense Title'}
              placeholder={isSo ? 'Tusaale: Biilka Korontada Bisha' : 'e.g. Monthly Electricity Bill'}
            />
            <Input
              type="number"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              label={`${isSo ? 'Cadadka' : 'Amount'} (${currency})`}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              label={isSo ? 'Taariikhda' : 'Date'}
            />
            <Select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              label={isSo ? 'Habka Lacagta' : 'Payment Method'}
            >
              <option value="cash">Cash</option>
              <option value="evc_plus">EVC Plus</option>
              <option value="zaad">Zaad</option>
              <option value="sahal">Sahal</option>
              <option value="bank_transfer">Bank Transfer</option>
            </Select>
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              label={isSo ? 'Tixraaca' : 'Ref #'}
            />
          </div>
          <Input
            value={payeeName}
            onChange={(e) => setPayeeName(e.target.value)}
            label={isSo ? 'Cidda La Siiyay (Payee)' : 'Payee / Vendor'}
          />
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            label={isSo ? 'Faahfaahin' : 'Description'}
          />
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={saveAsDraft}
              onChange={(e) => setSaveAsDraft(e.target.checked)}
            />
            <span>{isSo ? 'Ku kaydi qabyo ahaan (Draft)' : 'Save as editable draft'}</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              {isSo ? 'Jooji' : 'Cancel'}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await createOrUpdateExpenseAction({
                    id: editing?.id,
                    branchId,
                    categoryId,
                    title,
                    description,
                    payeeName,
                    paymentMethod,
                    transactionReference: reference,
                    amount: Number(amount),
                    expenseDate,
                    saveAsDraft,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setOpen(false);
                });
              }}
            >
              {isSo ? 'Kaydi Kharashka' : 'Save Expense'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
