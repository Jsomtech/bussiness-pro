import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/utils/format';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AdminAnnouncementForm } from '@/components/modules/AdminConsoleControls';

export default async function AdminAnnouncementsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let list: {
    id: string;
    title_en: string;
    title_so: string;
    body_en: string;
    severity: string;
    created_at: string;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('announcements')
      .select('id, title_en, title_so, body_en, severity, created_at')
      .order('created_at', { ascending: false })
      .limit(25);
    list = data || [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.announcements}</h1>
        <p className="text-xs text-slate-500">
          Broadcast system maintenance windows, new feature releases, and notices in Somali and English.
        </p>
      </div>

      <AdminAnnouncementForm />

      <Card>
        <CardHeader>
          <CardTitle>Published Announcements</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {list.length === 0 ? (
            <p className="py-6 text-center text-slate-400">No announcements published yet.</p>
          ) : (
            list.map((a) => (
              <div
                key={a.id}
                className="flex items-start justify-between rounded-xl border border-slate-200 p-4"
              >
                <div>
                  <p className="font-bold text-brand-navy">
                    {a.title_so} / {a.title_en}
                  </p>
                  <p className="mt-1 text-slate-600">{a.body_en}</p>
                </div>
                <div className="text-right space-y-1">
                  <Badge variant="info">{a.severity}</Badge>
                  <p className="text-slate-400">{formatDate(a.created_at, locale)}</p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
