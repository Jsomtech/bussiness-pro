import { AlertTriangle, Database, CheckCircle2, FlaskConical, RotateCcw } from 'lucide-react';
import { isLocalSandboxMode } from '@/lib/supabase/config';
import { resetLocalSandboxAction } from '@/actions/sandbox';
import type { SupportedLocale } from '@/i18n';

export function SupabaseConfigBanner({ locale = 'so' }: { locale?: SupportedLocale }) {
  const sandbox = isLocalSandboxMode();

  if (sandbox) {
    return (
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/90 px-4 py-3 text-xs text-slate-800 shadow-sm">
        <div className="flex items-start gap-2.5">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
          <div>
            <p className="font-bold text-brand-navy">
              {locale === 'so'
                ? 'Habka Tijaabada Maxalliga ah (Local No-DB Test Sandbox)'
                : 'Local No-DB Test Sandbox Active'}
            </p>
            <p className="text-slate-600">
              {locale === 'so'
                ? 'Waxaad si buuxda u tijaabin kartaa Diiwaangelinta, Onboarding (11 tallaabo), POS, Kaydka, Warbixinada & Super Admin iyadoo xogta si ku-meel-gaar ah loogu kaydinayo .local-sandbox/db.json. Marka aad ku xirto Supabase (.env.local) ama Vercel, habkan si toos ah ayuu u damayaa.'
                : 'Test Registration, 11-Step Onboarding, POS, Inventory, Reports & J-Som Tech Super Admin end-to-end locally (.local-sandbox/db.json). Automatically disabled when Supabase env vars or Vercel production are configured.'}
            </p>
          </div>
        </div>

        <form action={resetLocalSandboxAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {locale === 'so' ? 'Tirtir Xogta Tijaabada' : 'Reset Sandbox'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950 shadow-sm">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="space-y-2 text-sm">
          <p className="font-bold text-brand-navy">
            {locale === 'so'
              ? 'Xiriirka Keydka Xogta (Supabase) Weli Lama Xirin (.env.local)'
              : 'Supabase Backend Connection Required (.env.local)'}
          </p>
          <p className="text-amber-900">
            {locale === 'so'
              ? 'Ganacsi Pro ma isticmaalo xog been-abuur ah (hardcoded demo numbers). Si aad u diiwaangeliso ganacsi, u fuliso iibka POS, una kaydiso xogta dhabta ah, ku xir mashruucaaga Supabase:'
              : 'Ganacsi Pro enforces strict zero-demo-data rules. To authenticate users, isolate business workspaces, and persist real financial transactions, configure your Supabase credentials:'}
          </p>
          <ol className="list-decimal space-y-1 pl-5 text-xs text-amber-900">
            <li>
              Copy <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">.env.example</code> to{' '}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">.env.local</code>.
            </li>
            <li>
              Set <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
            </li>
            <li>
              Apply SQL migrations <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">supabase/migrations/0001..0009</code> via{' '}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">npx supabase db push</code>.
            </li>
          </ol>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-amber-800">
            <span className="inline-flex items-center gap-1">
              <Database className="h-3.5 w-3.5" /> 41 RLS-Protected Tables Ready
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> Atomic PL/pgSQL Financial Ledgers Ready
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
