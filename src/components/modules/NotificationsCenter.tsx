'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Sliders } from 'lucide-react';
import {
  markNotificationReadAction,
  saveNotificationPreferencesAction,
} from '@/actions/workspace';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils/format';
import type { SupportedLocale } from '@/i18n';

export interface NotificationItem {
  id: string;
  category: string;
  severity: 'info' | 'success' | 'warning' | 'critical';
  title_en: string;
  title_so: string;
  message_en: string;
  message_so: string;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

export function NotificationsCenter({
  locale,
  notifications,
  announcements,
  initialPrefs,
}: {
  locale: SupportedLocale;
  notifications: NotificationItem[];
  announcements: {
    id: string;
    title_en: string;
    title_so: string;
    body_en: string;
    body_so: string;
    created_at: string;
  }[];
  initialPrefs: {
    low_stock: boolean;
    new_sale: boolean;
    large_discount: boolean;
    refund: boolean;
    customer_debt: boolean;
    supplier_payment_due: boolean;
    subscription_expiry: boolean;
    employee_invitation: boolean;
    system_announcement: boolean;
  };
}) {
  const isSo = locale === 'so';
  const [prefs, setPrefs] = useState(initialPrefs);
  const [showPrefs, setShowPrefs] = useState(false);
  const [isPending, startTransition] = useTransition();

  const prefLabels: { key: keyof typeof initialPrefs; label: string }[] = [
    { key: 'low_stock', label: isSo ? 'Digniinta Alaab Yaraanta' : 'Low Stock Alerts' },
    { key: 'new_sale', label: isSo ? 'Iib Cusub' : 'New Sales' },
    { key: 'large_discount', label: isSo ? 'Qiimo Dhimis Weyn' : 'Large Discounts' },
    { key: 'refund', label: isSo ? 'Alaab & Lacag Celin' : 'Refunds & Returns' },
    { key: 'customer_debt', label: isSo ? 'Deymaha Macaamiisha' : 'Customer Debt Alerts' },
    { key: 'supplier_payment_due', label: isSo ? 'Bixinta Alaab-qeybiyaha' : 'Supplier Payment Due' },
    { key: 'subscription_expiry', label: isSo ? 'Dhammaadka Rukunka' : 'Subscription Expiry' },
    { key: 'employee_invitation', label: isSo ? 'Casuumaadda Shaqaalaha' : 'Employee Invitations' },
    { key: 'system_announcement', label: isSo ? 'Bayaannada J-Som Tech' : 'J-Som Tech Announcements' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowPrefs((prev) => !prev)}
        >
          <Sliders className="h-4 w-4" />
          {isSo ? 'Doorashooyinka Ogeysiiska' : 'Notification Preferences'}
        </Button>

        <Button
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              await markNotificationReadAction();
            })
          }
        >
          <CheckCheck className="h-4 w-4" />
          {isSo ? 'Ka Dhig Dhammaan La Akhriyay' : 'Mark All Read'}
        </Button>
      </div>

      {showPrefs && (
        <Card>
          <CardHeader>
            <CardTitle>
              {isSo ? 'Dooro Ogeysiisyada Aad Rabto' : 'Configure Your Alert Preferences'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {prefLabels.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-3 text-xs font-medium text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={(e) =>
                      setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
            <Button
              size="sm"
              disabled={isPending}
              onClick={() =>
                startTransition(async () => {
                  await saveNotificationPreferencesAction(prefs);
                  setShowPrefs(false);
                })
              }
            >
              {isSo ? 'Kaydi Doorashada' : 'Save Preferences'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Platform System Announcements */}
      {announcements.length > 0 && (
        <Card className="border-brand-blue/30 bg-blue-50/40">
          <CardHeader>
            <CardTitle>
              {isSo ? 'Bayaannada Guud ee J-Som Tech' : 'Platform Announcements'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-blue-100 bg-white p-4 text-xs">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-brand-navy">
                    {isSo ? a.title_so : a.title_en}
                  </p>
                  <span className="text-slate-400">{formatDate(a.created_at, locale)}</span>
                </div>
                <p className="mt-1 text-slate-600">{isSo ? a.body_so : a.body_en}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Workspace Notifications List */}
      <Card>
        <CardContent className="divide-y divide-slate-100 p-0">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-xs text-slate-400">
              <Bell className="mb-2 h-6 w-6 text-slate-300" />
              {isSo ? 'Ogeysiis cusub ma jiro.' : 'No notifications right now.'}
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start justify-between gap-4 p-4 text-xs ${
                  !n.is_read ? 'bg-blue-50/40' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        n.severity === 'critical'
                          ? 'danger'
                          : n.severity === 'warning'
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {n.category}
                    </Badge>
                    <span className="font-bold text-brand-navy">
                      {isSo ? n.title_so : n.title_en}
                    </span>
                  </div>
                  <p className="text-slate-600">{isSo ? n.message_so : n.message_en}</p>
                  <p className="text-[11px] text-slate-400">
                    {formatDate(n.created_at, locale, true)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {n.action_url && (
                    <Link
                      href={n.action_url}
                      className="font-semibold text-brand-blue hover:underline"
                    >
                      {isSo ? 'Fur' : 'Open'}
                    </Link>
                  )}
                  {!n.is_read && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await markNotificationReadAction(n.id);
                        })
                      }
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                    >
                      ✓
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
