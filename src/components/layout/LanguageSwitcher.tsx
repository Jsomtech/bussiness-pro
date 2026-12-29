'use client';

import { useTransition } from 'react';
import { Globe } from 'lucide-react';
import { setLanguagePreferenceAction } from '@/actions/preferences';
import type { SupportedLocale } from '@/i18n';
import { cn } from '@/lib/utils/cn';

export function LanguageSwitcher({
  currentLocale,
  variant = 'light',
}: {
  currentLocale: SupportedLocale;
  variant?: 'light' | 'dark';
}) {
  const [isPending, startTransition] = useTransition();
  const nextLocale: SupportedLocale = currentLocale === 'so' ? 'en' : 'so';

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          await setLanguagePreferenceAction(nextLocale);
        });
      }}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50',
        variant === 'dark'
          ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      )}
      title={currentLocale === 'so' ? 'Switch to English' : 'U beddel Af-Soomaali'}
    >
      <Globe className="h-3.5 w-3.5" />
      <span>{currentLocale === 'so' ? 'EN' : 'SO'}</span>
    </button>
  );
}
