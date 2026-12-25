'use client';

import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';

interface ApproveBillButtonProps {
  billId: string;
}

export function ApproveBillButton({ billId }: ApproveBillButtonProps) {
  const [loading, setLoading] = useState(false);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApprove = async () => {
    setLoading(true);
    setError(null);
    try {
      await api.patch<any>(`/api/v1/finance/bills/${billId}/approve`, {});
      setApproved(true);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to approve');
    } finally {
      setLoading(false);
    }
  };

  if (approved) {
    return (
      <span className="flex items-center gap-1.5 px-4 py-2 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-lg text-sm font-medium">
        <Check className="w-4 h-4" />
        Approved
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={handleApprove}
        disabled={loading}
        className="flex items-center gap-1.5 px-4 py-2 bg-[#142B45] hover:bg-[#1a3659] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Check className="w-4 h-4" />
        )}
        {loading ? 'Approving…' : 'Approve Bill'}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
