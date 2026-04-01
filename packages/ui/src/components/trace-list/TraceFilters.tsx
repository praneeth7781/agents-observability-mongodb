interface TraceFiltersProps {
  statusFilter: string;
  onStatusChange: (status: string) => void;
  timeRange: string;
  onTimeRangeChange: (range: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

const TIME_RANGES = [
  { label: 'Last 1h', value: '1h' },
  { label: 'Last 6h', value: '6h' },
  { label: 'Last 24h', value: '24h' },
  { label: 'Last 7d', value: '7d' },
  { label: 'Last Month', value: 'all' },
];

export function TraceFilters({
  statusFilter,
  onStatusChange,
  timeRange,
  onTimeRangeChange,
  searchQuery,
  onSearchChange,
}: TraceFiltersProps) {
  return (
    <div className="border-b border-border-subtle bg-surface-1 shrink-0">
      {/* Top row: Tabs and time range */}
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
                {s === 'all' ? 'All Traces' : s === 'ok' ? 'OK' : 'Errors'}
              </span>
              {statusFilter === s && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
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

      {/* Search / filter bar */}
      <div className="flex items-center gap-2 px-4 py-2">
        <div className="flex-1 relative">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5L14 14" />
          </svg>
          <input
            type="text"
            placeholder='Search text or query: metadata.env == "production"'
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full text-sm bg-surface-0 border border-border-default rounded-md pl-9 pr-3 py-2 text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-1 focus:ring-accent/30 focus:border-accent/50 transition-all duration-200"
          />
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
