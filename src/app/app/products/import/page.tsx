import Link from 'next/link';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { BulkImportWizard } from '@/components/modules/BulkImportWizard';

export default async function BulkImportProductsPage() {
  const { locale, t } = getServerI18n();
  const configured = isSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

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
          {t.costing.bulkImport}
        </h1>
        <p className="text-xs text-slate-500">
          {locale === 'so'
            ? 'Soo geli boqollaal alaab ah adigoo isticmaalaya Excel (.xlsx), CSV (.csv), ama Word (.docx) oo leh hubin iyo xisaabin toos ah.'
            : 'Import products and landed-cost batches via Excel (.xlsx), CSV (.csv), or Word (.docx) with mandatory preview & validation.'}
        </p>
      </div>

      <BulkImportWizard
        locale={locale}
        activeBranchId={ctx?.activeBranch.id || ''}
        activeBranchName={ctx?.activeBranch.name || 'Main Branch'}
      />
    </div>
  );
}
