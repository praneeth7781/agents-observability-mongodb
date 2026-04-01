import type { TraceListItem } from '../../api/types';
import { formatDuration, formatDateTime, formatTokens } from '../../utils/formatters';

interface TraceListTableProps {
  traces: TraceListItem[];
  onSelectTrace: (traceId: string) => void;
}

function StatusIcon({ hasError }: { hasError: boolean }) {
  if (hasError) {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" className="w-4 h-4 text-red-400">
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" className="w-4 h-4 text-emerald-400">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 8l2 2 3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TraceListTable({ traces, onSelectTrace }: TraceListTableProps) {
  if (traces.length === 0) {
    return (
      <div className="p-16 text-center animate-fade-in">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-12 h-12 mx-auto mb-4 text-text-tertiary">
          <circle cx="20" cy="20" r="14" />
          <path d="M30 30l12 12" />
          <path d="M15 20h10M20 15v10" />
        </svg>
        <p className="text-lg font-medium text-text-secondary mb-2">No traces found</p>
        <p className="text-sm text-text-tertiary">Run your instrumented LLM application or seed sample data to get started.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border-default text-left text-[11px] text-text-tertiary uppercase tracking-wider sticky top-0 bg-surface-2/70 backdrop-blur-sm z-10">
            <th className="pl-4 pr-2 py-2.5 font-medium w-10">status</th>
            <th className="px-3 py-2.5 font-medium w-20">kind</th>
            <th className="px-3 py-2.5 font-medium">name</th>
            <th className="px-3 py-2.5 font-medium">start time</th>
            <th className="px-3 py-2.5 font-medium">latency</th>
            <th className="px-3 py-2.5 font-medium">spans</th>
            <th className="px-3 py-2.5 font-medium">total tokens</th>
            <th className="px-3 py-2.5 font-medium">cost</th>
          </tr>
        </thead>
        <tbody>
          {traces.map((trace) => (
            <tr
              key={trace.trace_id}
              className="border-b border-border-subtle hover:bg-surface-2/40 cursor-pointer transition-colors duration-75"
              onClick={() => onSelectTrace(trace.trace_id)}
            >
              {/* Status icon */}
              <td className="pl-4 pr-2 py-2">
                <StatusIcon hasError={trace.has_error} />
              </td>
              {/* Kind badge (model) */}
              <td className="px-3 py-2">
                {trace.model_name ? (
                  <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded bg-blue-500/12 text-blue-400 truncate max-w-[100px]">
                    {trace.model_name.toLowerCase().includes('llm') || trace.model_name.toLowerCase().includes('chat') || trace.model_name.toLowerCase().includes('gpt') || trace.model_name.toLowerCase().includes('claude') ? 'llm' : 'chain'}
                  </span>
                ) : (
                  <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded bg-slate-500/12 text-slate-400">
                    chain
                  </span>
                )}
              </td>
              {/* Name (link style) */}
              <td className="px-3 py-2 max-w-[260px]">
                <span className="text-cyan-400 hover:text-cyan-300 truncate block font-medium">
                  {trace.root_span_name}
                </span>
              </td>
              {/* Start time (full datetime) */}
              <td className="px-3 py-2 text-text-tertiary text-xs whitespace-nowrap">
                {formatDateTime(trace.start_time)}
              </td>
              {/* Latency with icon */}
              <td className="px-3 py-2">
                <span className="inline-flex items-center gap-1 text-text-secondary text-xs whitespace-nowrap">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3 h-3 text-text-tertiary">
                    <circle cx="6" cy="6" r="4.5" />
                    <path d="M6 3.5v2.5l1.5 1" />
                  </svg>
                  {formatDuration(trace.latency_ms)}
                </span>
              </td>
              {/* Spans */}
              <td className="px-3 py-2 text-text-tertiary text-xs">
                {trace.span_count}
              </td>
              {/* Total tokens with icon */}
              <td className="px-3 py-2">
                <span className="inline-flex items-center gap-1 text-text-tertiary text-xs whitespace-nowrap">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3 h-3 text-text-tertiary">
                    <circle cx="6" cy="6" r="4.5" />
                    <circle cx="6" cy="6" r="1" fill="currentColor" />
                  </svg>
                  {formatTokens(trace.total_tokens)}
                </span>
              </td>
              {/* Cost */}
              <td className="px-3 py-2 text-text-tertiary text-xs font-mono">
                {trace.total_cost != null ? `$${trace.total_cost < 0.01 ? trace.total_cost.toFixed(4) : trace.total_cost.toFixed(3)}` : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
