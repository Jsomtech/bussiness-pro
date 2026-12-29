import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured, isLocalSandboxMode } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { WorkspaceShell } from '@/components/layout/WorkspaceShell';
import { SupabaseConfigBanner } from '@/components/layout/SupabaseConfigBanner';
import { AlertTriangle } from 'lucide-react';

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <WorkspaceShell
        locale={locale}
        t={t}
        tenantName={locale === 'so' ? 'Goobta Ganacsiga (Aan Weli Xirnayn)' : 'Unconfigured Workspace'}
        roleCode="owner"
        fullName="Setup Mode"
        currency="USD"
        planLabel="Setup"
        subscriptionStatus="pending_config"
        isPlatformAdmin={false}
        unreadNotifications={0}
        branches={[]}
        selectedBranchValue=""
        canAccessAllBranches={true}
      >
        <div className="space-y-6">
          <SupabaseConfigBanner locale={locale} />
          {children}
        </div>
      </WorkspaceShell>
    );
  }

  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const ctx = await getVerifiedWorkspaceContext();
  if (!ctx) {
    redirect('/onboarding');
  }

  const { count: unreadCount } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', ctx.tenantId)
    .eq('is_read', false);

  const selectedValue =
    ctx.selectedBranchFilterId === null ? 'all' : ctx.activeBranch.id;

  return (
    <WorkspaceShell
      locale={locale}
      t={t}
      tenantName={ctx.tenantName}
      roleCode={ctx.roleCode}
      fullName={ctx.fullName}
      currency={ctx.currency}
      planLabel={
        locale === 'so'
          ? ctx.subscription?.planNameSo || 'Koboc'
          : ctx.subscription?.planNameEn || 'Growth'
      }
      subscriptionStatus={ctx.subscription?.status || ctx.tenantStatus}
      isPlatformAdmin={['platform_support', 'platform_admin', 'platform_owner'].includes(
        ctx.platformRole
      )}
      unreadNotifications={unreadCount || 0}
      branches={ctx.authorizedBranches}
      selectedBranchValue={selectedValue}
      canAccessAllBranches={ctx.canAccessAllBranches}
    >
      {isLocalSandboxMode() && (
        <div className="mb-5">
          <SupabaseConfigBanner locale={locale} />
        </div>
      )}
      {ctx.tenantStatus === 'suspended' && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-red-300 bg-red-50 px-5 py-3.5 text-xs text-red-900">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
            <span>
              {locale === 'so'
                ? 'Rukunka ganacsigaaga waa la hakiyay. Xogtaadu waa badqabtaa (Read-Only), fadlan cusboonaysii rukunka si aad u diiwaangeliso iib cusub.'
                : 'Your subscription is currently suspended. All historical records remain safe in read-only mode. Renew your plan to resume transactions.'}
            </span>
          </div>
          <Link
            href="/app/subscription"
            className="shrink-0 rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white hover:bg-red-700"
          >
            {locale === 'so' ? 'Cusboonaysii' : 'Renew Plan'}
          </Link>
        </div>
      )}
      {children}
    </WorkspaceShell>
  );
}
