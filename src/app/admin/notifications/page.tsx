import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AdminDispatchNotificationForm } from '@/components/modules/AdminConsoleControls';

export default async function AdminNotificationsPage() {
  const { t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let tenants: { id: string; name: string }[] = [];
  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('tenants')
      .select('id, name')
      .order('name');
    tenants = data || [];
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.notifications}</h1>
        <p className="text-xs text-slate-500">
          Send bilingual renewal reminders and important operational alerts directly to a business workspace.
        </p>
      </div>

      <AdminDispatchNotificationForm tenants={tenants} />
    </div>
  );
}
