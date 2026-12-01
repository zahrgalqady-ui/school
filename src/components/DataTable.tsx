import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Printer, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { exportToCsv, exportToExcel, triggerPrint } from '../utils/exportUtils.ts';

export interface ColumnDef<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'start' | 'end' | 'center';
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  exportValue?: (row: T) => string | number;
}

interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  searchPlaceholder?: string;
  searchKeys?: (row: T) => string;
  pageSize?: number;
  exportFileName?: string;
  canExport?: boolean;
  loading?: boolean;
  emptyAction?: React.ReactNode;
  extraControls?: React.ReactNode;
}

export function DataTable<T extends object>({
  data,
  columns,
  searchPlaceholder,
  searchKeys,
  pageSize = 10,
  exportFileName,
  canExport = true,
  loading = false,
  emptyAction,
  extraControls,
}: DataTableProps<T>) {
  const { t, lang } = useApp();
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = data;
    if (q && searchKeys) {
      list = list.filter((row) => searchKeys(row).toLowerCase().includes(q));
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col) {
        list = [...list].sort((a, b) => {
          const va = col.sortValue ? col.sortValue(a) : String((a as any)[sortKey] ?? '');
          const vb = col.sortValue ? col.sortValue(b) : String((b as any)[sortKey] ?? '');
          if (typeof va === 'number' && typeof vb === 'number') {
            return sortDir === 'asc' ? va - vb : vb - va;
          }
          return sortDir === 'asc'
            ? String(va).localeCompare(String(vb), lang)
            : String(vb).localeCompare(String(va), lang);
        });
      }
    }
    return list;
  }, [data, query, searchKeys, sortKey, sortDir, columns, lang]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageData = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const buildExportRows = () => {
    return filtered.map((row) => {
      const obj: Record<string, unknown> = {};
      for (const col of columns) {
        if (col.exportValue) {
          obj[col.header] = col.exportValue(row);
        }
      }
      return obj;
    });
  };

  const hasExportableCols = columns.some((c) => Boolean(c.exportValue));

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[220px]">
          {searchKeys && (
            <div className="relative flex-1 max-w-sm min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder || t.common.searchPlaceholder}
                className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
          )}
          {extraControls}
        </div>

        {canExport && exportFileName && hasExportableCols && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportToExcel(buildExportRows(), exportFileName, exportFileName)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.common.exportExcel}</span>
            </button>
            <button
              type="button"
              onClick={() => exportToCsv(buildExportRows(), exportFileName)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.common.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={triggerPrint}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.common.printPdf}</span>
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-3 px-4 font-semibold text-xs whitespace-nowrap ${
                    col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : 'text-start'
                  }`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <span>{col.header}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  {columns.map((col) => (
                    <td key={col.key} className="py-3.5 px-4">
                      <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded animate-pulse w-3/4" />
                    </td>
                  ))}
                </tr>
              ))
            ) : pageData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-12 px-4 text-center">
                  <div className="text-sm font-medium text-slate-700 dark:text-slate-300">{t.common.emptyTitle}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.common.emptyDesc}</div>
                  {emptyAction && <div className="mt-4">{emptyAction}</div>}
                </td>
              </tr>
            ) : (
              pageData.map((row, idx) => (
                <tr
                  key={(row as any).id ?? idx}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-3 px-4 text-slate-700 dark:text-slate-200 ${
                        col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : 'text-start'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {!loading && filtered.length > 0 && (
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 no-print">
          <div className="font-mono-num">
            {t.common.total}: {filtered.length}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <span className="font-mono-num">
              {t.common.page} {safePage} {t.common.of} {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {lang === 'ar' ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
