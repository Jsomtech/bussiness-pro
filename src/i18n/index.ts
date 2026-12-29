import { en, type Dictionary } from './en';
import { so } from './so';
import type { SupportedLocale } from '@/lib/utils/format';

export const dictionaries: Record<SupportedLocale, Dictionary> = {
  so,
  en,
};

export const LOCALE_COOKIE_NAME = 'ganacsi_locale';
export const BRANCH_COOKIE_NAME = 'ganacsi_branch';

export function normalizeLocale(input?: string | null): SupportedLocale {
  if (input === 'en') return 'en';
  return 'so';
}

export function getDictionary(locale?: string | null): Dictionary {
  return dictionaries[normalizeLocale(locale)];
}

export type { Dictionary, SupportedLocale };
