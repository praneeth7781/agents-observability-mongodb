import type { ScaleLinear } from 'd3-scale';
import type { FlatRow } from './SpanTreeBuilder';
import { getSpanBarLayout } from './TimelineScale';
import { getSpanColors } from '../../utils/colors';
import { formatDuration } from '../../utils/formatters';

interface SpanRowProps {
  row: FlatRow;
  scale: ScaleLinear<number, number>;
  isSelected: boolean;
  onSelect: (spanId: string) => void;
  onToggle: (spanId: string) => void;
  treeWidth: number;
}

export function SpanRow({ row, scale, isSelected, onSelect, onToggle, treeWidth }: SpanRowProps) {
  const { node, depth } = row;
  const { span } = node;
  const colors = getSpanColors(span.span_kind);
  const hasChildren = node.children.length > 0;

  const startMs = new Date(span.start_time).getTime();
  const endMs = new Date(span.end_time).getTime();
  const { left, width } = getSpanBarLayout(scale, startMs, endMs);

  return (
    <div
      className={`flex h-9 items-center border-b border-border-subtle cursor-pointer transition-colors duration-100 ${
        isSelected
          ? 'bg-accent/8 border-l-2 border-l-accent'
          : 'hover:bg-surface-2/40'
      }`}
      onClick={() => onSelect(span.span_id)}
    >
      {/* Tree label (left side) */}
      <div
        className="flex items-center shrink-0 overflow-hidden px-2"
        style={{ width: treeWidth, paddingLeft: depth * 20 + 8 }}
      >
        {hasChildren ? (
          <button
            className="w-4 h-4 flex items-center justify-center text-text-tertiary hover:text-text-primary mr-1 transition-colors duration-150"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(span.span_id);
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
              className={`w-3 h-3 transition-transform duration-150 ${node.isExpanded ? 'rotate-90' : ''}`}
            >
              <path d="M4.5 2.5l3.5 3.5-3.5 3.5" />
            </svg>
          </button>
        ) : (
          <span className="w-4 mr-1" />
        )}
        <span
          className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded ${colors.bg} ${colors.text} mr-1.5`}
        >
          {span.span_kind}
        </span>
        <span className="text-sm text-text-primary truncate" title={span.name}>
          {span.name}
        </span>
        {span.has_error && (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3 h-3 ml-1 text-red-400 shrink-0 animate-pulse">
            <circle cx="6" cy="6" r="4.5" />
            <path d="M6 4v2.5M6 8v.5" />
          </svg>
        )}
      </div>

      {/* Timeline bar (right side) */}
      <div className="flex-1 relative h-full">
        <div
          className={`absolute top-2 h-5 rounded-[3px] ${colors.bar} opacity-90 shadow-sm`}
          style={{ left: `${left}px`, width: `${Math.max(width, 2)}px` }}
        />
        <span
          className="absolute top-2 text-xs text-text-tertiary font-mono tabular-nums"
          style={{ left: `${left + width + 6}px` }}
        >
          {formatDuration(span.latency_ms)}
        </span>
      </div>
    </div>
  );
}
