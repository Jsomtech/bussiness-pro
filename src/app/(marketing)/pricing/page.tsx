import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { getServerI18n } from '@/i18n/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';

interface PlanRow {
  code: string;
  name_en: string;
  name_so: string;
  description_en: string;
  description_so: string;
  currency_code: string;
  monthly_price: number;
  annual_price: number;
  trial_days: number;
  features_en: string[];
  features_so: string[];
}

const DEFAULT_PLANS: PlanRow[] = [
  {
    code: 'starter',
    name_en: 'Starter',
    name_so: 'Bilow (Starter)',
    description_en: 'Single branch essentials: POS, products, customers & basic reports.',
    description_so: 'Hal xarun: POS, alaabta, macaamiisha iyo warbixinada aasaasiga ah.',
    currency_code: 'USD',
    monthly_price: 15,
    annual_price: 150,
    trial_days: 14,
    features_en: ['1 Branch', 'Up to 2 Users', 'POS & Printable Receipts', 'Product Catalog', 'Customer Receivables'],
    features_so: ['1 Xarun', 'Ilaa 2 Shaqaale', 'POS & Rasiid Daabacaad', 'Diiwaanka Alaabta', 'Deymaha Macaamiisha'],
  },
  {
    code: 'growth',
    name_en: 'Growth',
    name_so: 'Koboc (Growth)',
    description_en: 'Inventory ledger, suppliers, purchase orders, expenses & reconciliation.',
    description_so: 'Kaydka, alaab-qeybiyeyaasha, iibsiga, kharashaadka iyo hubinta lacagaha.',
    currency_code: 'USD',
    monthly_price: 29,
    annual_price: 290,
    trial_days: 14,
    features_en: ['1 Branch', 'Up to 6 Users', 'Stock Movement Ledger', 'Suppliers & Purchases', 'Expense Approval Workflow'],
    features_so: ['1 Xarun', 'Ilaa 6 Shaqaale', 'Dhaqdhaqaaqa Kaydka', 'Alaab-qeybiyeyaasha & Iibsiga', 'Maamulka Kharashaadka'],
  },
  {
    code: 'business',
    name_en: 'Business',
    name_so: 'Ganacsi Weyn (Business)',
    description_en: 'Multi-branch management, advanced financial reports, RBAC & CSV/PDF exports.',
    description_so: 'Maamulka laamaha badan, 15 warbixin maaliyadeed, iyo dhoofinta CSV/PDF.',
    currency_code: 'USD',
    monthly_price: 59,
    annual_price: 590,
    trial_days: 14,
    features_en: ['Up to 5 Branches', 'Up to 20 Users', 'Inter-Branch Stock Transfers', 'All 15 Reports & Exports', 'Advanced Permissions'],
    features_so: ['Ilaa 5 Laamood', 'Ilaa 20 Shaqaale', 'Wareejinta Kaydka Laamaha', '15 Warbixin & Dhoofin', 'Awoodaha Shaqaalaha'],
  },
  {
    code: 'enterprise',
    name_en: 'Enterprise',
    name_so: 'Shirkadaha Waaweyn (Enterprise)',
    description_en: 'Custom limits, dedicated onboarding, and priority J-Som Tech support.',
    description_so: 'Xaddid la\'aan, hirgelin gaar ah, iyo taageero mudnaan leh oo J-Som Tech ah.',
    currency_code: 'USD',
    monthly_price: 129,
    annual_price: 1290,
    trial_days: 14,
    features_en: ['Custom Branches & Users', 'Executive Analytics', 'Custom Onboarding', 'Priority Support'],
    features_so: ['Laamo & Shaqaale Gaar ah', 'Falanqeyn Sare', 'Tababar Gaar ah', 'Taageero Degdeg ah'],
  },
];

export default async function PricingPage() {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';

  let plans: PlanRow[] = DEFAULT_PLANS;
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServerClient();
    const { data } = await supabase
      .from('subscription_plans')
      .select('*')
      .eq('is_public', true)
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (data && data.length > 0) {
      plans = data as PlanRow[];
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-extrabold text-brand-navy sm:text-4xl">
          {isSo ? 'Qiimaha Xirmooyinka Ganacsi Pro' : 'Simple, Configurable Pricing'}
        </h1>
        <p className="mt-3 text-sm text-slate-600 sm:text-base">
          {isSo
            ? 'Dhammaan xirmooyinku waxay leeyihiin tijaabo bilaash ah. Haddii rukunku dhaco, xogta ganacsigaaga weligeed lama tirtirayo.'
            : 'Every plan begins with a free trial. Your business records are never deleted if a subscription expires.'}
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => {
          const highlighted = p.code === 'growth' || p.code === 'business';
          const features = isSo ? p.features_so : p.features_en;
          return (
            <Card
              key={p.code}
              className={cn(
                'flex flex-col justify-between',
                p.code === 'business' && 'border-2 border-brand-blue'
              )}
            >
              <CardContent className="space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-brand-navy">
                    {isSo ? p.name_so : p.name_en}
                  </h3>
                  {p.code === 'business' && (
                    <Badge variant="info">{isSo ? 'Laamo Badan' : 'Multi-Branch'}</Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {isSo ? p.description_so : p.description_en}
                </p>
                <div className="border-y border-slate-100 py-3">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold text-brand-navy tabular-nums">
                      {formatCurrency(p.monthly_price, p.currency_code, locale)}
                    </span>
                    <span className="text-xs text-slate-500">/ {isSo ? 'bishii' : 'mo'}</span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-700 font-medium">
                    {isSo ? 'Sanadkii:' : 'Annual:'}{' '}
                    {formatCurrency(p.annual_price, p.currency_code, locale)} / {isSo ? 'sanad' : 'yr'}
                  </p>
                </div>
                <ul className="space-y-2 text-xs text-slate-700">
                  {features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <div className="p-6 pt-0">
                <Link
                  href={`/register?plan=${p.code}`}
                  className={cn(
                    buttonVariants({ variant: highlighted ? 'primary' : 'outline' }),
                    'w-full'
                  )}
                >
                  {t.common.startFreeTrial} ({p.trial_days}d)
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
