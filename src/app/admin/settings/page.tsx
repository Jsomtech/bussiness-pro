import { getServerI18n } from '@/i18n/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function AdminSettingsPage() {
  const { t } = getServerI18n();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.settings}</h1>
        <p className="text-xs text-slate-500">
          J-Som Tech platform governance, data retention rules, and integration policy controls.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Platform Governance & Safeguards</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-slate-700">
          <div className="rounded-lg border border-slate-200 p-3.5">
            <p className="font-bold text-brand-navy">Zero Tenant Data Deletion Policy</p>
            <p className="mt-1 text-slate-600">
              Expired or suspended subscriptions transition workspaces to read-only mode without deleting historical financial, stock, or customer data.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5">
            <p className="font-bold text-brand-navy">Audited Support Access Enforcement</p>
            <p className="mt-1 text-slate-600">
              Database constraint <code>chk_support_justification</code> enforces a mandatory justification string for every platform support action.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3.5">
            <p className="font-bold text-brand-navy">Mobile-Money Provider Policy</p>
            <p className="mt-1 text-slate-600">
              EVC Plus, Zaad, and Sahal operate in manual transaction reference & reconciliation mode until written merchant API credentials and sandbox verification are provisioned server-side.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
