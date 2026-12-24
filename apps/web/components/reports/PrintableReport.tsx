'use client';

import { useState, useCallback } from 'react';
import { Printer, X, Loader2 } from 'lucide-react';
import { api } from '@/lib/api/client';
import { formatCompactCurrency, formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────
interface FinancialSummary {
  total_revenue: number;
  total_expenses: number;
  cash_balance: number;
  pending_approvals?: number;
}

interface IndustrySummary {
  revenue: number;
  expenses: number;
  profit?: number;
}

interface MonthlyRow {
  month: string;
  revenue: number;
  expenses: number;
}

interface PrintData {
  summary: FinancialSummary;
  dairy: IndustrySummary;
  poultry: IndustrySummary;
  paper: IndustrySummary;
  monthly: MonthlyRow[];
  generatedAt: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function extractData(res: unknown): any {
  const r = res as any;
  return r?.data ?? r ?? {};
}

function extractArray(res: unknown): any[] {
  const r = res as any;
  if (Array.isArray(r)) return r;
  if (Array.isArray(r?.data)) return r.data;
  return [];
}

function num(v: unknown): number {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

// ─── Print stylesheet injected at mount ──────────────────────────────────────
const PRINT_STYLES = `
@media print {
  body > *:not(#hrg-print-portal) { display: none !important; }
  #hrg-print-portal { display: block !important; position: static !important; }
  #hrg-print-portal .no-print { display: none !important; }
  @page { size: A4; margin: 15mm 12mm; }
}
`;

// ─── PrintContent ─────────────────────────────────────────────────────────────
function PrintContent({ data, onClose }: { data: PrintData; onClose: () => void }) {
  const { summary, dairy, poultry, paper, monthly, generatedAt } = data;
  const netProfit = num(summary.total_revenue) - num(summary.total_expenses);
  const last6     = monthly.slice(-6);

  const industries = [
    { name: 'Dairy — HR Farms', data: dairy,   emoji: '🐄' },
    { name: 'Poultry Farm',     data: poultry, emoji: '🐔' },
    { name: 'Paper Industry',   data: paper,   emoji: '📄' },
  ];

  return (
    <div
      id="hrg-print-portal"
      className="fixed inset-0 z-50 overflow-y-auto bg-white dark:bg-white print:static print:inset-auto print:overflow-visible"
    >
      {/* ── Inject print CSS ── */}
      <style>{PRINT_STYLES}</style>

      {/* ── Toolbar (screen only) ── */}
      <div className="no-print sticky top-0 z-10 flex items-center justify-between bg-[#142B45] text-white px-6 py-3 shadow">
        <span className="font-semibold text-sm">Financial Summary Report — Print Preview</span>
        <div className="flex items-center gap-3">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-[#176B4A] hover:bg-[#145a3d] text-white text-sm px-4 py-1.5 rounded-lg transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print / Save as PDF
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
            Close
          </button>
        </div>
      </div>

      {/* ── Printable content ── */}
      <div className="max-w-4xl mx-auto p-8 text-gray-900">
        {/* Header */}
        <div className="flex items-start justify-between border-b-2 border-[#142B45] pb-4 mb-6">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.jpg" alt="HR Industries" className="h-12 w-auto mb-2 object-contain" />
            <h1 className="text-xl font-bold text-[#142B45]">HR Industries Group of Companies</h1>
            <p className="text-sm text-gray-500">HR Farms | Poultry Farm | Paper Industry</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-[#142B45]">Financial Summary Report</p>
            <p className="text-xs text-gray-500 mt-1">Generated: {generatedAt}</p>
          </div>
        </div>

        {/* ── P&L Summary ── */}
        <section className="mb-6">
          <h2 className="text-sm font-bold text-[#142B45] uppercase tracking-wide mb-3 border-b border-gray-200 pb-1">
            Profit & Loss Summary
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#142B45] text-white">
                <th className="text-left px-4 py-2 font-medium">Metric</th>
                <th className="text-right px-4 py-2 font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {[
                { label: 'Total Revenue',  value: summary.total_revenue,  cls: 'text-green-700'  },
                { label: 'Total Expenses', value: summary.total_expenses, cls: 'text-red-600'    },
                { label: 'Net Profit',     value: netProfit,              cls: netProfit >= 0 ? 'text-blue-700' : 'text-red-600' },
                { label: 'Cash Balance',   value: summary.cash_balance,   cls: 'text-gray-900'   },
              ].map((row, i) => (
                <tr key={row.label} className={i % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                  <td className="px-4 py-2 font-medium">{row.label}</td>
                  <td className={cn('px-4 py-2 text-right font-bold', row.cls)}>
                    {formatCompactCurrency(num(row.value))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* ── Industry Performance ── */}
        <section className="mb-6">
          <h2 className="text-sm font-bold text-[#142B45] uppercase tracking-wide mb-3 border-b border-gray-200 pb-1">
            Industry Performance
          </h2>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#142B45] text-white">
                <th className="text-left px-4 py-2 font-medium">Industry</th>
                <th className="text-right px-4 py-2 font-medium">Revenue</th>
                <th className="text-right px-4 py-2 font-medium">Expenses</th>
                <th className="text-right px-4 py-2 font-medium">Profit</th>
                <th className="text-right px-4 py-2 font-medium">Margin</th>
              </tr>
            </thead>
            <tbody>
              {industries.map(({ name, data: d, emoji }, i) => {
                const rev    = num(d.revenue);
                const exp    = num(d.expenses);
                const profit = num(d.profit) || (rev - exp);
                const margin = rev > 0 ? ((profit / rev) * 100).toFixed(1) : '—';
                return (
                  <tr key={name} className={i % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                    <td className="px-4 py-2 font-medium">{emoji} {name}</td>
                    <td className="px-4 py-2 text-right text-green-700 font-semibold">{formatCompactCurrency(rev)}</td>
                    <td className="px-4 py-2 text-right text-red-600 font-semibold">{formatCompactCurrency(exp)}</td>
                    <td className={cn('px-4 py-2 text-right font-bold', profit >= 0 ? 'text-blue-700' : 'text-red-600')}>
                      {formatCompactCurrency(profit)}
                    </td>
                    <td className="px-4 py-2 text-right text-gray-600">
                      {typeof margin === 'string' ? margin : `${margin}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {/* ── Monthly Trend ── */}
        {last6.length > 0 && (
          <section className="mb-6">
            <h2 className="text-sm font-bold text-[#142B45] uppercase tracking-wide mb-3 border-b border-gray-200 pb-1">
              Monthly Trend (Last 6 Months)
            </h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#142B45] text-white">
                  <th className="text-left px-4 py-2 font-medium">Month</th>
                  <th className="text-right px-4 py-2 font-medium">Revenue</th>
                  <th className="text-right px-4 py-2 font-medium">Expenses</th>
                  <th className="text-right px-4 py-2 font-medium">Profit</th>
                </tr>
              </thead>
              <tbody>
                {last6.map((row: MonthlyRow, i: number) => {
                  const profit = num(row.revenue) - num(row.expenses);
                  return (
                    <tr key={i} className={i % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                      <td className="px-4 py-2 font-medium">{row.month}</td>
                      <td className="px-4 py-2 text-right text-green-700 font-semibold">{formatCompactCurrency(num(row.revenue))}</td>
                      <td className="px-4 py-2 text-right text-red-600 font-semibold">{formatCompactCurrency(num(row.expenses))}</td>
                      <td className={cn('px-4 py-2 text-right font-bold', profit >= 0 ? 'text-blue-700' : 'text-red-600')}>
                        {formatCompactCurrency(profit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}

        {/* Footer */}
        <div className="mt-8 pt-4 border-t border-gray-200 text-xs text-gray-400 flex justify-between">
          <span>HR Industries Group of Companies — Confidential</span>
          <span>Generated on {generatedAt}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Main exported button + orchestrator ─────────────────────────────────────
export function PrintReportButton() {
  const [loading, setLoading]   = useState(false);
  const [printData, setPrintData] = useState<PrintData | null>(null);
  const [error, setError]       = useState('');

  const handlePrint = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryRes, dairyRes, poultryRes, paperRes, monthlyRes] = await Promise.all([
        api.get<any>('/api/v1/dashboard/summary'),
        api.get<any>('/api/v1/dashboard/industry/dairy'),
        api.get<any>('/api/v1/dashboard/industry/poultry'),
        api.get<any>('/api/v1/dashboard/industry/paper'),
        api.get<any>('/api/v1/dashboard/monthly'),
      ]);

      setPrintData({
        summary:     extractData(summaryRes)   as FinancialSummary,
        dairy:       extractData(dairyRes)     as IndustrySummary,
        poultry:     extractData(poultryRes)   as IndustrySummary,
        paper:       extractData(paperRes)     as IndustrySummary,
        monthly:     extractArray(monthlyRes)  as MonthlyRow[],
        generatedAt: new Date().toLocaleString('en-IN'),
      });
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load report data');
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <>
      <div className="flex flex-col items-start gap-1">
        <button
          onClick={handlePrint}
          disabled={loading}
          className={cn(
            'flex items-center gap-2 px-5 py-2.5 rounded-lg border text-sm font-medium transition-all',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[#142B45]',
            loading
              ? 'opacity-60 cursor-not-allowed bg-gray-50 border-gray-200 text-gray-500 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400'
              : 'bg-[#142B45] hover:bg-[#1a3659] border-[#142B45] text-white shadow-sm'
          )}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Printer className="w-4 h-4" />
          )}
          {loading ? 'Loading data…' : 'Print / Export PDF'}
        </button>
        {error && (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        )}
      </div>

      {printData && (
        <PrintContent
          data={printData}
          onClose={() => setPrintData(null)}
        />
      )}
    </>
  );
}
