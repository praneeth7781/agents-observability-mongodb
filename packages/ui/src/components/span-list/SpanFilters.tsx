interface SpanFiltersProps {
  statusFilter: string;
  onStatusChange: (status: string) => void;
  kindFilter: string;
  onKindChange: (kind: string) => void;
  timeRange: string;
  onTimeRangeChange: (range: string) => void;
}

const TIME_RANGES = [
  { label: 'Last 1h', value: '1h' },
  { label: 'Last 6h', value: '6h' },
  { label: 'Last 24h', value: '24h' },
  { label: 'Last 7d', value: '7d' },
  { label: 'Last Month', value: 'all' },
];

const SPAN_KINDS = [
  { label: 'All Kinds', value: 'all' },
  { label: 'LLM', value: 'LLM' },
  { label: 'Chain', value: 'CHAIN' },
  { label: 'Tool', value: 'TOOL' },
  { label: 'Retriever', value: 'RETRIEVER' },
  { label: 'Embedding', value: 'EMBEDDING' },
  { label: 'Agent', value: 'AGENT' },
  { label: 'Reranker', value: 'RERANKER' },
  { label: 'Guardrail', value: 'GUARDRAIL' },
];

export function SpanFilters({
  statusFilter,
  onStatusChange,
  kindFilter,
  onKindChange,
  timeRange,
  onTimeRangeChange,
}: SpanFiltersProps) {
  return (
    <div className="border-b border-border-subtle bg-surface-1 shrink-0">
      {/* Top row: Status tabs and filters */}
      <div className="flex items-center justify-between px-4 border-b border-border-subtle">
        <div className="flex">
          {(['all', 'ok', 'error'] as const).map((s) => (
            <button
              key={s}
              className={`relative px-4 py-2.5 text-sm font-medium transition-colors duration-150 ${
                statusFilter === s
                  ? 'text-text-primary'
                  : 'text-text-tertiary hover:text-text-secondary'
              }`}
              onClick={() => onStatusChange(s)}
            >
              <span className="flex items-center gap-1.5">
                {s === 'ok' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                {s === 'error' && <span className="w-1.5 h-1.5 rounded-full bg-red-400" />}
                {s === 'all' ? 'All Spans' : s === 'ok' ? 'OK' : 'Errors'}
              </span>
              {statusFilter === s && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {/* Span kind selector */}
          <div className="relative">
            <select
              className="text-xs bg-surface-2 border border-border-default rounded-md px-3 py-1.5 pr-7 text-text-primary appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-accent/30 focus:border-accent/50 transition-all duration-200"
              value={kindFilter}
              onChange={(e) => onKindChange(e.target.value)}
            >
              {SPAN_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="w-2.5 h-2.5 absolute right-2 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none">
              <path d="M2 4l3 3 3-3" />
            </svg>
          </div>
          {/* Time range selector */}
          <div className="relative">
            <select
              className="text-xs bg-surface-2 border border-border-default rounded-md px-3 py-1.5 pr-7 text-text-primary appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-accent/30 focus:border-accent/50 transition-all duration-200"
              value={timeRange}
              onChange={(e) => onTimeRangeChange(e.target.value)}
            >
              {TIME_RANGES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="w-2.5 h-2.5 absolute right-2 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none">
              <path d="M2 4l3 3 3-3" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

export function getTimeRangeISO(range: string): string | undefined {
  if (range === 'all') return undefined;
  const now = Date.now();
  const ms: Record<string, number> = {
    '1h': 3600_000,
    '6h': 21600_000,
    '24h': 86400_000,
    '7d': 604800_000,
  };
  return new Date(now - (ms[range] ?? 86400_000)).toISOString();
}
