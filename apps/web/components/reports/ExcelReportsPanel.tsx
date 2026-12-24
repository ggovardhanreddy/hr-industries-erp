'use client';

import { useState, useCallback } from 'react';
import { FileSpreadsheet, Download, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  downloadCowRegister,
  downloadMilkCollection,
  downloadPoultryBatches,
  downloadMachineRegister,
  downloadBillsRegister,
  downloadInvoicesRegister,
  downloadPaymentsRegister,
  downloadTransactionRegister,
  downloadInventoryStock,
  downloadEmployeeRegister,
  downloadFinancialSummary,
} from '@/lib/excel/generateExcel';

// ─── Types ────────────────────────────────────────────────────────────────────
interface ReportButton {
  id: string;
  label: string;
  category: string;
  fn: () => Promise<void>;
}

type ButtonState = 'idle' | 'loading' | 'success' | 'error';

// ─── Report definitions ───────────────────────────────────────────────────────
const REPORTS: ReportButton[] = [
  // Finance
  { id: 'financial-summary',  label: 'Financial Summary (Multi-sheet)', category: 'Finance',   fn: downloadFinancialSummary   },
  { id: 'bills',              label: 'Bills Register',                   category: 'Finance',   fn: downloadBillsRegister      },
  { id: 'invoices',           label: 'Invoices Register',                category: 'Finance',   fn: downloadInvoicesRegister   },
  { id: 'payments',           label: 'Payments Register',                category: 'Finance',   fn: downloadPaymentsRegister   },
  { id: 'transactions',       label: 'Journal Entries',                  category: 'Finance',   fn: downloadTransactionRegister },
  // Dairy
  { id: 'cows',               label: 'Cow Register',                     category: 'Dairy',     fn: downloadCowRegister        },
  { id: 'milk',               label: 'Milk Collection (30 Days)',        category: 'Dairy',     fn: downloadMilkCollection     },
  // Poultry
  { id: 'poultry',            label: 'Batch Register',                   category: 'Poultry',   fn: downloadPoultryBatches     },
  // Paper
  { id: 'machines',           label: 'Machine Register',                 category: 'Paper',     fn: downloadMachineRegister    },
  // Inventory
  { id: 'inventory',          label: 'Inventory Stock',                  category: 'Inventory', fn: downloadInventoryStock     },
  // Employees
  { id: 'employees',          label: 'Employee Register',                category: 'Employees', fn: downloadEmployeeRegister   },
];

// ─── Category metadata ────────────────────────────────────────────────────────
const CATEGORY_META: Record<string, { emoji: string; color: string; border: string; header: string }> = {
  Finance:   { emoji: '💰', color: 'text-blue-700 dark:text-blue-400',    border: 'border-blue-100 dark:border-blue-900/40',    header: 'bg-blue-50 dark:bg-blue-950/40'    },
  Dairy:     { emoji: '🐄', color: 'text-amber-700 dark:text-amber-400',  border: 'border-amber-100 dark:border-amber-900/40',  header: 'bg-amber-50 dark:bg-amber-950/40'  },
  Poultry:   { emoji: '🐔', color: 'text-purple-700 dark:text-purple-400',border: 'border-purple-100 dark:border-purple-900/40',header: 'bg-purple-50 dark:bg-purple-950/40'},
  Paper:     { emoji: '📄', color: 'text-emerald-700 dark:text-emerald-400',border:'border-emerald-100 dark:border-emerald-900/40',header:'bg-emerald-50 dark:bg-emerald-950/40'},
  Inventory: { emoji: '📦', color: 'text-orange-700 dark:text-orange-400',border: 'border-orange-100 dark:border-orange-900/40',header: 'bg-orange-50 dark:bg-orange-950/40'},
  Employees: { emoji: '👥', color: 'text-teal-700 dark:text-teal-400',   border: 'border-teal-100 dark:border-teal-900/40',   header: 'bg-teal-50 dark:bg-teal-950/40'   },
};

const CATEGORIES = Object.keys(CATEGORY_META);

// ─── Single download button ───────────────────────────────────────────────────
function DownloadButton({ report }: { report: ReportButton }) {
  const [state, setState]   = useState<ButtonState>('idle');
  const [error, setError]   = useState<string>('');

  const handleClick = useCallback(async () => {
    if (state === 'loading') return;
    setState('loading');
    setError('');
    try {
      await report.fn();
      setState('success');
      // Reset to idle after a brief success flash
      setTimeout(() => setState('idle'), 2500);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to generate report');
      setState('error');
      setTimeout(() => setState('idle'), 5000);
    }
  }, [report, state]);

  const isLoading = state === 'loading';
  const isSuccess = state === 'success';
  const isError   = state === 'error';

  return (
    <div className="flex flex-col gap-1">
      <button
        onClick={handleClick}
        disabled={isLoading}
        className={cn(
          'flex items-center justify-between w-full gap-2 px-4 py-3 rounded-lg border text-sm font-medium transition-all duration-200',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#142B45]',
          isLoading && 'opacity-70 cursor-not-allowed bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400',
          isSuccess && 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400',
          isError   && 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400',
          !isLoading && !isSuccess && !isError && [
            'bg-white dark:bg-gray-900',
            'border-gray-200 dark:border-gray-700',
            'text-gray-700 dark:text-gray-200',
            'hover:bg-[#142B45] hover:text-white hover:border-[#142B45]',
            'dark:hover:bg-[#142B45] dark:hover:border-[#142B45] dark:hover:text-white',
          ]
        )}
        aria-label={`Download ${report.label} as Excel`}
      >
        {/* Left: icon + label */}
        <span className="flex items-center gap-2">
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : isSuccess ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : isError ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
          )}
          <span>
            {isLoading ? 'Generating…' : isSuccess ? 'Downloaded!' : report.label}
          </span>
        </span>

        {/* Right: download arrow */}
        {!isLoading && !isSuccess && !isError && (
          <Download className="w-3.5 h-3.5 opacity-50 shrink-0" />
        )}
      </button>

      {/* Inline error message */}
      {isError && error && (
        <p className="text-xs text-red-600 dark:text-red-400 px-1">{error}</p>
      )}
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────
export function ExcelReportsPanel() {
  return (
    <div className="space-y-5">
      {CATEGORIES.map(category => {
        const meta    = CATEGORY_META[category];
        const reports = REPORTS.filter(r => r.category === category);
        if (!reports.length) return null;

        return (
          <div
            key={category}
            className={cn(
              'rounded-xl border overflow-hidden',
              meta.border
            )}
          >
            {/* Category header */}
            <div className={cn('flex items-center gap-2 px-5 py-3', meta.header)}>
              <span className="text-base">{meta.emoji}</span>
              <h3 className={cn('text-sm font-semibold', meta.color)}>{category}</h3>
              <span className="ml-auto text-xs text-gray-400 dark:text-gray-500">
                {reports.length} report{reports.length > 1 ? 's' : ''}
              </span>
            </div>

            {/* Buttons grid */}
            <div className="p-4 bg-white dark:bg-gray-900">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {reports.map(report => (
                  <DownloadButton key={report.id} report={report} />
                ))}
              </div>
            </div>
          </div>
        );
      })}

      {/* Footer note */}
      <p className="text-xs text-gray-400 dark:text-gray-500 text-center pt-1">
        Files are generated in your browser and saved as{' '}
        <span className="font-mono">.xlsx</span> — no data leaves your session.
      </p>
    </div>
  );
}
