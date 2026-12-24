'use client';

import { Bell } from 'lucide-react';

export function NotificationsView() {
  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Bell className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Notifications</h1>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Stay updated with important business events
        </p>
      </div>

      {/* Empty State */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
        <div className="p-16 text-center">
          <div className="relative inline-block mb-6">
            <div className="w-20 h-20 rounded-full bg-gray-50 dark:bg-gray-800 flex items-center justify-center">
              <Bell className="w-10 h-10 text-gray-300 dark:text-gray-600" />
            </div>
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-green-400 flex items-center justify-center">
              <span className="text-white text-xs font-bold">0</span>
            </div>
          </div>
          <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">
            No notifications yet
          </h3>
          <p className="text-sm text-gray-400 dark:text-gray-500 max-w-md mx-auto">
            Push notifications will appear here when triggered by business events such as approvals, low stock alerts, task deadlines, or financial updates.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-lg mx-auto text-left">
            {[
              { icon: '✅', title: 'Approvals', desc: 'Bill & payment approval requests' },
              { icon: '⚠️', title: 'Low Stock', desc: 'Inventory below minimum level' },
              { icon: '📅', title: 'Task Deadlines', desc: 'Overdue or due-today activities' },
            ].map(item => (
              <div
                key={item.title}
                className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700"
              >
                <span className="text-xl block mb-1">{item.icon}</span>
                <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">{item.title}</p>
                <p className="text-xs text-gray-400 mt-0.5">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
