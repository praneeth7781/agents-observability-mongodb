import { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useTraceDetail } from '../../api/traces';
import { WaterfallTimeline } from './WaterfallTimeline';
import { SpanDetailPanel } from '../span-detail/SpanDetailPanel';
import { formatDuration, formatTokens } from '../../utils/formatters';

function DetailSkeleton() {
  return (
    <div className="flex flex-col h-full animate-fade-in">
      <div className="flex items-center gap-4 px-5 py-3 border-b border-border-subtle">
        <div className="skeleton h-4 w-16" />
        <div className="skeleton h-4 w-32" />
        <div className="flex gap-3 ml-auto">
          <div className="skeleton h-4 w-16" />
          <div className="skeleton h-4 w-16" />
          <div className="skeleton h-4 w-16" />
        </div>
      </div>
      <div className="flex-1 p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 py-3 border-b border-border-subtle" style={{ animationDelay: `${i * 50}ms` }}>
            <div className="skeleton h-4 w-48" />
            <div className="skeleton h-5 flex-1" style={{ maxWidth: `${60 + Math.random() * 30}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TraceDetailPage() {
  const { projectId, traceId } = useParams<{ projectId: string; traceId: string }>();
  const navigate = useNavigate();
  const { data, isLoading, error } = useTraceDetail(traceId);
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);

  const selectedSpan = data?.spans.find((s) => s.span_id === selectedSpanId) ?? null;

  if (isLoading) {
    return <DetailSkeleton />;
  }
  if (error) {
    return (
      <div className="p-6 mx-4 mt-4 text-center bg-red-500/10 border border-red-500/20 rounded-lg animate-fade-in">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 mx-auto mb-2 text-red-400">
          <path d="M10 2L1.5 17h17L10 2z" />
          <path d="M10 8v4M10 14v.5" />
        </svg>
        <p className="text-sm text-red-300">Error: {(error as Error).message}</p>
      </div>
    );
  }
  if (!data) {
    return <div className="p-8 text-center text-text-tertiary">Trace not found</div>;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-4 px-5 py-3 border-b border-border-subtle bg-surface-1">
        <button
          className="flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary rounded-md hover:bg-surface-3 px-2 py-1 -ml-2 transition-colors duration-150"
          onClick={() => navigate(`/projects/${projectId}/traces`)}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
            <path d="M10 3L5 8l5 5" />
          </svg>
          Traces
        </button>
        <div className="h-4 w-px bg-border-default" />
        <span className="text-xs font-mono text-text-tertiary bg-surface-2 px-2 py-1 rounded-md">{traceId?.slice(0, 16)}...</span>
        <div className="flex gap-2 ml-auto">
          <span className="flex items-center gap-1.5 bg-surface-2 px-2.5 py-1 rounded-md text-xs text-text-secondary">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-text-tertiary">
              <path d="M2 5h10M2 9h10M5 2v10" />
            </svg>
            {data.span_count} spans
          </span>
          {data.total_latency_ms != null && (
            <span className="flex items-center gap-1.5 bg-surface-2 px-2.5 py-1 rounded-md text-xs text-text-secondary">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-text-tertiary">
                <circle cx="7" cy="7" r="5.5" />
                <path d="M7 4v3l2 1.5" />
              </svg>
              {formatDuration(data.total_latency_ms)}
            </span>
          )}
          {data.total_tokens != null && (
            <span className="flex items-center gap-1.5 bg-surface-2 px-2.5 py-1 rounded-md text-xs text-text-secondary">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-text-tertiary">
                <path d="M3 5h8M3 9h8M5 3v8M9 3v8" />
              </svg>
              {formatTokens(data.total_tokens)} tokens
            </span>
          )}
        </div>
      </div>

      {/* Main content: timeline + detail panel */}
      <div className="flex-1 flex overflow-hidden">
        <div className={`flex-1 overflow-hidden ${selectedSpan ? 'border-r border-border-default' : ''}`}>
          <WaterfallTimeline
            spans={data.spans}
            selectedSpanId={selectedSpanId}
            onSelectSpan={setSelectedSpanId}
          />
        </div>
        {selectedSpan && (
          <div className="w-[420px] shrink-0 animate-slide-in-right">
            <SpanDetailPanel
              span={selectedSpan}
              onClose={() => setSelectedSpanId(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
