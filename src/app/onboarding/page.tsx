import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured, isRealSupabaseConfigured } from '@/lib/supabase/config';
import { getVerifiedWorkspaceContext } from '@/lib/auth/context';
import { BrandWordmark } from '@/components/layout/BrandWordmark';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { SupabaseConfigBanner } from '@/components/layout/SupabaseConfigBanner';
import { OnboardingWizard } from '@/components/modules/OnboardingWizard';

export default async function OnboardingPage() {
  const { locale } = getServerI18n();
  const configured = isSupabaseConfigured();
  const realDb = isRealSupabaseConfigured();
  const ctx = configured ? await getVerifiedWorkspaceContext() : null;

  return (
    <div className="min-h-screen bg-brand-bg">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandWordmark theme="light" />
          <LanguageSwitcher currentLocale={locale} />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
        {!realDb && <SupabaseConfigBanner locale={locale} />}
        <OnboardingWizard
          locale={locale}
          hasExistingWorkspace={Boolean(ctx)}
          initialStep={ctx?.onboardingStep || 2}
        />
      </main>
    </div>
  );
}
