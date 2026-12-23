'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
} from 'recharts';
import { formatCompactCurrency } from '@/lib/utils';

interface RevenueExpenseChartProps {
  companyId?: string;
}

async function fetchMonthlyData(companyId: string) {
  const supabase = createClient();
  const { data } = await supabase.rpc('get_monthly_revenue_expenses', {
    p_company_id: companyId,
    p_months: 6,
  });
  return data || [];
}

export function RevenueExpenseChart({ companyId }: RevenueExpenseChartProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['monthly-chart', companyId],
    queryFn: () => fetchMonthlyData(companyId!),
    enabled: !!companyId,
  });

  const chartData = data || [
    { month: 'Jul', revenue: 0, expenses: 0 },
    { month: 'Aug', revenue: 0, expenses: 0 },
    { month: 'Sep', revenue: 0, expenses: 0 },
    { month: 'Oct', revenue: 0, expenses: 0 },
    { month: 'Nov', revenue: 0, expenses: 0 },
    { month: 'Dec', revenue: 0, expenses: 0 },
  ];

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
            Revenue vs Expenses
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">Last 6 months</p>
        </div>
        <select className="text-xs border border-gray-200 dark:border-gray-700 rounded-md px-2 py-1 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300">
          <option>All Industries</option>
          <option>Dairy</option>
          <option>Poultry</option>
          <option>Paper</option>
        </select>
      </div>

      {isLoading ? (
        <div className="h-56 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-navy-900" />
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: '#9ca3af' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#9ca3af' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatCompactCurrency(v).replace('₹', '')}
            />
            <Tooltip
              formatter={(value: number) => [formatCompactCurrency(value), '']}
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #e5e7eb',
                fontSize: '12px',
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
            />
            <Bar dataKey="revenue" name="Revenue" fill="#1e2563" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expenses" name="Expenses" fill="#14532d" radius={[4, 4, 0, 0]} opacity={0.7} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
