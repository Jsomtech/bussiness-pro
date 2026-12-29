export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'custom';

export interface ResolvedDateRange {
  preset: DateRangePreset;
  from: string; // ISO string
  to: string;   // ISO string
  fromDate: string; // YYYY-MM-DD
  toDate: string;   // YYYY-MM-DD
}

export function resolveDateRange(
  presetInput?: string | null,
  customFrom?: string | null,
  customTo?: string | null,
  now: Date = new Date()
): ResolvedDateRange {
  const preset = (presetInput as DateRangePreset) || 'last_30_days';
  const start = new Date(now);
  const end = new Date(now);

  end.setHours(23, 59, 59, 999);
  start.setHours(0, 0, 0, 0);

  switch (preset) {
    case 'today':
      break;
    case 'yesterday':
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
      break;
    case 'last_7_days':
      start.setDate(start.getDate() - 6);
      break;
    case 'this_month':
      start.setDate(1);
      break;
    case 'last_month': {
      start.setMonth(start.getMonth() - 1, 1);
      const lastDayPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      end.setTime(lastDayPrevMonth.getTime());
      break;
    }
    case 'custom': {
      if (customFrom) {
        const parsedFrom = new Date(`${customFrom}T00:00:00`);
        if (!Number.isNaN(parsedFrom.getTime())) start.setTime(parsedFrom.getTime());
      } else {
        start.setDate(start.getDate() - 29);
      }
      if (customTo) {
        const parsedTo = new Date(`${customTo}T23:59:59.999`);
        if (!Number.isNaN(parsedTo.getTime())) end.setTime(parsedTo.getTime());
      }
      break;
    }
    case 'last_30_days':
    default:
      start.setDate(start.getDate() - 29);
      break;
  }

  if (start.getTime() > end.getTime()) {
    const tmp = start.getTime();
    start.setTime(end.getTime());
    start.setHours(0, 0, 0, 0);
    end.setTime(tmp);
    end.setHours(23, 59, 59, 999);
  }

  const formatLocalYmd = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  return {
    preset,
    from: start.toISOString(),
    to: end.toISOString(),
    fromDate: formatLocalYmd(start),
    toDate: formatLocalYmd(end),
  };
}
