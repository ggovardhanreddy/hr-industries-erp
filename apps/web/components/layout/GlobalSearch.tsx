'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Search, X, Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://hrgroups-api.govardhan-reddy-g-94.workers.dev';

function getToken() {
  if (typeof document === 'undefined') return null;
  return document.cookie.match(/hrg_session=([^;]+)/)?.[1] ?? null;
}

async function searchAll(q: string) {
  const token = getToken();
  const res = await fetch(`${API_URL}/api/v1/search?q=${encodeURIComponent(q)}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as any).error || 'Search failed');
  return (data as any).data as SearchResult[];
}

interface SearchResult {
  id: string;
  type: string;
  label: string;
  href: string;
  ear_tag?: string;
  breed?: string;
  status?: string;
  sex?: string;
  category?: string;
  current_stock?: number;
  unit?: string;
  designation?: string;
  department?: string;
  priority?: string;
  employee_code?: string;
}

type GroupedResults = Record<string, SearchResult[]>;

const TYPE_LABELS: Record<string, string> = {
  cow: 'Cows', calf: 'Calves', medicine: 'Medicines', employee: 'Employees', task: 'Tasks',
};

const TYPE_ORDER = ['cow', 'calf', 'medicine', 'employee', 'task'];

const TYPE_ICONS: Record<string, string> = {
  cow: '🐄', calf: '🐮', medicine: '💊', employee: '👤', task: '✅',
};

function typeColor(type: string) {
  switch (type) {
    case 'cow': return 'text-amber-600 bg-amber-50';
    case 'calf': return 'text-orange-600 bg-orange-50';
    case 'medicine': return 'text-blue-600 bg-blue-50';
    case 'employee': return 'text-purple-600 bg-purple-50';
    case 'task': return 'text-green-600 bg-green-50';
    default: return 'text-gray-600 bg-gray-50';
  }
}

function getSecondaryText(result: SearchResult): string {
  switch (result.type) {
    case 'cow': return [result.ear_tag && `Tag: ${result.ear_tag}`, result.breed].filter(Boolean).join(' · ');
    case 'calf': return [result.ear_tag && `Tag: ${result.ear_tag}`, result.sex].filter(Boolean).join(' · ');
    case 'medicine': return [result.category, result.current_stock != null && `Stock: ${result.current_stock} ${result.unit ?? ''}`].filter(Boolean).join(' · ');
    case 'employee': return [result.employee_code, result.designation, result.department].filter(Boolean).join(' · ');
    case 'task': return [result.priority && `Priority: ${result.priority}`, result.status].filter(Boolean).join(' · ');
    default: return '';
  }
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 animate-pulse">
      <div className="w-7 h-7 rounded-lg bg-gray-100 flex-shrink-0" />
      <div className="flex-1 space-y-1.5">
        <div className="h-3 bg-gray-100 rounded w-2/5" />
        <div className="h-2.5 bg-gray-100 rounded w-3/5" />
      </div>
    </div>
  );
}

export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback((val: string) => {
    setInputValue(val);
    setActiveIndex(-1);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQuery(val), 300);
  }, []);

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['global-search', debouncedQuery],
    queryFn: () => searchAll(debouncedQuery),
    enabled: debouncedQuery.length >= 2,
    staleTime: 10000,
  });

  const grouped: GroupedResults = {};
  for (const r of results) {
    if (!grouped[r.type]) grouped[r.type] = [];
    grouped[r.type].push(r);
  }
  const flatList: SearchResult[] = TYPE_ORDER.flatMap((t) => grouped[t] ?? []);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        panelRef.current && !panelRef.current.contains(e.target as Node) &&
        inputRef.current && !inputRef.current.contains(e.target as Node)
      ) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActiveIndex((i) => Math.min(i + 1, flatList.length - 1)); break;
      case 'ArrowUp': e.preventDefault(); setActiveIndex((i) => Math.max(i - 1, -1)); break;
      case 'Enter': e.preventDefault(); if (activeIndex >= 0 && flatList[activeIndex]) navigate(flatList[activeIndex]); break;
      case 'Escape': e.preventDefault(); setOpen(false); setInputValue(''); setDebouncedQuery(''); break;
    }
  };

  const navigate = (result: SearchResult) => {
    setOpen(false); setInputValue(''); setDebouncedQuery('');
    router.push(result.href);
  };

  const showPanel = open && inputValue.length >= 1;
  const showResults = debouncedQuery.length >= 2;
  const isLoading = isFetching && showResults;
  const noResults = showResults && !isLoading && results.length === 0;

  return (
    <div className="relative">
      {open ? (
        <div className="relative flex items-center">
          <Search className="absolute left-3 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search cows, medicines, employees…"
            className="w-72 pl-9 pr-8 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#142B45]/30 focus:border-[#142B45] shadow-sm"
          />
          <button
            onClick={() => { setOpen(false); setInputValue(''); setDebouncedQuery(''); }}
            className="absolute right-2 p-0.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-400"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          aria-label="Search"
        >
          <Search className="w-4 h-4" />
        </button>
      )}

      {showPanel && (
        <div
          ref={panelRef}
          className="absolute right-0 top-full mt-2 w-96 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-100 dark:border-gray-800 z-50 overflow-hidden"
        >
          {isLoading && (
            <div className="py-2">{[...Array(3)].map((_, i) => <SkeletonRow key={i} />)}</div>
          )}

          {!isLoading && noResults && (
            <div className="p-8 text-center">
              <Search className="w-8 h-8 text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-gray-500 dark:text-gray-400">No results for "{debouncedQuery}"</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Try a different keyword</p>
            </div>
          )}

          {!isLoading && inputValue.length < 2 && (
            <div className="p-6 text-center">
              <p className="text-sm text-gray-400">Type at least 2 characters…</p>
            </div>
          )}

          {!isLoading && results.length > 0 && (
            <div className="max-h-[420px] overflow-y-auto py-2">
              {TYPE_ORDER.filter((t) => grouped[t]?.length).map((type) => {
                const items = grouped[type];
                return (
                  <div key={type}>
                    <div className="px-4 pt-2 pb-1">
                      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{TYPE_LABELS[type]}</span>
                    </div>
                    {items.map((item) => {
                      const idx = flatList.indexOf(item);
                      const isActive = idx === activeIndex;
                      const secondary = getSecondaryText(item);
                      return (
                        <button
                          key={item.id + item.type}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => navigate(item)}
                          className={cn(
                            'w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors',
                            isActive ? 'bg-[#142B45]/5 dark:bg-white/5' : 'hover:bg-gray-50 dark:hover:bg-gray-800/50',
                          )}
                        >
                          <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-sm', typeColor(type))}>
                            {TYPE_ICONS[type]}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{item.label || item.id}</p>
                            {secondary && (
                              <p className="text-xs text-gray-400 dark:text-gray-500 truncate mt-0.5">{secondary}</p>
                            )}
                          </div>
                          {isActive && <span className="text-xs text-gray-300 dark:text-gray-600 flex-shrink-0">↵</span>}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}

          {results.length > 0 && (
            <div className="px-4 py-2 border-t border-gray-50 dark:border-gray-800 flex items-center gap-3 text-xs text-gray-400">
              <span><kbd className="px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono text-[10px]">↑↓</kbd> navigate</span>
              <span><kbd className="px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono text-[10px]">↵</kbd> open</span>
              <span><kbd className="px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-mono text-[10px]">Esc</kbd> close</span>
              {isLoading && <Loader2 className="w-3 h-3 animate-spin ml-auto" />}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
