import Link from 'next/link';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { BulkExportPanel } from '@/components/modules/BulkExportPanel';

export default async function BulkExportProductsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  let categories: { id: string; name: string }[] = [];
  let suppliers: { id: string; name: string }[] = [];

  if (configured && ctx) {
    const supabase = createSupabaseServerClient();
    const [catRes, supRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, name')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('name'),
      supabase
        .from('suppliers')
        .select('id, name')
        .eq('tenant_id', ctx.tenantId)
        .eq('is_active', true)
        .order('name'),
    ]);
    categories = catRes.data || [];
    suppliers = supRes.data || [];
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/app/products"
          className="text-xs font-semibold text-brand-blue hover:underline"
        >
          ← {locale === 'so' ? 'Ku laabo Alaabta' : 'Back to Products'}
        </Link>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-brand-navy">
          {t.costing.bulkExport}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Dhoofi liiska alaabta iyo xisaabinta qiimaha adigoo ku helaya Excel, CSV, ama Word.'
            : 'Filter and export tenant-isolated product pricing, landed costs, and stock data in Excel, CSV, or Word.'}
        </p>
      </div>

      <BulkExportPanel
        locale={locale}
        categories={categories}
        suppliers={suppliers}
        branches={ctx?.authorizedBranches || []}
      />
    </div>
  );
}
