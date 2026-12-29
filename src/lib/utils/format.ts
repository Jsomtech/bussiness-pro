export type SupportedLocale = 'so' | 'en';

export function formatCurrency(
  amount: number | string | null | undefined,
  currencyCode: string = 'USD',
  locale: SupportedLocale = 'so'
): string {
  const numeric = typeof amount === 'string' ? Number(amount) : (amount ?? 0);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const intlLocale = locale === 'so' ? 'so-SO' : 'en-US';
  const code = (currencyCode || 'USD').toUpperCase();

  try {
    return new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${code} ${safe.toFixed(2)}`;
  }
}

export function formatNumber(
  value: number | string | null | undefined,
  locale: SupportedLocale = 'so',
  maxDecimals: number = 2
): string {
  const numeric = typeof value === 'string' ? Number(value) : (value ?? 0);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat(locale === 'so' ? 'so-SO' : 'en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(safe);
}

export function formatDate(
  dateInput: string | Date | null | undefined,
  locale: SupportedLocale = 'so',
  includeTime: boolean = false
): string {
  if (!dateInput) return '—';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';

  const intlLocale = locale === 'so' ? 'so-SO' : 'en-GB';
  return new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}

export function slugifyBusinessName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'ganacsi'}-${suffix}`;
}
