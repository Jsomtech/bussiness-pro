import { NextResponse } from 'next/server';
import { isSupabaseConfigured, isLocalSandboxMode } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const start = Date.now();
  const configured = isSupabaseConfigured();

  if (isLocalSandboxMode()) {
    return NextResponse.json({
      status: 'sandbox',
      product: 'Ganacsi Pro by J-Som Tech',
      database: 'local_test_sandbox',
      latencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    });
  }

  if (!configured) {
    return NextResponse.json({
      status: 'unconfigured',
      product: 'Ganacsi Pro by J-Som Tech',
      database: 'pending_env_setup',
      latencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const supabase = createSupabaseServerClient();
    const { error } = await supabase
      .from('subscription_plans')
      .select('id', { count: 'exact', head: true });

    return NextResponse.json({
      status: error ? 'degraded' : 'healthy',
      product: 'Ganacsi Pro by J-Som Tech',
      database: error ? error.message : 'connected',
      rlsEnforced: true,
      latencyMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: 'unhealthy',
        error: err instanceof Error ? err.message : 'Database unreachable',
        latencyMs: Date.now() - start,
      },
      { status: 503 }
    );
  }
}
