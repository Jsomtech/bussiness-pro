import { BrandWordmark } from '@/components/layout/BrandWordmark';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { getServerI18n } from '@/i18n/server';
import { ShieldCheck } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = getServerI18n();

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Authority Panel */}
      <div className="hidden flex-col justify-between bg-brand-navy p-10 text-white lg:col-span-5 lg:flex">
        <div className="flex items-center justify-between">
          <BrandWordmark theme="dark" />
          <LanguageSwitcher currentLocale={locale} variant="dark" />
        </div>

        <div className="space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-green/30 bg-brand-secondary px-3 py-1 text-xs font-semibold text-brand-green">
            <ShieldCheck className="h-3.5 w-3.5" />
            Multi-Tenant Cloud SaaS • J-Som Tech
          </span>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight">
            {t.brand.heroHeadline}
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            {t.brand.altSlogan}
          </p>
          <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-6 text-xs text-slate-300">
            <div>
              <p className="font-bold text-white">POS & Kaydka Alaabta</p>
              <p className="mt-1">Iib degdeg ah, rasiid daabacaad, iyo diiwaanka kaydka.</p>
            </div>
            <div>
              <p className="font-bold text-white">Deymaha & Lacagaha</p>
              <p className="mt-1">Raadraaca EVC Plus, Zaad, Sahal, caddaan iyo xisaab-xir.</p>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-400">
          © {new Date().getFullYear()} J-Som Tech. {t.brand.slogan}
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col justify-between bg-brand-bg p-6 sm:p-10 lg:col-span-7">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="lg:hidden">
            <BrandWordmark theme="light" />
          </div>
          <div className="lg:hidden">
            <LanguageSwitcher currentLocale={locale} variant="light" />
          </div>
        </div>

        <div className="mx-auto w-full max-w-md py-8">{children}</div>

        <p className="text-center text-xs text-slate-500">
          Ganacsi Pro by J-Som Tech — Baidoa • Mogadishu • Somalia
        </p>
      </div>
    </div>
  );
}
