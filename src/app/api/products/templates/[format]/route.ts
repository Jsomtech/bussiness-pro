import { NextResponse, type NextRequest } from 'next/server';
import {
  generateCsvImportTemplate,
  generateExcelImportTemplate,
  generateWordImportTemplate,
} from '@/lib/import-export/templates';
import { TEMPLATE_FILENAMES } from '@/lib/import-export/spec';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: { format: string } }
) {
  const fmt = (context.params.format || '').toLowerCase();

  if (fmt === 'xlsx') {
    const buffer = await generateExcelImportTemplate();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${TEMPLATE_FILENAMES.xlsx}"`,
      },
    });
  }

  if (fmt === 'csv') {
    const buffer = generateCsvImportTemplate();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${TEMPLATE_FILENAMES.csv}"`,
      },
    });
  }

  if (fmt === 'docx') {
    const buffer = await generateWordImportTemplate();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${TEMPLATE_FILENAMES.docx}"`,
      },
    });
  }

  return NextResponse.json(
    { error: 'Unsupported template format. Use xlsx, csv, or docx.' },
    { status: 400 }
  );
}
