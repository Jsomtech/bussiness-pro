import Link from 'next/link';
import { cn } from '@/lib/utils/cn';

/**
 * Brand Wordmark for Ganacsi Pro by J-Som Tech.
 * Per Section 4: Uses official J-Som Tech logo image if supplied via `logoUrl`,
 * and never invents or distorts a graphic logo.
 */
export function BrandWordmark({
  href = '/',
  theme = 'light',
  logoUrl,
  compact = false,
  className,
}: {
  href?: string;
  theme?: 'light' | 'dark';
  logoUrl?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const isDark = theme === 'dark';

  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5 group', className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt="J-Som Tech — Ganacsi Pro"
          className="h-9 w-auto object-contain"
        />
      ) : (
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-extrabold text-sm tracking-tighter border',
            isDark
              ? 'bg-brand-green text-brand-navy border-brand-green'
              : 'bg-brand-navy text-brand-green border-brand-navy'
          )}
          aria-hidden="true"
        >
          GP
        </span>
      )}
      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'text-base font-extrabold tracking-tight',
              isDark ? 'text-white' : 'text-brand-navy'
            )}
          >
            GANACSI <span className={isDark ? 'text-brand-green' : 'text-brand-blue'}>PRO</span>
          </span>
          <span
            className={cn(
              'mt-0.5 text-[10px] font-semibold uppercase tracking-widest',
              isDark ? 'text-slate-300' : 'text-slate-500'
            )}
          >
            by J-Som Tech
          </span>
        </div>
      )}
    </Link>
  );
}
