'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Users } from 'lucide-react';
import { formatCurrency, cn } from '@/lib/utils';

const roleBadge: Record<string, string> = {
  owner:   'bg-[#142B45] text-white',
  partner: 'bg-[#176B4A] text-white',
  admin:   'bg-purple-700 text-white',
  viewer:  'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
};

const statusBadge: Record<string, string> = {
  active:   'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  inactive: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  suspended:'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
};

export function PartnersView() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['partners'],
    queryFn: () => api.get<any>('/api/v1/partners'),
  });

  const partners: any[] = Array.isArray(data) ? data : (data as any)?.data || [];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Users className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Business Partners</h1>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Manage partners, their roles and capital contributions
        </p>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-8 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#142B45]" />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-500 text-sm">Failed to load partners.</div>
        ) : partners.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-700">
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Name</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Email</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Role</th>
                  <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Capital Share</th>
                  <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {partners.map((partner: any) => (
                  <tr key={partner.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#142B45] flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-white">
                            {(partner.name ?? 'U').split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                          </span>
                        </div>
                        <span className="font-medium text-gray-900 dark:text-white">{partner.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                      {partner.email ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        'text-xs px-2.5 py-1 rounded-full font-medium capitalize',
                        roleBadge[partner.role] ?? 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                      )}>
                        {partner.role ?? 'member'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900 dark:text-white">
                      {partner.capital_share != null ? formatCurrency(partner.capital_share) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn(
                        'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                        statusBadge[partner.status] ?? 'bg-gray-100 text-gray-600'
                      )}>
                        {partner.status ?? 'active'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Users className="w-10 h-10 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">No partners found.</p>
          </div>
        )}
      </div>
    </div>
  );
}
