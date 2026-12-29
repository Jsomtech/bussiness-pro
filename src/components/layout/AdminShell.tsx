'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutGrid,
  Building,
  Users,
  Crown,
  Tags,
  CreditCard,
  BarChart3,
  LifeBuoy,
  Bell,
  Megaphone,
  FileSearch,
  Activity,
  Settings,
  ArrowLeft,
} from 'lucide-react';
import { BrandWordmark } from './BrandWordmark';
import { LanguageSwitcher } from './LanguageSwitcher';
import type { Dictionary, SupportedLocale } from '@/i18n';
import { cn } from '@/lib/utils/cn';

export function AdminShell({
  children,
  locale,
  t,
  adminName,
  platformRole,
}: {
  children: React.ReactNode;
  locale: SupportedLocale;
  t: Dictionary;
  adminName: string;
  platformRole: string;
}) {
  const pathname = usePathname();

  // Exact 13 J-Som Tech Super Admin Navigation Items per Section 20
  const navItems = [
    { href: '/admin', label: t.adminNav.overview, icon: LayoutGrid, exact: true },
    { href: '/admin/businesses', label: t.adminNav.businesses, icon: Building },
    { href: '/admin/users', label: t.adminNav.users, icon: Users },
    { href: '/admin/subscriptions', label: t.adminNav.subscriptions, icon: Crown },
    { href: '/admin/plans', label: t.adminNav.plans, icon: Tags },
    { href: '/admin/payments', label: t.adminNav.payments, icon: CreditCard },
    { href: '/admin/analytics', label: t.adminNav.analytics, icon: BarChart3 },
    { href: '/admin/support', label: t.adminNav.support, icon: LifeBuoy },
    { href: '/admin/notifications', label: t.adminNav.notifications, icon: Bell },
    { href: '/admin/announcements', label: t.adminNav.announcements, icon: Megaphone },
    { href: '/admin/audit-logs', label: t.adminNav.auditLogs, icon: FileSearch },
    { href: '/admin/system-health', label: t.adminNav.systemHealth, icon: Activity },
    { href: '/admin/settings', label: t.adminNav.settings, icon: Settings },
  ];

  return (
    <div className="flex min-h-screen bg-brand-bg">
      <aside className="hidden w-64 shrink-0 flex-col bg-brand-navy text-slate-200 lg:fixed lg:inset-y-0 lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <BrandWordmark href="/admin" theme="dark" />
        </div>

        <div className="border-b border-white/10 bg-brand-secondary px-5 py-3">
          <p className="text-xs font-extrabold uppercase tracking-wider text-brand-green">
            J-SOM TECH SUPER ADMIN
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-300">
            {adminName} ({platformRole})
          </p>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {navItems.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                  active
                    ? 'bg-brand-green text-brand-navy font-bold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <Link
            href="/app/dashboard"
            className="flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Business App</span>
          </Link>
        </div>
      </aside>

      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div className="flex items-center gap-3 overflow-x-auto">
            <span className="rounded-full bg-brand-navy px-3 py-1 text-xs font-bold text-brand-green">
              J-Som Tech Platform Console
            </span>
            <span className="hidden text-xs text-slate-500 sm:inline">
              Support access to tenant records is strictly limited, justified, and logged.
            </span>
          </div>
          <LanguageSwitcher currentLocale={locale} />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
