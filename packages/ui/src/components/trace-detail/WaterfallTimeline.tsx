import { useMemo, useRef, useState, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Span } from '../../api/types';
import { buildSpanTree, flattenTree, toggleNode, type TreeNode } from './SpanTreeBuilder';
import { createTimelineScale } from './TimelineScale';
import { SpanRow } from './SpanRow';

interface WaterfallTimelineProps {
  spans: Span[];
  selectedSpanId: string | null;
  onSelectSpan: (spanId: string) => void;
}

const TREE_WIDTH = 350;
const ROW_HEIGHT = 36;
const TIMELINE_RIGHT_PAD = 80;

export function WaterfallTimeline({ spans, selectedSpanId, onSelectSpan }: WaterfallTimelineProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const [roots, setRoots] = useState<TreeNode[]>(() => buildSpanTree(spans));

  // Rebuild tree when spans change
  useMemo(() => {
    setRoots(buildSpanTree(spans));
  }, [spans]);

  const rows = useMemo(() => flattenTree(roots), [roots]);

  // Compute timeline scale from trace time bounds
  const { scale } = useMemo(() => {
    if (spans.length === 0) return { scale: null, timelineWidth: 0 };
    const times = spans.flatMap((s) => [
      new Date(s.start_time).getTime(),
      new Date(s.end_time).getTime(),
    ]);
    const minTime = Math.min(...times);
    const maxTime = Math.max(...times);
    const containerWidth = (timelineRef.current?.clientWidth ?? 600) - TIMELINE_RIGHT_PAD;
    const s = createTimelineScale({
      traceStartMs: minTime,
      traceEndMs: maxTime,
      widthPx: Math.max(containerWidth, 200),
    });
    return { scale: s, timelineWidth: containerWidth };
  }, [spans, timelineRef.current?.clientWidth]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  });

  const handleToggle = useCallback(
    (spanId: string) => {
      setRoots((prev) => toggleNode(prev, spanId));
    },
    []
  );

  if (!scale || spans.length === 0) {
    return (
      <div className="p-8 text-center text-text-tertiary animate-fade-in">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 mx-auto mb-2 text-text-tertiary">
          <path d="M3 6h18M3 12h12M3 18h6" />
        </svg>
        No spans to display
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-surface-1">
      {/* Header */}
      <div className="flex border-b border-border-default bg-surface-2/50 text-[11px] font-medium text-text-tertiary uppercase tracking-wider">
        <div className="shrink-0 px-4 py-2.5" style={{ width: TREE_WIDTH }}>
          Span
        </div>
        <div className="flex-1 px-4 py-2.5" ref={timelineRef}>
          Timeline
        </div>
      </div>

      {/* Virtualized rows */}
      <div ref={parentRef} className="flex-1 overflow-auto">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const row = rows[virtualRow.index];
            return (
              <div
                key={row.node.span.span_id}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: ROW_HEIGHT,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <SpanRow
                  row={row}
                  scale={scale}
                  isSelected={selectedSpanId === row.node.span.span_id}
                  onSelect={onSelectSpan}
                  onToggle={handleToggle}
                  treeWidth={TREE_WIDTH}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
