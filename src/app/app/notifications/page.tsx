import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import {
  NotificationsCenter,
  type NotificationItem,
} from '@/components/modules/NotificationsCenter';

export default async function NotificationsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let notifications: NotificationItem[] = [];
  let announcements: {
    id: string;
    title_en: string;
    title_so: string;
    body_en: string;
    body_so: string;
    created_at: string;
  }[] = [];

  let initialPrefs = {
    low_stock: true,
    new_sale: false,
    large_discount: true,
    refund: true,
    customer_debt: true,
    supplier_payment_due: true,
    subscription_expiry: true,
    employee_invitation: true,
    system_announcement: true,
  };

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [nRes, aRes, pRes] = await Promise.all([
      supabase
        .from('notifications')
        .select('*')
        .eq('tenant_id', ctx.tenantId)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('announcements')
        .select('id, title_en, title_so, body_en, body_so, created_at')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(5),
      supabase
        .from('notification_preferences')
        .select('*')
        .eq('user_id', ctx.userId)
        .eq('tenant_id', ctx.tenantId)
        .maybeSingle(),
    ]);

    notifications = (nRes.data || []) as NotificationItem[];
    announcements = aRes.data || [];
    if (pRes.data) {
      initialPrefs = {
        low_stock: pRes.data.low_stock,
        new_sale: pRes.data.new_sale,
        large_discount: pRes.data.large_discount,
        refund: pRes.data.refund,
        customer_debt: pRes.data.customer_debt,
        supplier_payment_due: pRes.data.supplier_payment_due,
        subscription_expiry: pRes.data.subscription_expiry,
        employee_invitation: pRes.data.employee_invitation,
        system_announcement: pRes.data.system_announcement,
      };
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.notifications}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Digniinaha kaydka, qiimo-dhimista weyn, deymaha, dhammaadka rukunka, iyo bayaannada nidaamka.'
            : 'Real-time alerts for low stock, large discounts, refunds, debts, subscriptions, and announcements.'}
        </p>
      </div>

      <NotificationsCenter
        locale={locale}
        notifications={notifications}
        announcements={announcements}
        initialPrefs={initialPrefs}
      />
    </div>
  );
}
