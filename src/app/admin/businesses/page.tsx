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
import { AdminTenantStatusButton } from '@/components/modules/AdminConsoleControls';

export default async function AdminBusinessesPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();

  let tenants: {
    id: string;
    name: string;
    slug: string;
    business_category: string;
    city: string;
    default_currency: string;
    status: string;
    created_at: string;
  }[] = [];

  if (configured) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('tenants')
      .select('id, name, slug, business_category, city, default_currency, status, created_at')
      .order('created_at', { ascending: false });
    tenants = data || [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-navy">{t.adminNav.businesses}</h1>
        <p className="text-xs text-slate-500">
          Approve, suspend, or reactivate registered business workspaces. Tenant financial records are never deleted.
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Business</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Currency</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    No tenants registered yet.
                  </TableCell>
                </TableRow>
              ) : (
                tenants.map((biz) => (
                  <TableRow key={biz.id}>
                    <TableCell>
                      <p className="font-bold text-brand-navy">{biz.name}</p>
                      <p className="text-[11px] font-mono text-slate-400">{biz.slug}</p>
                    </TableCell>
                    <TableCell className="text-xs">{biz.business_category}</TableCell>
                    <TableCell className="text-xs">{biz.city}</TableCell>
                    <TableCell className="text-xs font-semibold">{biz.default_currency}</TableCell>
                    <TableCell className="text-xs">{formatDate(biz.created_at, locale)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          biz.status === 'active'
                            ? 'success'
                            : biz.status === 'suspended'
                              ? 'danger'
                              : 'info'
                        }
                      >
                        {biz.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <AdminTenantStatusButton
                        tenantId={biz.id}
                        tenantName={biz.name}
                        currentStatus={biz.status}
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
