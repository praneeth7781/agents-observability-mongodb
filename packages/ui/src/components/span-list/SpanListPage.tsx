import { useState, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useSpanList } from '../../api/spans';
import { SpanListTable } from './SpanListTable';
import { SpanFilters, getTimeRangeISO } from './SpanFilters';

function SkeletonRows() {
  return (
    <div className="animate-fade-in">
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 px-4 py-2.5 border-b border-border-subtle"
          style={{ animationDelay: `${i * 40}ms` }}
        >
          <div className="skeleton h-4 w-4 rounded-full" />
          <div className="skeleton h-4 w-14" />
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-4 w-36" />
          <div className="skeleton h-4 w-16" />
          <div className="skeleton h-4 w-14" />
          <div className="skeleton h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

export function SpanListPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [timeRange, setTimeRange] = useState('24h');
  const [offset, setOffset] = useState(0);
  const limit = 50;

  const startTimeGte = useMemo(() => getTimeRangeISO(timeRange), [timeRange]);

  const { data, isLoading, error } = useSpanList({
    project_id: projectId,
    limit,
    offset,
    has_error: statusFilter === 'error' ? true : statusFilter === 'ok' ? false : undefined,
    span_kind: kindFilter !== 'all' ? kindFilter : undefined,
    start_time_gte: startTimeGte,
  });

  const handleSelectSpan = (traceId: string) => {
    navigate(`/projects/${projectId}/traces/${traceId}`);
  };

  return (
    <div className="flex flex-col h-full">
      <SpanFilters
        statusFilter={statusFilter}
        onStatusChange={(s) => { setStatusFilter(s); setOffset(0); }}
        kindFilter={kindFilter}
        onKindChange={(k) => { setKindFilter(k); setOffset(0); }}
        timeRange={timeRange}
        onTimeRangeChange={(r) => { setTimeRange(r); setOffset(0); }}
      />

      <div className="flex-1 overflow-auto">
        {isLoading && <SkeletonRows />}
        {error && (
          <div className="p-6 mx-4 mt-4 text-center bg-red-500/10 border border-red-500/20 rounded-lg animate-fade-in">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 mx-auto mb-2 text-red-400">
              <path d="M10 2L1.5 17h17L10 2z" />
              <path d="M10 8v4M10 14v.5" />
            </svg>
            <p className="text-sm text-red-300">Error loading spans: {(error as Error).message}</p>
          </div>
        )}
        {data && (
          <>
            <SpanListTable spans={data.spans} onSelectSpan={handleSelectSpan} />
            {data.total > limit && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border-subtle bg-surface-0">
                <span className="text-xs text-text-tertiary">
                  {data.total.toLocaleString()} total spans
                </span>
                <div className="flex items-center gap-2">
                  <button
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-md bg-surface-2 border border-border-default text-text-secondary hover:bg-surface-3 hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150"
                    disabled={offset === 0}
                    onClick={() => setOffset(Math.max(0, offset - limit))}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-2.5 h-2.5">
                      <path d="M7 2L3 5l4 3" />
                    </svg>
                    Prev
                  </button>
                  <span className="text-xs text-text-tertiary tabular-nums">
                    {offset + 1}&ndash;{Math.min(offset + limit, data.total)}
                  </span>
                  <button
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-md bg-surface-2 border border-border-default text-text-secondary hover:bg-surface-3 hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150"
                    disabled={!data.has_more}
                    onClick={() => setOffset(offset + limit)}
                  >
                    Next
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-2.5 h-2.5">
                      <path d="M3 2l4 3-4 3" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
