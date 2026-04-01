import { useState } from 'react';
import type { Span } from '../../api/types';

interface SpanAttributesTableProps {
  span: Span;
}

/**
 * Flatten a nested object into dot-notation key-value pairs,
 * similar to how Phoenix displays span attributes.
 */
function flattenObject(obj: unknown, prefix = ''): [string, string][] {
  const entries: [string, string][] = [];

  if (obj == null) return entries;

  if (Array.isArray(obj)) {
    obj.forEach((item, i) => {
      const key = prefix ? `${prefix}.${i}` : String(i);
      if (item != null && typeof item === 'object') {
        entries.push(...flattenObject(item, key));
      } else {
        entries.push([key, formatValue(item)]);
      }
    });
    return entries;
  }

  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (v != null && typeof v === 'object' && !Array.isArray(v)) {
        entries.push(...flattenObject(v, key));
      } else if (Array.isArray(v)) {
        entries.push(...flattenObject(v, key));
      } else {
        entries.push([key, formatValue(v)]);
      }
    }
  }

  return entries;
}

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'string') return v;
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return String(v);
  return JSON.stringify(v);
}

/** Build the full attribute map from a span, grouped by category. */
function getSpanAttributes(span: Span): Map<string, [string, string][]> {
  const groups = new Map<string, [string, string][]>();

  // Core span attributes
  const core: [string, string][] = [
    ['span_kind', span.span_kind],
    ['name', span.name],
    ['trace_id', span.trace_id],
    ['span_id', span.span_id],
    ['status_code', span.status_code],
    ['is_root', String(span.is_root)],
    ['latency_ms', String(span.latency_ms)],
    ['start_time', span.start_time],
    ['end_time', span.end_time],
  ];
  if (span.parent_span_id) core.push(['parent_span_id', span.parent_span_id]);
  if (span.status_message) core.push(['status_message', span.status_message]);
  if (span.session_id) core.push(['session_id', span.session_id]);
  if (span.user_id) core.push(['user_id', span.user_id]);
  groups.set('Span', core);

  // Input/Output
  if (span.input || span.output) {
    const io: [string, string][] = [];
    if (span.input?.value) io.push(['input.value', span.input.value]);
    if (span.input?.mime_type) io.push(['input.mime_type', span.input.mime_type]);
    if (span.output?.value) io.push(['output.value', span.output.value]);
    if (span.output?.mime_type) io.push(['output.mime_type', span.output.mime_type]);
    if (io.length > 0) groups.set('Input / Output', io);
  }

  // LLM attributes
  if (span.llm) {
    const llm = flattenObject(span.llm, 'llm');
    if (llm.length > 0) groups.set('LLM', llm);
  }

  // Tool attributes
  if (span.tool) {
    const tool = flattenObject(span.tool, 'tool');
    if (tool.length > 0) groups.set('Tool', tool);
  }

  // Retrieval attributes
  if (span.retrieval) {
    const ret = flattenObject(span.retrieval, 'retrieval');
    if (ret.length > 0) groups.set('Retrieval', ret);
  }

  // Embedding attributes
  if (span.embedding) {
    const emb = flattenObject(span.embedding, 'embedding');
    if (emb.length > 0) groups.set('Embedding', emb);
  }

  // Metadata
  if (span.metadata) {
    const meta = typeof span.metadata === 'string'
      ? [['metadata', span.metadata] as [string, string]]
      : flattenObject(span.metadata, 'metadata');
    if (meta.length > 0) groups.set('Metadata', meta);
  }

  // Tags
  if (span.tags && span.tags.length > 0) {
    groups.set('Tags', span.tags.map((t, i) => [`tags.${i}`, t]));
  }

  // Resource
  if (span.resource && Object.keys(span.resource).length > 0) {
    const res = flattenObject(span.resource, 'resource');
    if (res.length > 0) groups.set('Resource', res);
  }

  // Events
  if (span.events && span.events.length > 0) {
    const evts = flattenObject(span.events, 'events');
    if (evts.length > 0) groups.set('Events', evts);
  }

  return groups;
}

export function SpanAttributesTable({ span }: SpanAttributesTableProps) {
  const groups = getSpanAttributes(span);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const toggle = (group: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  return (
    <div className="space-y-1">
      {Array.from(groups.entries()).map(([groupName, entries]) => (
        <div key={groupName}>
          <button
            className="flex items-center gap-1 w-full text-left text-xs font-semibold text-text-tertiary uppercase tracking-wider py-2 hover:text-text-secondary transition-colors duration-150"
            onClick={() => toggle(groupName)}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
              className={`w-3 h-3 text-text-tertiary transition-transform duration-150 ${collapsed.has(groupName) ? '' : 'rotate-90'}`}
            >
              <path d="M4.5 2.5l3.5 3.5-3.5 3.5" />
            </svg>
            {groupName}
            <span className="text-[10px] text-text-tertiary bg-surface-3 px-1.5 py-0.5 rounded-full ml-2 font-normal">
              {entries.length}
            </span>
          </button>
          {!collapsed.has(groupName) && (
            <table className="w-full text-xs mb-2">
              <tbody>
                {entries.map(([key, value]) => (
                  <tr key={key} className="border-b border-border-subtle hover:bg-surface-2/30 transition-colors duration-100">
                    <td className="py-1.5 pr-3 text-text-tertiary font-mono text-[11px] whitespace-nowrap align-top w-[40%]">
                      {key}
                    </td>
                    <td className="py-1.5 text-text-secondary break-all font-mono text-[11px] align-top">
                      <TruncatedValue value={value} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
    </div>
  );
}

function TruncatedValue({ value }: { value: string }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = value.length > 200;

  if (!isLong) return <>{value}</>;

  return (
    <div>
      <span>{expanded ? value : value.slice(0, 200) + '...'}</span>
      <button
        className="ml-1 text-accent hover:text-accent-hover text-[11px] font-medium transition-colors duration-150"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? 'less' : 'more'}
      </button>
    </div>
  );
}
