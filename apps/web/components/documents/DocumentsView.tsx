'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { FolderOpen, FileText, Image, Download } from 'lucide-react';
import { formatDate, cn } from '@/lib/utils';

function formatFileSize(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileIcon(fileType: string): { icon: React.ElementType; color: string } {
  const type = (fileType ?? '').toLowerCase();
  if (type.includes('pdf'))   return { icon: FileText, color: 'text-red-500' };
  if (type.includes('image') || ['png','jpg','jpeg','gif','webp'].some(e => type.includes(e)))
    return { icon: Image, color: 'text-blue-500' };
  if (type.includes('sheet') || type.includes('excel') || type.includes('csv') || type.includes('xls'))
    return { icon: FileText, color: 'text-green-600' };
  return { icon: FileText, color: 'text-gray-400' };
}

export function DocumentsView() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['documents'],
    queryFn: () => api.get<any>('/api/v1/documents'),
  });

  const documents: any[] = Array.isArray(data) ? data : (data as any)?.data || [];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <FolderOpen className="w-6 h-6 text-[#142B45] dark:text-blue-300" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Documents</h1>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Access and manage company documents and files
        </p>
      </div>

      {/* Content */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {isLoading ? (
          <div className="p-8 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#142B45]" />
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-500 text-sm">Failed to load documents.</div>
        ) : documents.length > 0 ? (
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {documents.map((doc: any) => {
              const { icon: Icon, color } = getFileIcon(doc.file_type ?? '');
              return (
                <div
                  key={doc.id}
                  className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors"
                >
                  {/* File Icon */}
                  <div className={cn(
                    'w-10 h-10 rounded-lg flex items-center justify-center shrink-0',
                    'bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700'
                  )}>
                    <Icon className={cn('w-5 h-5', color)} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {doc.file_name}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {doc.file_type?.toUpperCase() ?? 'FILE'}
                      {' · '}
                      {formatFileSize(doc.file_size)}
                      {doc.created_at && ` · ${formatDate(doc.created_at)}`}
                    </p>
                    {doc.description && (
                      <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{doc.description}</p>
                    )}
                  </div>

                  {/* Download */}
                  {doc.file_url && (
                    <a
                      href={doc.file_url}
                      download={doc.file_name}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 transition-colors font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-16 text-center">
            <FolderOpen className="w-12 h-12 text-gray-200 dark:text-gray-700 mx-auto mb-4" />
            <h3 className="text-base font-semibold text-gray-600 dark:text-gray-400 mb-2">No documents yet</h3>
            <p className="text-sm text-gray-400 dark:text-gray-500 max-w-xs mx-auto">
              Company documents, contracts, and reports will be listed here once uploaded.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
