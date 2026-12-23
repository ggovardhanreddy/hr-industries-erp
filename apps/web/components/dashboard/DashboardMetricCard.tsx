import Link from 'next/link';
import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DashboardMetricCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  iconClassName?: string;
  valueClassName?: string;
  trend?: {
    value: string;
    positive: boolean;
    label: string;
  };
  href?: string;
  small?: boolean;
}

export function DashboardMetricCard({
  title,
  value,
  icon: Icon,
  iconClassName,
  valueClassName,
  trend,
  href,
  small = false,
}: DashboardMetricCardProps) {
  const content = (
    <div className={cn(
      'bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-4 hover:shadow-md transition-shadow',
      href && 'cursor-pointer hover:border-brand-navy-200'
    )}>
      <div className="flex items-start justify-between">
        <div className={cn(
          'flex items-center justify-center rounded-lg',
          small ? 'w-8 h-8' : 'w-10 h-10',
          iconClassName
        )}>
          <Icon className={small ? 'w-4 h-4' : 'w-5 h-5'} />
        </div>
      </div>
      <div className="mt-3">
        <p className={cn(
          'text-gray-500 dark:text-gray-400',
          small ? 'text-xs' : 'text-sm'
        )}>
          {title}
        </p>
        <p className={cn(
          'font-bold mt-0.5 tabular-nums',
          small ? 'text-xl' : 'text-2xl',
          'text-gray-900 dark:text-white',
          valueClassName
        )}>
          {value}
        </p>
        {trend && (
          <div className="flex items-center gap-1 mt-1">
            <span className={cn(
              'text-xs font-medium',
              trend.positive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
            )}>
              {trend.value}
            </span>
            <span className="text-xs text-gray-400">{trend.label}</span>
          </div>
        )}
      </div>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}
