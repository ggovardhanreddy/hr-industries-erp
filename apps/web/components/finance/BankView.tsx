'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Landmark, Banknote, Building2, PlusCircle } from 'lucide-react';
import { formatCurrency, cn } from '@/lib/utils';
import { AddBankAccountModal } from './AddBankAccountModal';

export function BankView() {
  const [showAddModal, setShowAddModal] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ['finance-accounts'],
    queryFn: () => api.get<any>('/api/v1/finance/bank-accounts'),
  });

  const accounts: any[] = Array.isArray(data) ? data : (data as any)?.data || [];

  const cashAccounts = accounts.filter(a => a.is_cash);
  const bankAccounts = accounts.filter(a => a.is_bank);
  const otherAccounts = accounts.filter(a => !a.is_cash && !a.is_bank);

  const totalCash = cashAccounts.reduce((sum, a) => sum + (a.balance ?? 0), 0);
  const totalBank = bankAccounts.reduce((sum, a) => sum + (a.balance ?? 0), 0);
  const grandTotal = totalCash + totalBank;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Landmark className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Bank & Cash Accounts</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Overview of all cash and bank account balances
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#142B45] hover:bg-[#1a3659] text-white rounded-lg text-sm font-medium transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Add Account
        </button>
      </div>

      {/* Total Balance Banner */}
      {!isLoading && (
        <div className="bg-[#142B45] rounded-xl p-6 text-white">
          <p className="text-sm text-blue-200 mb-1">Total Available Balance</p>
          <p className="text-4xl font-bold">{formatCurrency(grandTotal)}</p>
          <div className="flex gap-6 mt-4 text-sm">
            <div>
              <p className="text-blue-300 text-xs">Cash</p>
              <p className="font-semibold text-green-300">{formatCurrency(totalCash)}</p>
            </div>
            <div>
              <p className="text-blue-300 text-xs">Bank</p>
              <p className="font-semibold text-blue-200">{formatCurrency(totalBank)}</p>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="p-8 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#142B45]" />
        </div>
      ) : error ? (
        <div className="p-8 text-center text-red-500 text-sm">Failed to load accounts.</div>
      ) : (
        <>
          {/* Cash Accounts */}
          {cashAccounts.length > 0 && (
            <AccountSection
              title="Cash Accounts"
              icon={<Banknote className="w-4 h-4 text-green-600" />}
              accounts={cashAccounts}
              badgeClass="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
              badgeLabel="Cash"
            />
          )}

          {/* Bank Accounts */}
          {bankAccounts.length > 0 && (
            <AccountSection
              title="Bank Accounts"
              icon={<Building2 className="w-4 h-4 text-blue-600" />}
              accounts={bankAccounts}
              badgeClass="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
              badgeLabel="Bank"
            />
          )}

          {/* Other Accounts */}
          {otherAccounts.length > 0 && (
            <AccountSection
              title="Other Accounts"
              icon={<Landmark className="w-4 h-4 text-gray-500" />}
              accounts={otherAccounts}
              badgeClass="bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
              badgeLabel="Account"
            />
          )}

          {accounts.length === 0 && (
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-12 text-center">
              <Landmark className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
              <p className="text-sm text-gray-500 dark:text-gray-400">No accounts found.</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="text-xs text-[#142B45] dark:text-blue-400 hover:underline mt-2 inline-block"
              >
                Add your first bank account
              </button>
            </div>
          )}
        </>
      )}

      <AddBankAccountModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} />
    </div>
  );
}

function AccountSection({
  title,
  icon,
  accounts,
  badgeClass,
  badgeLabel,
}: {
  title: string;
  icon: React.ReactNode;
  accounts: any[];
  badgeClass: string;
  badgeLabel: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">{title}</h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.map((account: any) => (
          <div
            key={account.id}
            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white leading-tight">
                  {account.account_name}
                </p>
                <p className="text-xs text-gray-400 mt-0.5 font-mono">{account.account_code}</p>
              </div>
              <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', badgeClass)}>
                {badgeLabel}
              </span>
            </div>
            <p className={cn(
              'text-2xl font-bold font-mono',
              (account.balance ?? 0) >= 0
                ? 'text-gray-900 dark:text-white'
                : 'text-red-600 dark:text-red-400'
            )}>
              {formatCurrency(account.balance ?? 0)}
            </p>
            {account.account_type && (
              <p className="text-xs text-gray-400 capitalize mt-1">{account.account_type}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
