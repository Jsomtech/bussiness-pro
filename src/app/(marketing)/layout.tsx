import Link from 'next/link';
import { BrandWordmark } from '@/components/layout/BrandWordmark';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { getServerI18n } from '@/i18n/server';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = getServerI18n();

  const navLinks = [
    { href: '/', label: t.marketingNav.home },
    { href: '/features', label: t.marketingNav.features },
    { href: '/solutions', label: t.marketingNav.solutions },
    { href: '/pricing', label: t.marketingNav.pricing },
    { href: '/about', label: t.marketingNav.about },
    { href: '/faq', label: t.marketingNav.faq },
    { href: '/contact', label: t.marketingNav.contact },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-brand-bg">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandWordmark theme="light" />

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary Navigation">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-slate-700 transition-colors hover:text-brand-blue"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageSwitcher currentLocale={locale} variant="light" />
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
            >
              {t.common.login}
            </Link>
            <Link
              href="/register"
              className={cn(buttonVariants({ variant: 'primary', size: 'sm' }))}
            >
              {t.common.startFreeTrial}
            </Link>
          </div>
        </div>
        {/* Mobile scrollable nav */}
        <div className="flex items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2 text-xs font-medium text-slate-600 lg:hidden">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap hover:text-brand-blue"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer with Official J-Som Tech Branding */}
      <footer className="border-t border-brand-secondary bg-brand-navy text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="space-y-3 md:col-span-2">
              <BrandWordmark theme="dark" />
              <p className="max-w-md text-sm text-slate-300">{t.brand.altSlogan}</p>
              <p className="text-xs font-semibold text-brand-green">{t.brand.slogan}</p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                {locale === 'so' ? 'Boggaga Nidaamka' : 'Platform'}
              </h4>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link href="/features" className="hover:text-white">
                    {t.marketingNav.features}
                  </Link>
                </li>
                <li>
                  <Link href="/solutions" className="hover:text-white">
                    {t.marketingNav.solutions}
                  </Link>
                </li>
                <li>
                  <Link href="/pricing" className="hover:text-white">
                    {t.marketingNav.pricing}
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-white">
                    {t.marketingNav.faq}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                J-Som Tech
              </h4>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link href="/about" className="hover:text-white">
                    {t.marketingNav.about}
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-white">
                    {t.marketingNav.contact}
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-white">
                    {t.common.login}
                  </Link>
                </li>
                <li className="text-xs text-slate-400">Baidoa & Mogadishu, Somalia</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
            <p>
              © {new Date().getFullYear()} J-Som Tech. All rights reserved. Ganacsi Pro™ is owned and developed by J-Som Tech.
            </p>
            <p>Somali & English • Multi-Tenant Cloud SaaS • PWA</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
