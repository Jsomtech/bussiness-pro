import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { SupportCenter } from '@/components/modules/SupportCenter';

export default async function HelpPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let tickets: {
    id: string;
    ticket_number: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    created_at: string;
  }[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('support_tickets')
      .select('id, ticket_number, subject, category, priority, status, created_at')
      .eq('tenant_id', ctx.tenantId)
      .order('created_at', { ascending: false });

    tickets = data || [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.workspaceNav.help}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Hagaha isticmaalka Ganacsi Pro iyo xiriirka tooska ah ee kooxda taageerada J-Som Tech.'
            : 'Searchable operational guides and controlled support ticket channel with J-Som Tech.'}
        </p>
      </div>

      <SupportCenter locale={locale} tickets={tickets} />
    </div>
  );
}
