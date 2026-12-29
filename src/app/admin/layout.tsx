import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured, isLocalSandboxMode } from '@/lib/supabase/config';
import { requirePlatformAdmin } from '@/lib/auth/context';
import { AdminShell } from '@/components/layout/AdminShell';
import { SupabaseConfigBanner } from '@/components/layout/SupabaseConfigBanner';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  if (!configured) {
    return (
      <AdminShell
        locale={locale}
        t={t}
        adminName="J-Som Tech Setup"
        platformRole="unconfigured"
      >
        <div className="space-y-6">
          <SupabaseConfigBanner locale={locale} />
          {children}
        </div>
      </AdminShell>
    );
  }

  const admin = await requirePlatformAdmin({ redirectOnFail: true });

  return (
    <AdminShell
      locale={locale}
      t={t}
      adminName={admin?.fullName || 'J-Som Tech Admin'}
      platformRole={admin?.platformRole || 'platform_admin'}
    >
      {isLocalSandboxMode() && (
        <div className="mb-5">
          <SupabaseConfigBanner locale={locale} />
        </div>
      )}
      {children}
    </AdminShell>
  );
}
