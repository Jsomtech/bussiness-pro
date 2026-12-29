import { cookies } from 'next/headers';
import {
  getDictionary,
  LOCALE_COOKIE_NAME,
  normalizeLocale,
  type Dictionary,
  type SupportedLocale,
} from './index';

export function getServerLocale(): SupportedLocale {
  const cookieStore = cookies();
  return normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
}

export function getServerI18n(): { locale: SupportedLocale; t: Dictionary } {
  const locale = getServerLocale();
  return {
    locale,
    t: getDictionary(locale),
  };
}
