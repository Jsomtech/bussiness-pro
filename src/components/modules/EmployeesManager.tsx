'use client';

import { useState, useTransition } from 'react';
import { UserPlus, Clock, Power } from 'lucide-react';
import {
  createEmployeeAndInviteAction,
  toggleEmployeeActiveAction,
  toggleEmployeeShiftAction,
} from '@/actions/operations';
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
import { formatDate } from '@/lib/utils/format';
import type { SupportedLocale } from '@/i18n';
import type { BranchSummary } from '@/lib/auth/context';

export interface EmployeeRow {
  id: string;
  employee_code: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  job_title: string;
  role_code: string;
  branch_id: string | null;
  branch_name: string | null;
  shifts_enabled: boolean;
  is_active: boolean;
  open_shift_id: string | null;
}

export function EmployeesManager({
  locale,
  activeBranchId,
  branches,
  employees,
  recentActivity,
}: {
  locale: SupportedLocale;
  activeBranchId: string;
  branches: BranchSummary[];
  employees: EmployeeRow[];
  recentActivity: { id: string; action: string; entity_type: string; created_at: string }[];
}) {
  const isSo = locale === 'so';
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('Cashier');
  const [roleCode, setRoleCode] = useState<
    'manager' | 'branch_manager' | 'cashier' | 'inventory_officer' | 'accountant' | 'auditor'
  >('cashier');
  const [branchId, setBranchId] = useState(activeBranchId || branches[0]?.id || '');
  const [allBranches, setAllBranches] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setOpen(true)}>
          <UserPlus className="h-4 w-4" />
          {isSo ? 'Ku Dar / Casuun Shaqaale' : 'Add & Invite Employee'}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>{isSo ? 'Magaca' : 'Employee'}</TableHead>
                <TableHead>{isSo ? 'Doorka (Role)' : 'Role'}</TableHead>
                <TableHead>{isSo ? 'Laanta' : 'Branch'}</TableHead>
                <TableHead>{isSo ? 'Shaqada (Shift)' : 'Shift'}</TableHead>
                <TableHead>{isSo ? 'Xaaladda' : 'Status'}</TableHead>
                <TableHead className="text-right">{isSo ? 'Maamul' : 'Actions'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    {isSo
                      ? 'Shaqaale weli laguma darin. Guji "Ku Dar Shaqaale".'
                      : 'No employee profiles created yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                employees.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-mono text-xs">{emp.employee_code}</TableCell>
                    <TableCell>
                      <p className="font-semibold text-brand-navy">{emp.full_name}</p>
                      <p className="text-[11px] text-slate-500">
                        {emp.job_title} • {emp.phone || emp.email}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="info">{emp.role_code.replace('_', ' ')}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{emp.branch_name || 'All'}</TableCell>
                    <TableCell>
                      {emp.shifts_enabled && emp.is_active ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await toggleEmployeeShiftAction({
                                employeeId: emp.id,
                                branchId: emp.branch_id || activeBranchId,
                                openShiftId: emp.open_shift_id || undefined,
                              });
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            emp.open_shift_id
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'border border-slate-200 text-slate-600'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {emp.open_shift_id
                            ? isSo
                              ? 'Ka Bax Shift'
                              : 'Clock Out'
                            : isSo
                              ? 'Bilow Shift'
                              : 'Clock In'}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={emp.is_active ? 'success' : 'danger'}>
                        {emp.is_active
                          ? isSo
                            ? 'Shaqeynaya'
                            : 'Active'
                          : isSo
                            ? 'La Joojiyay'
                            : 'Deactivated'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            await toggleEmployeeActiveAction(emp.id, !emp.is_active);
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {emp.is_active
                          ? isSo
                            ? 'Jooji'
                            : 'Deactivate'
                          : isSo
                            ? 'Kici'
                            : 'Activate'}
                      </button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Staff Activity Log */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isSo ? 'Dhaqdhaqaaqa Shaqaalaha ee Ugu Dambeeyay' : 'Recent Staff Activity Log'}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isSo ? 'Waqtiga' : 'Time'}</TableHead>
                <TableHead>{isSo ? 'Ficilka' : 'Action'}</TableHead>
                <TableHead>{isSo ? 'Qaybta' : 'Module'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentActivity.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="py-6 text-center text-xs text-slate-400">
                    {isSo ? 'Dhaqdhaqaaq lama helin.' : 'No recent activity recorded.'}
                  </TableCell>
                </TableRow>
              ) : (
                recentActivity.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(a.created_at, locale, true)}
                    </TableCell>
                    <TableCell className="text-xs font-semibold">{a.action}</TableCell>
                    <TableCell className="text-xs">{a.entity_type}</TableCell>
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
        title={isSo ? 'Diiwaangeli & Casuun Shaqaale' : 'Add Employee & Assign Permissions'}
      >
        <div className="space-y-4">
          {error && <div className="rounded bg-red-50 p-2 text-xs text-red-700">{error}</div>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              label={isSo ? 'Magaca Shaqaalaha' : 'Full Name'}
            />
            <Input
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              label={isSo ? 'Jagada Shaqada' : 'Job Title'}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              label={isSo ? 'Iimaylka' : 'Email'}
            />
            <Input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              label={isSo ? 'Taleefanka' : 'Phone'}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              value={roleCode}
              onChange={(e) =>
                setRoleCode(
                  e.target.value as
                    | 'manager'
                    | 'branch_manager'
                    | 'cashier'
                    | 'inventory_officer'
                    | 'accountant'
                    | 'auditor'
                )
              }
              label={isSo ? 'Doorka & Awoodaha (RBAC)' : 'RBAC Role'}
            >
              <option value="cashier">Cashier / Khasnaji</option>
              <option value="branch_manager">Branch Manager / Maamule Laan</option>
              <option value="manager">Business Manager / Maamule Guud</option>
              <option value="inventory_officer">Inventory Officer / Kayd-haye</option>
              <option value="accountant">Accountant / Xisaabiye</option>
              <option value="auditor">Read-Only Auditor / Kormeere</option>
            </Select>
            <Select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              label={isSo ? 'Laanta Loo Xilsaaray' : 'Assigned Branch'}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={allBranches}
              onChange={(e) => setAllBranches(e.target.checked)}
            />
            <span>
              {isSo
                ? 'U oggolow inuu galo dhammaan laamaha ganacsiga'
                : 'Grant access across all branches'}
            </span>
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
                  const res = await createEmployeeAndInviteAction({
                    fullName,
                    email,
                    phone,
                    jobTitle,
                    roleCode,
                    branchId,
                    canAccessAllBranches: allBranches,
                    shiftsEnabled: true,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setOpen(false);
                });
              }}
            >
              {isSo ? 'Kaydi & Dir Casuumaadda' : 'Save & Send Invite'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
