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
import { AdminSupportReplyButton } from '@/components/modules/AdminConsoleControls';

export default async function AdminSupportPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let tickets: {
    id: string;
    ticket_number: string;
    tenant_id: string;
    tenant_name: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    created_at: string;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('support_tickets')
      .select('*, tenants(name)')
      .order('created_at', { ascending: false })
      .limit(100);

    tickets = (data || []).map((tk) => {
      const ten = Array.isArray(tk.tenants) ? tk.tenants[0] : tk.tenants;
      return {
        id: tk.id,
        ticket_number: tk.ticket_number,
        tenant_id: tk.tenant_id,
        tenant_name: ten?.name || '—',
        subject: tk.subject,
        category: tk.category,
        priority: tk.priority,
        status: tk.status,
        created_at: tk.created_at,
      };
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.support}</h1>
        <p className="text-xs text-slate-500">
          Every J-Som Tech support response requires a written justification recorded in immutable audit logs.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket #</TableHead>
                <TableHead>Business</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Opened</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    No customer support tickets open.
                  </TableCell>
                </TableRow>
              ) : (
                tickets.map((tk) => (
                  <TableRow key={tk.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {tk.ticket_number}
                    </TableCell>
                    <TableCell className="font-medium">{tk.tenant_name}</TableCell>
                    <TableCell className="text-xs">{tk.subject}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          tk.priority === 'urgent' || tk.priority === 'high'
                            ? 'danger'
                            : 'default'
                        }
                      >
                        {tk.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={tk.status === 'resolved' ? 'success' : 'info'}>
                        {tk.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatDate(tk.created_at, locale)}
                    </TableCell>
                    <TableCell className="text-right">
                      <AdminSupportReplyButton
                        ticketId={tk.id}
                        tenantId={tk.tenant_id}
                        subject={tk.subject}
                      />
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
