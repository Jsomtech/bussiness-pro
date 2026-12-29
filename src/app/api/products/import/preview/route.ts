import { NextResponse, type NextRequest } from 'next/server';
import { requireWorkspacePermission } from '@/lib/auth/context';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { parseAndValidateBulkImport } from '@/lib/import-export/parser';

export const dynamic = 'force-dynamic';

/**
 * Steps 3–7 of the Bulk Import Workflow:
 * Receives uploaded Excel/CSV/Word file, validates MIME/extension/size/headers,
 * recalculates all landed costs & pricing on the server, checks duplicate SKUs,
 * and returns a preview table WITHOUT writing to the database.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireWorkspacePermission('inventory.manage');
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Please select a file to upload.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const supabase = createSupabaseServerClient();
    const { data: existingProducts } = await supabase
      .from('products')
      .select('sku')
      .eq('tenant_id', ctx.tenantId);

    const existingSkus = new Set<string>(
      (existingProducts || []).map((p: { sku: string }) => String(p.sku || '').toUpperCase())
    );

    const result = await parseAndValidateBulkImport({
      buffer,
      fileName: file.name,
      mimeType: file.type,
      existingSkus,
      defaultCurrency: ctx.currency,
    });

    if (!result.ok || !result.preview) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ ok: true, preview: result.preview }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Preview parsing failed.' },
      { status: 403 }
    );
  }
}
