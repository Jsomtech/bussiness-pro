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

export default async function AdminUsersPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let users: {
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    platform_role: string;
    preferred_language: string;
    is_active: boolean;
    created_at: string;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, platform_role, preferred_language, is_active, created_at')
      .order('created_at', { ascending: false })
      .limit(200);
    users = data || [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.users}</h1>
        <p className="text-xs text-slate-500">
          Platform user directory and J-Som Tech staff role overview.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Full Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Platform Role</TableHead>
                <TableHead>Lang</TableHead>
                <TableHead>Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No user profiles found.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-semibold text-brand-navy">
                      {u.full_name || '—'}
                    </TableCell>
                    <TableCell className="text-xs">{u.email || '—'}</TableCell>
                    <TableCell className="text-xs">{u.phone || '—'}</TableCell>
                    <TableCell>
                      <Badge
                        variant={u.platform_role !== 'user' ? 'navy' : 'default'}
                      >
                        {u.platform_role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs uppercase">{u.preferred_language}</TableCell>
                    <TableCell className="text-xs">{formatDate(u.created_at, locale)}</TableCell>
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
