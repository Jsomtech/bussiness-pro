import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/utils/format';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export default async function AdminAuditLogsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let logs: {
    id: string;
    action: string;
    entity_type: string;
    entity_id: string | null;
    actor_role: string | null;
    is_platform_support_access: boolean;
    support_justification: string | null;
    created_at: string;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('audit_logs')
      .select(
        'id, action, entity_type, entity_id, actor_role, is_platform_support_access, support_justification, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(200);
    logs = data || [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.auditLogs}</h1>
        <p className="text-xs text-slate-500">
          Immutable platform and tenant security audit trail (protected by PostgreSQL BEFORE UPDATE/DELETE trigger).
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Actor Role</TableHead>
                <TableHead>Support Access / Justification</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-xs text-slate-400">
                    No audit log entries recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(l.created_at, locale, true)}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-brand-navy">
                      {l.action}
                    </TableCell>
                    <TableCell className="text-xs">
                      {l.entity_type} {l.entity_id ? `(${l.entity_id.slice(0, 8)})` : ''}
                    </TableCell>
                    <TableCell className="text-xs">{l.actor_role || 'authenticated'}</TableCell>
                    <TableCell className="text-xs">
                      {l.is_platform_support_access ? (
                        <div>
                          <Badge variant="warning">Support Access</Badge>
                          <p className="mt-0.5 text-slate-600">{l.support_justification}</p>
                        </div>
                      ) : (
                        <span className="text-slate-400">Standard Workspace Action</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
