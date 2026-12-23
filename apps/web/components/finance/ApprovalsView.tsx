'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import {
  CheckSquare, XCircle, Clock, CheckCircle2,
  ChevronRight, MessageSquare, AlertTriangle,
} from 'lucide-react';
import { formatCurrency, formatRelativeTime, getPaymentStatusConfig, industryConfig } from '@/lib/utils';
import { cn } from '@/lib/utils';
import type { Partner } from '@hr-industries/types';
import { toast } from 'sonner';

interface ApprovalsViewProps {
  partner: (Partner & { id: string }) | null;
}

type TabId = 'pending' | 'approved' | 'rejected' | 'all';

async function fetchPayments(companyId: string, status?: string) {
  const supabase = createClient();
  let query = supabase
    .from('payments')
    .select(`
      id, payment_number, amount, description, status, created_at, industry,
      payment_type, payment_method, payee_type, payee_id, bank_account_id,
      initiated_by,
      approval_requests(id, status, required_approvals, current_approvals,
        approval_votes(id, vote, comment, voted_at,
          partners(id, name, role)
        )
      ),
      bank_accounts(name)
    `)
    .eq('company_id', companyId)
    .order('created_at', { ascending: false });

  if (status && status !== 'all') {
    if (status === 'pending') {
      query = query.eq('status', 'pending_approval');
    } else {
      query = query.eq('status', status);
    }
  }

  const { data } = await query.limit(50);
  return data || [];
}

export function ApprovalsView({ partner }: ApprovalsViewProps) {
  const [activeTab, setActiveTab] = useState<TabId>('pending');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const queryClient = useQueryClient();

  const { data: payments, isLoading } = useQuery({
    queryKey: ['approvals', partner?.company_id, activeTab],
    queryFn: () => fetchPayments(partner!.company_id, activeTab),
    enabled: !!partner?.company_id,
  });

  const approveMutation = useMutation({
    mutationFn: async ({ paymentId, vote, comment }: { paymentId: string; vote: string; comment?: string }) => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/approve-payment`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session?.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ payment_id: paymentId, vote, comment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['approvals'] });
      queryClient.invalidateQueries({ queryKey: ['pending-approvals-widget'] });
      if (data.status === 'fully_approved') {
        toast.success('Payment fully approved! Ready for execution.');
      } else if (data.status === 'rejected') {
        toast.info('Payment rejected.');
      } else {
        toast.success(`Approval recorded. ${data.approvals_so_far}/${data.required} approvals received.`);
      }
      setRejectingId(null);
      setRejectReason('');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const tabs: { id: TabId; label: string; icon: typeof CheckSquare }[] = [
    { id: 'pending', label: 'Pending', icon: Clock },
    { id: 'approved', label: 'Approved', icon: CheckCircle2 },
    { id: 'rejected', label: 'Rejected', icon: XCircle },
    { id: 'all', label: 'All', icon: CheckSquare },
  ];

  const canApprove = partner?.role === 'owner' ||
    (partner?.permissions as string[] || []).includes('approve_payments');

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Approvals</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Joint payment approval workflow
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-lg w-fit">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                activeTab === tab.id
                  ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Payments list */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="animate-pulse bg-white dark:bg-gray-900 rounded-xl border border-gray-100 h-24" />
          ))}
        </div>
      ) : payments && payments.length > 0 ? (
        <div className="space-y-3">
          {payments.map((payment: any) => {
            const statusConfig = getPaymentStatusConfig(payment.status);
            const insCfg = industryConfig[payment.industry as keyof typeof industryConfig];
            const approvalReq = payment.approval_requests?.[0];
            const votes = approvalReq?.approval_votes || [];
            const myVote = votes.find((v: any) => v.partners?.id === partner?.id);
            const hasAlreadyVoted = !!myVote;
            const isInitiator = payment.initiated_by === partner?.user_id;

            return (
              <div
                key={payment.id}
                className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Header row */}
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <Link
                        href={`/payments/${payment.id}`}
                        className="font-semibold text-gray-900 dark:text-white hover:text-brand-navy-700 dark:hover:text-brand-navy-300"
                      >
                        {payment.payment_number}
                      </Link>
                      <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusConfig.className)}>
                        {statusConfig.label}
                      </span>
                      <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', insCfg?.badgeClass)}>
                        {insCfg?.label}
                      </span>
                    </div>

                    <p className="text-sm text-gray-600 dark:text-gray-300 mb-2 truncate">
                      {payment.description || 'No description'}
                    </p>

                    {/* Amount & date */}
                    <div className="flex items-center gap-4 text-xs text-gray-400">
                      <span className="font-mono font-semibold text-sm text-red-600 dark:text-red-400">
                        {formatCurrency(payment.amount)}
                      </span>
                      <span>{formatRelativeTime(payment.created_at)}</span>
                      <span>{payment.bank_accounts?.name}</span>
                    </div>

                    {/* Approval progress */}
                    {approvalReq && (
                      <div className="mt-3 flex items-center gap-3">
                        <div className="flex gap-1.5">
                          {votes.map((vote: any) => (
                            <div
                              key={vote.id}
                              title={`${vote.partners?.name}: ${vote.vote}`}
                              className={cn(
                                'flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium',
                                vote.vote === 'approved'
                                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                                  : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                              )}
                            >
                              {vote.vote === 'approved' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                              {vote.partners?.name?.split(' ')[0]}
                            </div>
                          ))}
                        </div>
                        <span className="text-xs text-gray-400">
                          {approvalReq.current_approvals}/{approvalReq.required_approvals} approvals
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action buttons */}
                  {payment.status === 'pending_approval' && canApprove && !isInitiator && (
                    <div className="flex flex-col gap-2 shrink-0">
                      {!hasAlreadyVoted ? (
                        <>
                          <button
                            onClick={() => approveMutation.mutate({ paymentId: payment.id, vote: 'approved' })}
                            disabled={approveMutation.isPending}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg text-xs font-medium transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          {rejectingId === payment.id ? (
                            <div className="space-y-1.5">
                              <input
                                value={rejectReason}
                                onChange={e => setRejectReason(e.target.value)}
                                placeholder="Rejection reason..."
                                className="w-full text-xs border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-white dark:bg-gray-800"
                              />
                              <div className="flex gap-1">
                                <button
                                  onClick={() => approveMutation.mutate({
                                    paymentId: payment.id, vote: 'rejected', comment: rejectReason
                                  })}
                                  className="flex-1 px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-medium"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => { setRejectingId(null); setRejectReason(''); }}
                                  className="px-2 py-1 border border-gray-200 dark:border-gray-700 rounded text-xs"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => setRejectingId(payment.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg text-xs font-medium transition-colors"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          )}
                        </>
                      ) : (
                        <div className={cn(
                          'flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium',
                          myVote?.vote === 'approved'
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                        )}>
                          {myVote?.vote === 'approved' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                          You {myVote?.vote}
                        </div>
                      )}
                    </div>
                  )}

                  {isInitiator && payment.status === 'pending_approval' && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 rounded-lg text-xs font-medium shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Awaiting approval
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-12 text-center">
          <CheckSquare className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {activeTab === 'pending' ? 'No pending approvals' : `No ${activeTab} payments`}
          </p>
          <Link href="/payments/new" className="text-xs text-brand-navy-600 hover:underline mt-2 inline-block">
            Initiate a payment
          </Link>
        </div>
      )}
    </div>
  );
}
