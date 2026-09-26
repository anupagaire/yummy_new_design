'use client';

import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';

export interface TablePaginationProps {
  page: number;
  totalPages: number;
  totalCount: number;
  rangeStart: number;
  rangeEnd: number;
  onPage: (page: number) => void;
}

/**
 * Client-side list pager.
 *
 * The inventory and attendance screens all hold a whole list in memory and
 * render a window of it. This is the single control they share, so the
 * "Showing X–Y of Z" wording and the Prev/Next behaviour cannot drift between
 * pages. Rendering null for a single page keeps callers from having to guard.
 */
export function TablePagination({
  page,
  totalPages,
  totalCount,
  rangeStart,
  rangeEnd,
  onPage,
}: TablePaginationProps) {
  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push('...');
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
        pages.push(i);
      }
      if (page < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  if (totalPages <= 1) return null;

  return (
    <div className="mt-5 pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
      <p className="text-xs text-gray-500 order-2 sm:order-1">
        Showing <span className="font-medium text-gray-700">{rangeStart}–{rangeEnd}</span>{' '}
        of <span className="font-medium text-gray-700">{totalCount}</span>
      </p>

      <div className="flex items-center gap-1 order-1 sm:order-2">
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2 sm:px-3 text-xs"
          disabled={page === 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5 sm:mr-1" />
          <span className="hidden sm:inline">Prev</span>
        </Button>

        <div className="flex items-center gap-1">
          {pageNumbers.map((p, i) =>
            typeof p === 'number' ? (
              <Button
                key={i}
                variant={p === page ? 'default' : 'outline'}
                size="sm"
                className={`h-8 w-8 p-0 text-xs ${
                  p === page
                    ? 'bg-[#513012] hover:bg-[#3f250e] text-white'
                    : 'text-gray-600'
                }`}
                onClick={() => onPage(p)}
              >
                {p}
              </Button>
            ) : (
              <span key={i} className="px-1 text-gray-400 text-xs">{p}</span>
            )
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2 sm:px-3 text-xs"
          disabled={page === totalPages}
          onClick={() => onPage(page + 1)}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5 sm:ml-1" />
        </Button>
      </div>
    </div>
  );
}
