'use client';

import { useTransition } from 'react';
import { Building2 } from 'lucide-react';
import { setActiveBranchAction } from '@/actions/preferences';
import type { BranchSummary } from '@/lib/auth/context';

export function BranchSelector({
  branches,
  selectedValue,
  canAccessAllBranches,
  allBranchesLabel,
}: {
  branches: BranchSummary[];
  selectedValue: string;
  canAccessAllBranches: boolean;
  allBranchesLabel: string;
}) {
  const [isPending, startTransition] = useTransition();

  if (branches.length === 0) return null;

  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
      <Building2 className="h-3.5 w-3.5 text-brand-blue" />
      <select
        aria-label="Select active branch"
        disabled={isPending}
        value={selectedValue}
        onChange={(e) => {
          const val = e.target.value;
          startTransition(async () => {
            await setActiveBranchAction(val);
          });
        }}
        className="bg-transparent text-xs font-semibold text-brand-navy focus:outline-none"
      >
        {canAccessAllBranches && branches.length > 1 && (
          <option value="all">{allBranchesLabel}</option>
        )}
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name} ({b.code})
          </option>
        ))}
      </select>
    </div>
  );
}
