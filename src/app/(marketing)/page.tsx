import Link from 'next/link';
import {
  ShoppingCart,
  Boxes,
  Users,
  Wallet,
  Building2,
  BarChart3,
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  ArrowRight,
  Receipt,
  Store,
} from 'lucide-react';
import { getServerI18n } from '@/i18n/server';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils/cn';

export default function MarketingHomePage() {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';

  const coreFeatures = [
    {
      icon: ShoppingCart,
      title: isSo ? 'Iibka & POS Casri ah' : 'Point of Sale & Invoicing',
      desc: isSo
        ? 'Iskaani barcode, xisaabi qiimo-dhimista, qabo lacag caddaan ama qayb-bixin, soona saar rasiid PDF/daabacaad ah.'
        : 'Barcode scanning, fast cart checkout, partial & credit sales, and instant printable/PDF receipts.',
    },
    {
      icon: Boxes,
      title: isSo ? 'Maamulka Alaabta & Kaydka' : 'Inventory & Stock Ledger',
      desc: isSo
        ? 'Diiwaan aan la tiri karin oo raadraaca alaab kasta oo soo gasha, baxda, ama loo wareejiyo laan kale.'
        : 'Immutable stock movement ledger tracking goods receipts, sales deductions, counts, transfers, and low-stock alerts.',
    },
    {
      icon: Users,
      title: isSo ? 'Macaamiisha & Deymaha' : 'Customers & Credit Ledger',
      desc: isSo
        ? 'La soco cidda wax ku leh ganacsigaaga, taariikhda bixinta, iyo warbixinada macaamiisha.'
        : 'Track credit sales, partial collections, overdue receivables, and printable customer statements.',
    },
    {
      icon: Smartphone,
      title: isSo ? 'Diiwaanka EVC Plus, Zaad & Sahal' : 'Mobile Money & Payment Records',
      desc: isSo
        ? 'Ku diiwaangeli tixraaca lacagaha moobilka, caddaanka, iyo bangiga oo si fudud isugu waafaji xisaabta.'
        : 'Record and reconcile Cash, EVC Plus, Zaad, Sahal, and Bank transfers with verifiable reference numbers.',
    },
    {
      icon: Wallet,
      title: isSo ? 'Kharashaadka & Alaab-qeybiyeyaasha' : 'Expenses & Supplier Payables',
      desc: isSo
        ? 'Kala saar kharashka shaqada (kiro, koronto, mushahar) iyo iibsiga alaabta si faa\'iidadaadu u caddaato.'
        : 'Separate operating expenses with approval workflows from supplier purchase orders and payable balances.',
    },
    {
      icon: Building2,
      title: isSo ? 'Laamo Badan & Warbixino' : 'Multi-Branch & 15 Financial Reports',
      desc: isSo
        ? 'Maamul dhammaan laamahaaga hal meel, xadid awoodaha shaqaalaha, oo arag qiyaasta faa\'iidada.'
        : 'Manage multiple branches with strict role permissions, inter-branch transfers, and CSV/PDF management reports.',
    },
  ];

  const categories = isSo
    ? [
        'Dukaamada Tafaariiqda',
        'Suuqyada Waaweyn (Supermarkets)',
        'Mini-Markets',
        'Farmashiyeyaasha',
        'Dukaamada Dharka & Kabaha',
        'Qalabka Korontada & Moobilada',
        'Maqaayadaha & Kafateeriyada',
        'Jumladleyda (Wholesalers)',
        'Qalabka Dhismaha (Hardware)',
        'Shirkadaha Adeegyada',
      ]
    : [
        'Retail Shops',
        'Supermarkets',
        'Mini-Markets',
        'Pharmacies',
        'Clothing & Apparel',
        'Electronics Stores',
        'Restaurants & Cafes',
        'Wholesalers',
        'Hardware Stores',
        'Service SMEs',
      ];

  const plans = [
    {
      name: isSo ? 'Bilow (Starter)' : 'Starter',
      price: '$15',
      desc: isSo ? 'Dukaan hal xarun leh' : 'Single-branch essentials',
      items: isSo
        ? ['1 Xarun', 'Ilaa 2 Shaqaale', 'POS & Rasiid', 'Alaabta & Macaamiisha', 'Warbixinada Aasaasiga ah']
        : ['1 Branch', 'Up to 2 Staff', 'POS & Receipts', 'Products & Customers', 'Basic Sales Reports'],
    },
    {
      name: isSo ? 'Koboc (Growth)' : 'Growth',
      price: '$29',
      popular: true,
      desc: isSo ? 'Ganacsi koraya oo u baahan xakameyn buuxda' : 'Full inventory, suppliers & expenses',
      items: isSo
        ? ['1 Xarun', 'Ilaa 6 Shaqaale', 'Diiwaanka Kaydka', 'Alaab-qeybiyeyaasha & Iibsiga', 'Kharashaadka & Hubinta Lacagaha']
        : ['1 Branch', 'Up to 6 Staff', 'Full Stock Ledger', 'Suppliers & Purchases', 'Expenses & Reconciliation'],
    },
    {
      name: isSo ? 'Ganacsi Weyn (Business)' : 'Business',
      price: '$59',
      desc: isSo ? 'Shirkadaha laamaha badan leh' : 'Multi-branch operations & exports',
      items: isSo
        ? ['Ilaa 5 Laamood', 'Ilaa 20 Shaqaale', 'Wareejinta Alaabta Laamaha', '15 Warbixin & CSV/PDF', 'Awoodaha Shaqaalaha (RBAC)']
        : ['Up to 5 Branches', 'Up to 20 Staff', 'Branch Stock Transfers', 'All 15 Reports & CSV/PDF', 'Granular RBAC Permissions'],
    },
    {
      name: 'Enterprise',
      price: '$129',
      desc: isSo ? 'Shirkadaha waaweyn & hirgelin gaar ah' : 'Custom limits & priority support',
      items: isSo
        ? ['Laamo Aan Xadidnayn', 'Tababar Gaar ah', 'Taageero Mudnaan Leh', 'Falanqeyn Isku-dhafan']
        : ['Custom Branch/User Limits', 'Custom Onboarding', 'Priority J-Som Tech Support', 'Consolidated Analytics'],
    },
  ];

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-brand-navy py-16 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <Badge variant="accent">J-Som Tech • Ganacsi Pro SaaS</Badge>
              {/* Required Exact Somali Main Headline per Section 6 */}
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                Ganacsigaaga Maamul. Kobci Mustaqbalkaaga.
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                {t.brand.heroSubheadline}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/register"
                  className={cn(buttonVariants({ variant: 'accent', size: 'lg' }))}
                >
                  {t.common.startFreeTrial}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'lg' }),
                    'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  )}
                >
                  {t.common.login}
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-6 pt-3 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-brand-green" />
                  {isSo ? 'Xog u gaar ah ganacsi kasta (RLS)' : 'Isolated Multi-Tenant Data Security'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Receipt className="h-4 w-4 text-brand-green" />
                  {isSo ? 'Af-Soomaali & English' : 'Bilingual Somali & English'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone className="h-4 w-4 text-brand-green" />
                  {isSo ? 'Ku shaqeeya Mobile & Kombiyuutar (PWA)' : 'Installable Desktop & Mobile PWA'}
                </span>
              </div>
            </div>

            {/* Product Interface Preview (Clearly Labeled Illustration — Zero Fake Stats Claimed) */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-brand-secondary p-5 shadow-elevated">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-brand-green" />
                    <span className="text-xs font-semibold text-white">
                      {isSo ? 'Muuqaalka Xogta Ganacsiga (UI Preview)' : 'Workspace Interface Preview (Sample UI)'}
                    </span>
                  </div>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-slate-300">
                    Illustrative Layout
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-brand-navy/80 p-3.5">
                    <p className="text-[11px] text-slate-400">
                      {isSo ? 'Iibka Maanta (POS)' : "Today's POS Sales"}
                    </p>
                    <p className="mt-1 text-lg font-bold text-brand-green">Live Ledger</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">Cash • EVC Plus • Zaad • Sahal</p>
                  </div>
                  <div className="rounded-xl bg-brand-navy/80 p-3.5">
                    <p className="text-[11px] text-slate-400">
                      {isSo ? 'Kaydka & Digniinaha' : 'Inventory & Alerts'}
                    </p>
                    <p className="mt-1 text-lg font-bold text-white">Real-Time</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {isSo ? 'Laan kasta goonideeda' : 'Per-branch stock tracking'}
                    </p>
                  </div>
                </div>
                <div className="mt-3 rounded-xl bg-brand-navy/60 p-3.5 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>{isSo ? 'Hubinta Deymaha Macaamiisha' : 'Customer Credit & Receivables'}</span>
                    <span className="font-semibold text-brand-green">Automated</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-3/4 rounded-full bg-brand-blue" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-slate-200">
                  <span>{isSo ? '15 Warbixin Maaliyadeed (CSV & PDF)' : '15 Management Reports (CSV & PDF)'}</span>
                  <BarChart3 className="h-4 w-4 text-brand-green" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES OVERVIEW */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-brand-navy">
            {isSo
              ? 'Hal Nidaam oo Aad Ku Maamusho Ganacsigaaga Oo Dhan'
              : 'Everything Required to Run Your Business in One System'}
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            {isSo
              ? 'Ka gudub buugaagta kala firirsan iyo xisaabaadka khaldama. Ganacsi Pro waxay isku xirtaa iibka, kaydka, deymaha, kharashaadka, iyo laamaha.'
              : 'Replace disconnected notebooks and fragile spreadsheets with a unified, auditable SaaS operating system.'}
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {coreFeatures.map((feat) => (
            <Card key={feat.title} className="transition-shadow hover:shadow-md">
              <CardContent className="space-y-3 p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-brand-blue">
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-brand-navy">{feat.title}</h3>
                <p className="text-sm leading-relaxed text-slate-600">{feat.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* BUSINESS CATEGORIES */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold text-brand-navy">
              {isSo
                ? 'Loogu Talagalay Ganacsiyada Soomaaliya & Afrika'
                : 'Built for Somali & Growing African Businesses'}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {isSo
                ? 'Laga bilaabo Baydhabo iyo Muqdisho ilaa gobollada oo dhan — Ganacsi Pro waxay la jaanqaadaysaa noocyada kala duwan ee ganacsiga:'
                : 'Designed for retail, wholesale, and service workflows in Baidoa, Mogadishu, and across East Africa:'}
            </p>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((cat) => (
              <div
                key={cat}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-brand-bg px-4 py-3 text-xs font-semibold text-brand-navy"
              >
                <Store className="h-4 w-4 shrink-0 text-brand-blue" />
                <span>{cat}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-extrabold text-brand-navy sm:text-3xl">
          {isSo ? 'Sida Uu U Shaqeeyo — 3 Tallaabo oo Fudud' : 'How Ganacsi Pro Works'}
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: isSo ? 'Abuur Goobta Ganacsigaaga' : 'Create Isolated Workspace',
              desc: isSo
                ? 'Diiwaangeli magaca ganacsigaaga, dooro USD ama lacagtaada, samee laanta koowaad iyo hababka lacag-bixinta.'
                : 'Register your business, choose default currency and language, configure branches, and enable payment methods.',
            },
            {
              step: '02',
              title: isSo ? 'Geli Alaabta & Ku Casuun Shaqaalaha' : 'Add Stock & Invite Staff',
              desc: isSo
                ? 'Ku dar alaabtaada, qiimaha iibsiga iyo iibinta, una xadid khasnajiga iyo maamulaha awoodahooda.'
                : 'Load your catalog, set reorder levels, and assign role-based permissions to cashiers and branch managers.',
            },
            {
              step: '03',
              title: isSo ? 'Iibi, La Soco Deymaha & Faa\'iidada' : 'Sell, Reconcile & Grow',
              desc: isSo
                ? 'Fuli iibka POS, daabac rasiidka, hubi lacagaha moobilka, oo eeg warbixinada maaliyadda goor kasta.'
                : 'Run daily POS sales, track customer credit balances, reconcile mobile money, and export financial reports.',
            },
          ].map((s) => (
            <Card key={s.step}>
              <CardContent className="p-6">
                <span className="inline-block rounded-lg bg-brand-navy px-2.5 py-1 text-xs font-extrabold text-brand-green">
                  {s.step}
                </span>
                <h3 className="mt-4 text-lg font-bold text-brand-navy">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* PRICING OVERVIEW */}
      <section className="bg-white py-16 border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold text-brand-navy">
              {isSo ? 'Xirmooyin Cad oo La Awoodi Karo' : 'Transparent, Configurable SaaS Plans'}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {isSo
                ? 'Ku bilow 14 maalmood oo tijaabo bilaash ah. Xogtaada marna lama tirtiro.'
                : 'Start with a 14-day free trial. Upgrade anytime as your branches and staff grow.'}
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => (
              <Card
                key={plan.name}
                className={cn(
                  'flex flex-col justify-between',
                  plan.popular && 'border-2 border-brand-blue ring-4 ring-brand-blue/10'
                )}
              >
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-brand-navy">{plan.name}</h3>
                    {plan.popular && (
                      <Badge variant="info">{isSo ? 'Ugu Caansan' : 'Recommended'}</Badge>
                    )}
                  </div>
                  <div>
                    <span className="text-3xl font-extrabold text-brand-navy">{plan.price}</span>
                    <span className="text-xs text-slate-500"> / {isSo ? 'bishii' : 'month'}</span>
                  </div>
                  <p className="text-xs text-slate-500">{plan.desc}</p>
                  <ul className="space-y-2 pt-2 text-xs text-slate-700">
                    {plan.items.map((it) => (
                      <li key={it} className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-blue" />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <div className="p-6 pt-0">
                  <Link
                    href="/register"
                    className={cn(
                      buttonVariants({
                        variant: plan.popular ? 'primary' : 'outline',
                      }),
                      'w-full'
                    )}
                  >
                    {t.common.startFreeTrial}
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS PLACEHOLDER SECTION (Per Section 6: Clearly Labeled Placeholders — Never Fabricated) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Badge variant="default">
            {isSo ? 'Qaybta Marag-furka Macaamiisha (Placeholder)' : 'Verified Pilot Testimonials Slot'}
          </Badge>
          <h3 className="mt-3 text-xl font-bold text-brand-navy">
            {isSo
              ? 'Aragtida Ganacsatada Tijaabada (Pilot Partners — Baydhabo & Muqdisho)'
              : 'Customer Stories from Verified Pilot Businesses'}
          </h3>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
            {isSo
              ? 'Si waafaqsan hufnaanta J-Som Tech, halkan waxaa lagu soo bandhigi doonaa oo keliya marag-furka rasmiga ah ee ganacsiyada dhabta ah marka wejiga tijaabada (Pilot Phase) la dhammaystiro.'
              : 'In accordance with J-Som Tech integrity standards, no synthetic testimonials or fabricated statistics are displayed. Verified quotes from consenting Somali pilot businesses will appear here upon pilot completion.'}
          </p>
        </div>
      </section>

      {/* FAQ PREVIEW & FINAL CTA */}
      <section className="bg-brand-navy py-16 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-extrabold">{t.brand.slogan}</h2>
          <p className="mt-3 text-sm text-slate-300 sm:text-base">
            {isSo
              ? 'Maanta bilow Ganacsi Pro oo si casri ah, fudud oo ammaan ah u maamul ganacsigaaga.'
              : 'Start your 14-day free trial today and bring clarity to every sale, stock movement, and branch.'}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/register"
              className={cn(buttonVariants({ variant: 'accent', size: 'lg' }))}
            >
              {t.common.startFreeTrial}
            </Link>
            <Link
              href="/contact"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'lg' }),
                'border-white/25 bg-white/10 text-white hover:bg-white/20'
              )}
            >
              {t.marketingNav.contact}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
