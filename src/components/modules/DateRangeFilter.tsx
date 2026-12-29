'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Calendar } from 'lucide-react';
import type { Dictionary } from '@/i18n';
import type { DateRangePreset } from '@/lib/utils/dates';

const PRESETS: DateRangePreset[] = [
  'today',
  'yesterday',
  'last_7_days',
  'last_30_days',
  'this_month',
  'last_month',
  'custom',
];

export function DateRangeFilter({
  t,
  currentPreset,
  fromDate,
  toDate,
}: {
  t: Dictionary;
  currentPreset: DateRangePreset;
  fromDate: string;
  toDate: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [customFrom, setCustomFrom] = useState(fromDate);
  const [customTo, setCustomTo] = useState(toDate);

  const applyRange = (preset: DateRangePreset, from?: string, to?: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('range', preset);
    if (preset === 'custom') {
      if (from) params.set('from', from);
      if (to) params.set('to', to);
    } else {
      params.delete('from');
      params.delete('to');
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
        <Calendar className="h-4 w-4 text-brand-blue" />
        <select
          aria-label="Date range preset"
          value={currentPreset}
          onChange={(e) => applyRange(e.target.value as DateRangePreset, customFrom, customTo)}
          className="bg-transparent text-xs font-semibold text-brand-navy focus:outline-none"
        >
          {PRESETS.map((p) => (
            <option key={p} value={p}>
              {t.dateRanges[p]}
            </option>
          ))}
        </select>
      </div>

      {currentPreset === 'custom' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs"
          />
          <span className="text-xs text-slate-400">→</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs"
          />
          <button
            type="button"
            onClick={() => applyRange('custom', customFrom, customTo)}
            className="h-8 rounded-lg bg-brand-blue px-3 text-xs font-semibold text-white hover:bg-blue-700"
          >
            {t.common.filter}
          </button>
        </div>
      )}
    </div>
  );
}
