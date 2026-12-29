import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  subtext?: string;
  icon: LucideIcon;
  tone?: 'default' | 'blue' | 'green' | 'warning' | 'danger';
}) {
  const iconTone = {
    default: 'bg-slate-100 text-brand-navy',
    blue: 'bg-blue-50 text-brand-blue',
    green: 'bg-lime-100 text-brand-navy',
    warning: 'bg-amber-50 text-amber-700',
    danger: 'bg-red-50 text-red-600',
  }[tone];

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-card transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wide text-slate-500">
            {label}
          </p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-brand-navy tabular-nums">
            {value}
          </p>
          {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', iconTone)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-sm text-brand-blue">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="mt-4 text-base font-semibold text-brand-navy">{title}</h4>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
