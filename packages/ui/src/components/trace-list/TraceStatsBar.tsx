import type { TraceStats } from '../../api/types';
import { formatDuration } from '../../utils/formatters';

interface TraceStatsBarProps {
  stats: TraceStats | undefined;
  isLoading: boolean;
}

function formatCost(cost: number | null): string {
  if (cost == null) return '-';
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  if (cost < 1) return `$${cost.toFixed(3)}`;
  return `$${cost.toFixed(2)}`;
}

const STAT_ITEMS = [
  {
    key: 'total_traces' as const,
    label: 'Traces',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <path d="M3 3h10M6 8h7M6 13h7M3 7.5v1M3 12.5v1M3 5.5v2" />
      </svg>
    ),
    format: (stats: TraceStats) => stats.total_traces.toLocaleString(),
  },
  {
    key: 'total_cost' as const,
    label: 'Cost',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 4.5v7M10 6.5c-.5-1-2.5-1-3 0s.5 2 2 2.5 2.5 1.5 2 2.5-2.5 1-3 0" />
      </svg>
    ),
    format: (stats: TraceStats) => formatCost(stats.total_cost),
  },
  {
    key: 'latency_p50' as const,
    label: 'P50 Latency',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 5v3l2 1.5" />
      </svg>
    ),
    format: (stats: TraceStats) => stats.latency_p50 != null ? formatDuration(stats.latency_p50) : '-',
  },
  {
    key: 'latency_p99' as const,
    label: 'P99 Latency',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 5v3l2 1.5" />
      </svg>
    ),
    format: (stats: TraceStats) => stats.latency_p99 != null ? formatDuration(stats.latency_p99) : '-',
  },
];

export function TraceStatsBar({ stats, isLoading }: TraceStatsBarProps) {
  return (
    <div className="grid grid-cols-4 gap-3 px-4 py-3 border-b border-border-subtle">
      {STAT_ITEMS.map((item) => (
        <div
          key={item.key}
          className="flex items-center gap-3 bg-surface-2 rounded-lg px-4 py-3"
        >
          <div className="text-text-tertiary">{item.icon}</div>
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-text-tertiary uppercase tracking-wider">
              {item.label}
            </div>
            <div className="text-lg font-semibold text-text-primary tabular-nums leading-tight mt-0.5">
              {isLoading ? (
                <div className="skeleton h-5 w-16" />
              ) : stats ? (
                item.format(stats)
              ) : (
                '-'
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
