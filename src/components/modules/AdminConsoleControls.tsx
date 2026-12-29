'use client';

import { useState, useTransition } from 'react';
import {
  adminSetTenantStatusAction,
  adminUpdatePlanPricingAction,
  adminConfirmBillingPaymentAction,
  adminPublishAnnouncementAction,
  adminReplySupportTicketAction,
  adminSendSubscriptionNotificationAction,
} from '@/actions/saas';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';

export function AdminTenantStatusButton({
  tenantId,
  tenantName,
  currentStatus,
}: {
  tenantId: string;
  tenantName: string;
  currentStatus: string;
}) {
  const [open, setOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<'active' | 'suspended'>(
    currentStatus === 'suspended' ? 'active' : 'suspended'
  );
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <Button
        size="sm"
        variant={currentStatus === 'suspended' ? 'primary' : 'outline'}
        onClick={() => {
          setTargetStatus(currentStatus === 'suspended' ? 'active' : 'suspended');
          setError(null);
          setOpen(true);
        }}
      >
        {currentStatus === 'suspended' ? 'Reactivate' : 'Manage Status'}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Update Workspace Status — ${tenantName}`}
      >
        <div className="space-y-4 text-xs">
          {error && <div className="rounded bg-red-50 p-2 text-red-700">{error}</div>}
          <Select
            value={targetStatus}
            onChange={(e) => setTargetStatus(e.target.value as 'active' | 'suspended')}
            label="Target Status"
          >
            <option value="active">Active (Approved)</option>
            <option value="suspended">Suspended (Read-Only — Preserves All Data)</option>
          </Select>
          <Textarea
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            label="Mandatory Audit Justification (Min. 10 characters)"
            placeholder="Reason logged in immutable audit_logs..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await adminSetTenantStatusAction({
                    tenantId,
                    status: targetStatus,
                    reason,
                  });
                  if (!res.ok) setError(res.error || 'Failed');
                  else setOpen(false);
                });
              }}
            >
              Confirm & Log
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function AdminPlanConfigCard({
  plan,
}: {
  plan: {
    id: string;
    code: string;
    name_en: string;
    monthly_price: number;
    annual_price: number;
    trial_days: number;
    grace_period_days: number;
    max_branches: number;
    max_users: number;
    max_products: number;
  };
}) {
  const [monthly, setMonthly] = useState(String(plan.monthly_price));
  const [annual, setAnnual] = useState(String(plan.annual_price));
  const [trial, setTrial] = useState(String(plan.trial_days));
  const [grace, setGrace] = useState(String(plan.grace_period_days));
  const [branches, setBranches] = useState(String(plan.max_branches));
  const [users, setUsers] = useState(String(plan.max_users));
  const [products, setProducts] = useState(String(plan.max_products));
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-extrabold text-brand-navy">
          {plan.name_en} ({plan.code.toUpperCase()})
        </h3>
        {saved && <span className="text-xs font-semibold text-emerald-700">Saved ✓</span>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input
          type="number"
          step="0.01"
          value={monthly}
          onChange={(e) => setMonthly(e.target.value)}
          label="Monthly USD"
        />
        <Input
          type="number"
          step="0.01"
          value={annual}
          onChange={(e) => setAnnual(e.target.value)}
          label="Annual USD"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input
          type="number"
          value={trial}
          onChange={(e) => setTrial(e.target.value)}
          label="Trial Days"
        />
        <Input
          type="number"
          value={grace}
          onChange={(e) => setGrace(e.target.value)}
          label="Grace Days"
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Input
          type="number"
          value={branches}
          onChange={(e) => setBranches(e.target.value)}
          label="Max Branches"
        />
        <Input
          type="number"
          value={users}
          onChange={(e) => setUsers(e.target.value)}
          label="Max Users"
        />
        <Input
          type="number"
          value={products}
          onChange={(e) => setProducts(e.target.value)}
          label="Max SKUs"
        />
      </div>
      <Button
        size="sm"
        disabled={isPending}
        onClick={() => {
          setSaved(false);
          startTransition(async () => {
            const res = await adminUpdatePlanPricingAction({
              planId: plan.id,
              monthlyPrice: Number(monthly),
              annualPrice: Number(annual),
              trialDays: Number(trial),
              gracePeriodDays: Number(grace),
              maxBranches: Number(branches),
              maxUsers: Number(users),
              maxProducts: Number(products),
            });
            if (res.ok) setSaved(true);
          });
        }}
      >
        Save Plan Configuration
      </Button>
    </div>
  );
}

export function AdminConfirmBillingButton({
  billingEventId,
}: {
  billingEventId: string;
}) {
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          await adminConfirmBillingPaymentAction(billingEventId);
        })
      }
    >
      Confirm Payment & Activate
    </Button>
  );
}

export function AdminAnnouncementForm() {
  const [titleEn, setTitleEn] = useState('');
  const [titleSo, setTitleSo] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodySo, setBodySo] = useState('');
  const [severity, setSeverity] = useState<'info' | 'success' | 'warning' | 'critical'>('info');
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-brand-navy">
        Publish Bilingual Platform Announcement
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          value={titleSo}
          onChange={(e) => setTitleSo(e.target.value)}
          label="Title (Af-Soomaali)"
        />
        <Input
          value={titleEn}
          onChange={(e) => setTitleEn(e.target.value)}
          label="Title (English)"
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Textarea
          value={bodySo}
          onChange={(e) => setBodySo(e.target.value)}
          label="Body (Af-Soomaali)"
        />
        <Textarea
          value={bodyEn}
          onChange={(e) => setBodyEn(e.target.value)}
          label="Body (English)"
        />
      </div>
      <Select
        value={severity}
        onChange={(e) =>
          setSeverity(e.target.value as 'info' | 'success' | 'warning' | 'critical')
        }
        label="Severity"
      >
        <option value="info">Info</option>
        <option value="success">Success</option>
        <option value="warning">Warning</option>
        <option value="critical">Critical</option>
      </Select>
      <Button
        disabled={isPending || !titleEn || !titleSo}
        onClick={() =>
          startTransition(async () => {
            const res = await adminPublishAnnouncementAction({
              titleEn,
              titleSo,
              bodyEn,
              bodySo,
              severity,
            });
            if (res.ok) {
              setTitleEn('');
              setTitleSo('');
              setBodyEn('');
              setBodySo('');
            }
          })
        }
      >
        Publish Announcement
      </Button>
    </div>
  );
}

export function AdminSupportReplyButton({
  ticketId,
  tenantId,
  subject,
}: {
  ticketId: string;
  tenantId: string;
  subject: string;
}) {
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState<'in_progress' | 'resolved' | 'closed'>('resolved');
  const [justification, setJustification] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Respond
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Support Ticket — ${subject}`}>
        <div className="space-y-4 text-xs">
          {error && <div className="rounded bg-red-50 p-2 text-red-700">{error}</div>}
          <Input
            required
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            label="Mandatory Support Access Justification (Logged in Audit Trail)"
            placeholder="Responding to customer ticket..."
          />
          <Textarea
            required
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            label="Support Reply"
          />
          <Select
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as 'in_progress' | 'resolved' | 'closed')
            }
            label="Update Ticket Status"
          >
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const res = await adminReplySupportTicketAction({
                    ticketId,
                    tenantId,
                    replyMessage: reply,
                    newStatus: status,
                    justification,
                  });
                  if (!res.ok) setError(res.error || 'Error');
                  else setOpen(false);
                });
              }}
            >
              Send Reply & Log Access
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function AdminDispatchNotificationForm({
  tenants,
}: {
  tenants: { id: string; name: string }[];
}) {
  const [tenantId, setTenantId] = useState(tenants[0]?.id || '');
  const [titleSo, setTitleSo] = useState('Ogeysiiska Cusboonaysiinta Rukunka');
  const [titleEn, setTitleEn] = useState('Subscription Renewal Notice');
  const [msgSo, setMsgSo] = useState('Fadlan cusboonaysii rukunkaaga Ganacsi Pro.');
  const [msgEn, setMsgEn] = useState('Please review your Ganacsi Pro subscription status.');
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-brand-navy">
        Dispatch Targeted Tenant Notification
      </h3>
      <Select
        value={tenantId}
        onChange={(e) => setTenantId(e.target.value)}
        label="Target Business Workspace"
      >
        <option value="">—</option>
        {tenants.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </Select>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          value={titleSo}
          onChange={(e) => setTitleSo(e.target.value)}
          label="Title (SO)"
        />
        <Input
          value={titleEn}
          onChange={(e) => setTitleEn(e.target.value)}
          label="Title (EN)"
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Textarea
          value={msgSo}
          onChange={(e) => setMsgSo(e.target.value)}
          label="Message (SO)"
        />
        <Textarea
          value={msgEn}
          onChange={(e) => setMsgEn(e.target.value)}
          label="Message (EN)"
        />
      </div>
      <div className="flex items-center gap-3">
        <Button
          disabled={isPending || !tenantId}
          onClick={() => {
            setSent(false);
            startTransition(async () => {
              const res = await adminSendSubscriptionNotificationAction({
                tenantId,
                titleEn,
                titleSo,
                messageEn: msgEn,
                messageSo: msgSo,
              });
              if (res.ok) setSent(true);
            });
          }}
        >
          Send Notification
        </Button>
        {sent && <span className="text-xs font-semibold text-emerald-700">Dispatched ✓</span>}
      </div>
    </div>
  );
}
