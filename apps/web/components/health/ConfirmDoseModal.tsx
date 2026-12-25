'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, CheckCircle2, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'API error');
  return data as T;
}

function formatDateTime(str: string) {
  if (!str) return '—';
  return new Date(str).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

interface ConfirmDoseModalProps {
  doseId: string;
  medicineName: string;
  scheduledTime: string;
  doseAmount: number;
  doseUnit: string;
  entityName: string;
  onClose: () => void;
}

export function ConfirmDoseModal({
  doseId,
  medicineName,
  scheduledTime,
  doseAmount,
  doseUnit,
  entityName,
  onClose,
}: ConfirmDoseModalProps) {
  const qc = useQueryClient();
  const [actualTime, setActualTime] = useState(() => new Date().toISOString().slice(0, 16));
  const [quantityGiven, setQuantityGiven] = useState(String(doseAmount));
  const [notes, setNotes] = useState('');
  const [showSkip, setShowSkip] = useState(false);
  const [skipReason, setSkipReason] = useState('');
  const [saved, setSaved] = useState(false);

  const giveMutation = useMutation({
    mutationFn: (body: any) =>
      apiCall(`/api/v1/schedules/doses/${doseId}/give`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['health-dashboard'] });
      setSaved(true);
      setTimeout(onClose, 1500);
    },
  });

  const skipMutation = useMutation({
    mutationFn: (body: any) =>
      apiCall(`/api/v1/schedules/doses/${doseId}/skip`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['health-dashboard'] });
      setSaved(true);
      setTimeout(onClose, 1500);
    },
  });

  const handleGive = (e: React.FormEvent) => {
    e.preventDefault();
    giveMutation.mutate({
      given_at: new Date(actualTime).toISOString(),
      quantity_given: parseFloat(quantityGiven) || doseAmount,
      notes: notes || undefined,
    });
  };

  const handleSkip = () => {
    skipMutation.mutate({ skip_reason: skipReason || 'Skipped by user' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md">

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-500" />
            Confirm Dose Given
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleGive} className="p-5 space-y-4">
          {/* Pre-filled info */}
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Animal:</span>
              <span className="font-semibold text-gray-900 dark:text-white">{entityName}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Medicine:</span>
              <span className="font-semibold text-gray-900 dark:text-white">{medicineName}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Scheduled:</span>
              <span className="font-medium text-gray-700 dark:text-gray-300">{formatDateTime(scheduledTime)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Scheduled dose:</span>
              <span className="font-medium text-gray-700 dark:text-gray-300">{doseAmount} {doseUnit}</span>
            </div>
          </div>

          {/* Actual time */}
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Actual time given</label>
            <input
              type="datetime-local"
              value={actualTime}
              onChange={e => setActualTime(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          {/* Quantity */}
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Quantity given ({doseUnit})</label>
            <input
              type="number"
              value={quantityGiven}
              onChange={e => setQuantityGiven(e.target.value)}
              step="0.01"
              min="0"
              required
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any observations while giving the dose…"
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
            />
          </div>

          {/* Skip section */}
          {showSkip && (
            <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-4 space-y-3">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Skip reason</p>
              <input
                type="text"
                value={skipReason}
                onChange={e => setSkipReason(e.target.value)}
                placeholder="Why is this dose being skipped?"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gray-400"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowSkip(false)}
                  className="flex-1 py-2 text-sm font-medium text-gray-500 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={skipMutation.isPending}
                  className="flex-1 py-2 text-sm font-medium text-orange-700 bg-orange-100 hover:bg-orange-200 rounded-lg transition-colors"
                >
                  {skipMutation.isPending ? 'Skipping…' : 'Confirm Skip'}
                </button>
              </div>
            </div>
          )}

          {/* Success */}
          {saved && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg text-sm text-green-700 dark:text-green-400 text-center">
              ✓ Dose recorded successfully
            </div>
          )}

          {/* Error */}
          {(giveMutation.isError || skipMutation.isError) && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg text-sm text-red-700 dark:text-red-400">
              {((giveMutation.error || skipMutation.error) as Error)?.message ?? 'Failed to record'}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="submit"
              disabled={giveMutation.isPending || saved}
              className="w-full py-3 text-base font-semibold text-white bg-green-600 hover:bg-green-700 disabled:bg-green-300 rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              {giveMutation.isPending ? 'Confirming…' : '✓ Confirm Given'}
            </button>
            {!showSkip && (
              <button
                type="button"
                onClick={() => setShowSkip(true)}
                className="text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 flex items-center justify-center gap-1 py-1 transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Skip this dose
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
