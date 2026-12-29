import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { SettingsManager } from '@/components/modules/SettingsManager';

export default async function SettingsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let city = 'Baidoa';
  let address = '';
  let phone = '';

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const { data: tenant } = await supabase
      .from('tenants')
      .select('city, address, phone')
      .eq('id', ctx.tenantId)
      .maybeSingle();

    city = tenant?.city || 'Baidoa';
    address = tenant?.address || '';
    phone = tenant?.phone || '';
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.settings}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Maamul xogta ganacsiga, lacagta, canshuurta, qaabka rasiidka, iyo hababka lacag-bixinta.'
            : 'Configure business identity, base currency, tax rates, receipt layout, and payment methods.'}
        </p>
      </div>

      <SettingsManager
        locale={locale}
        canManage={ctx?.permissions.has('settings.manage') || false}
        initial={{
          businessName: ctx?.tenantName || '',
          city,
          address,
          phone,
          defaultCurrency: ctx?.currency || 'USD',
          defaultLanguage: ctx?.language || 'so',
          taxEnabled: ctx?.settings.tax_enabled || false,
          defaultTaxRate: ctx?.settings.default_tax_rate || 0,
          invoicePrefix: ctx?.settings.invoice_prefix || 'INV',
          receiptFooter:
            ctx?.settings.receipt_footer ||
            'Mahadsanid! Ganacsi Wanaagsan — Powered by Ganacsi Pro',
          expenseApprovalThreshold: ctx?.settings.expense_approval_threshold || 500,
          enabledPaymentMethods: ctx?.settings.enabled_payment_methods || [
            'cash',
            'evc_plus',
            'zaad',
            'sahal',
          ],
        }}
      />
    </div>
  );
}
