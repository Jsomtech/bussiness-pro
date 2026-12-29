'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
  PieChart,
  Pie,
} from 'recharts';

export interface DailySeriesPoint {
  date: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export interface PaymentBreakdownPoint {
  method: string;
  amount: number;
}

const CHART_COLORS = ['#1769FF', '#002244', '#16A34A', '#D97706', '#7C3AED', '#0891B2'];

export function SalesOverviewChart({
  data,
  emptyLabel,
}: {
  data: DailySeriesPoint[];
  emptyLabel: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
          <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
          <Tooltip />
          <Area
            type="monotone"
            dataKey="revenue"
            name="Revenue"
            stroke="#1769FF"
            fill="#1769FF"
            fillOpacity={0.14}
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RevenueVsExpensesChart({
  data,
  emptyLabel,
}: {
  data: DailySeriesPoint[];
  emptyLabel: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
          <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="revenue" name="Revenue" fill="#1769FF" radius={[4, 4, 0, 0]} />
          <Bar dataKey="expenses" name="Expenses" fill="#002244" radius={[4, 4, 0, 0]} />
          <Bar dataKey="profit" name="Net Profit Est." fill="#16A34A" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PaymentMethodChart({
  data,
  emptyLabel,
}: {
  data: PaymentBreakdownPoint[];
  emptyLabel: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="amount"
            nameKey="method"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={80}
            paddingAngle={3}
          >
            {data.map((_, idx) => (
              <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
