'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { formatCurrency, formatRelativeTime } from '@/lib/utils';
import { CheckSquare, ChevronRight } from 'lucide-react';

interface PendingApprovalsWidgetProps {
  companyId?: string;
}

async function fetchPendingApprovals(companyId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from('payments')
    .select('id, payment_number, amount, description, created_at, industry')
    .eq('company_id', companyId)
    .eq('status', 'pending_approval')
    .order('created_at', { ascending: false })
    .limit(5);
  return data || [];
}

export function PendingApprovalsWidget({ companyId }: PendingApprovalsWidgetProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['pending-approvals-widget', companyId],
    queryFn: () => fetchPendingApprovals(companyId!),
    enabled: !!companyId,
  });

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
      <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-yellow-500" />
          <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
            Pending Approvals
          </h3>
          {data && data.length > 0 && (
            <span className="flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-yellow-100 text-yellow-700 text-xs font-bold">
              {data.length}
            </span>
          )}
        </div>
        <Link href="/approvals" className="text-xs text-brand-navy-600 hover:underline">
          View all
        </Link>
      </div>

      {isLoading ? (
        <div className="p-3 space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="animate-pulse flex gap-2">
              <div className="h-10 bg-gray-100 dark:bg-gray-800 rounded flex-1" />
            </div>
          ))}
        </div>
      ) : data && data.length > 0 ? (
        <div className="divide-y divide-gray-50 dark:divide-gray-800">
          {data.map((payment) => (
            <Link
              key={payment.id}
              href={`/payments/${payment.id}`}
              className="flex items-center justify-between p-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                  {payment.description || payment.payment_number}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {formatRelativeTime(payment.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-1 ml-2 shrink-0">
                <span className="font-mono font-semibold text-sm text-red-600 dark:text-red-400">
                  {formatCurrency(payment.amount)}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="p-6 text-center">
          <p className="text-sm text-gray-400">No pending approvals</p>
        </div>
      )}
    </div>
  );
}
