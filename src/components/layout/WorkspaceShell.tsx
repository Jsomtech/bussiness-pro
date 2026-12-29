'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingCart,
  Receipt,
  Package,
  Boxes,
  Calculator,
  Users,
  Truck,
  ClipboardList,
  Wallet,
  UserCheck,
  CreditCard,
  BarChart3,
  Building2,
  Bell,
  Settings,
  HelpCircle,
  ShieldAlert,
  Menu,
  X,
  Crown,
} from 'lucide-react';
import { BrandWordmark } from './BrandWordmark';
import { LanguageSwitcher } from './LanguageSwitcher';
import { BranchSelector } from './BranchSelector';
import { logoutAction } from '@/actions/auth';
import type { BranchSummary } from '@/lib/auth/context';
import type { Dictionary, SupportedLocale } from '@/i18n';
import { cn } from '@/lib/utils/cn';

export function WorkspaceShell({
  children,
  locale,
  t,
  tenantName,
  roleCode,
  fullName,
  currency,
  planLabel,
  subscriptionStatus,
  isPlatformAdmin,
  unreadNotifications,
  branches,
  selectedBranchValue,
  canAccessAllBranches,
}: {
  children: React.ReactNode;
  locale: SupportedLocale;
  t: Dictionary;
  tenantName: string;
  roleCode: string;
  fullName: string;
  currency: string;
  planLabel: string;
  subscriptionStatus: string;
  isPlatformAdmin: boolean;
  unreadNotifications: number;
  branches: BranchSummary[];
  selectedBranchValue: string;
  canAccessAllBranches: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Exact Sidebar items per Section 8 + dedicated POS & Inventory shortcuts
  const navItems = [
    { href: '/app/dashboard', label: t.workspaceNav.dashboard, icon: LayoutDashboard },
    { href: '/app/pos', label: t.workspaceNav.pos, icon: ShoppingCart },
    { href: '/app/sales', label: t.workspaceNav.sales, icon: Receipt },
    { href: '/app/products', label: t.workspaceNav.products, icon: Package },
    { href: '/app/costing', label: t.workspaceNav.costing, icon: Calculator },
    { href: '/app/inventory', label: locale === 'so' ? 'Diiwaanka Kaydka' : 'Inventory Ledger', icon: Boxes },
    { href: '/app/customers', label: t.workspaceNav.customers, icon: Users },
    { href: '/app/suppliers', label: t.workspaceNav.suppliers, icon: Truck },
    { href: '/app/purchases', label: t.workspaceNav.purchases, icon: ClipboardList },
    { href: '/app/expenses', label: t.workspaceNav.expenses, icon: Wallet },
    { href: '/app/employees', label: t.workspaceNav.employees, icon: UserCheck },
    { href: '/app/payments', label: t.workspaceNav.payments, icon: CreditCard },
    { href: '/app/reports', label: t.workspaceNav.reports, icon: BarChart3 },
    { href: '/app/branches', label: t.workspaceNav.branches, icon: Building2 },
    { href: '/app/subscription', label: t.workspaceNav.subscription, icon: Crown },
    { href: '/app/settings', label: t.workspaceNav.settings, icon: Settings },
    { href: '/app/help', label: t.workspaceNav.help, icon: HelpCircle },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col bg-brand-navy text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <BrandWordmark href="/app/dashboard" theme="dark" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-300 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Tenant Workspace Identity */}
      <div className="border-b border-white/10 bg-brand-secondary/60 px-5 py-3.5">
        <p className="truncate text-sm font-bold text-white">{tenantName}</p>
        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300">
          <span className="uppercase">{roleCode.replace('_', ' ')}</span>
          <span className="rounded bg-brand-green/20 px-1.5 py-0.5 font-semibold text-brand-green">
            {planLabel} • {currency}
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {navItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                active
                  ? 'bg-brand-blue text-white font-semibold shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        {isPlatformAdmin && (
          <div className="mt-3 border-t border-white/10 pt-3">
            <Link
              href="/admin"
              className="flex items-center gap-3 rounded-lg bg-brand-green/15 px-3 py-2 text-xs font-bold text-brand-green hover:bg-brand-green/25"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>J-Som Tech Super Admin</span>
            </Link>
          </div>
        )}
      </nav>

      {/* Bottom User & Sign Out */}
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{fullName}</p>
            <p className="text-[11px] capitalize text-slate-400">{subscriptionStatus}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              {t.common.logout}
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-brand-bg">
      {/* Desktop Persistent Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:flex-col">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-brand-navy/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex w-72 max-w-xs flex-1 flex-col">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BranchSelector
              branches={branches}
              selectedValue={selectedBranchValue}
              canAccessAllBranches={canAccessAllBranches}
              allBranchesLabel={t.common.allBranches}
            />
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/app/pos"
              className="hidden items-center gap-1.5 rounded-lg bg-brand-navy px-3 py-1.5 text-xs font-bold text-brand-green hover:bg-brand-secondary sm:inline-flex"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>POS</span>
            </Link>

            <Link
              href="/app/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              aria-label={t.workspaceNav.notifications}
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </Link>

            <LanguageSwitcher currentLocale={locale} variant="light" />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
