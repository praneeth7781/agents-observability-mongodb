import { useState } from 'react';
import type { Span } from '../../api/types';
import { getSpanColors } from '../../utils/colors';
import { formatDuration, formatTime } from '../../utils/formatters';
import { ChatMessageView } from './ChatMessageView';
import { TokenCountBadge } from './TokenCountBadge';
import { ToolCallCard } from './ToolCallCard';
import { RetrievalDocTable } from './RetrievalDocTable';
import { ErrorDisplay } from './ErrorDisplay';
import { SpanAttributesTable } from './SpanAttributesTable';

interface SpanDetailPanelProps {
  span: Span;
  onClose: () => void;
}

type Tab = 'info' | 'attributes';

export function SpanDetailPanel({ span, onClose }: SpanDetailPanelProps) {
  const colors = getSpanColors(span.span_kind);
  const [activeTab, setActiveTab] = useState<Tab>('info');

  return (
    <div className="h-full flex flex-col bg-surface-1 border-l border-border-default">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle bg-surface-2/50">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded ${colors.bg} ${colors.text}`}>
            {span.span_kind}
          </span>
          <span className="font-medium text-sm text-text-primary truncate">{span.name}</span>
        </div>
        <button
          className="w-7 h-7 flex items-center justify-center rounded-md text-text-tertiary hover:text-text-primary hover:bg-surface-3 transition-all duration-150"
          onClick={onClose}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="w-4 h-4">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>

      {/* Tabs */}
      <div className="px-4 pt-3 pb-0">
        <div className="bg-surface-2 rounded-lg p-1 flex gap-1">
          {(['info', 'attributes'] as const).map((tab) => (
            <button
              key={tab}
              className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ${
                activeTab === tab
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface-3'
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {tab === 'info' ? 'Info' : 'Attributes'}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {activeTab === 'info' && <InfoTab span={span} />}
        {activeTab === 'attributes' && <SpanAttributesTable span={span} />}
      </div>
    </div>
  );
}

function InfoTab({ span }: { span: Span }) {
  return (
    <>
      {/* Basic info */}
      <div className="bg-surface-2 rounded-lg p-3 grid grid-cols-2 gap-3">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-text-tertiary font-medium">Duration</span>
          <div className="text-sm font-medium text-text-primary mt-0.5">{formatDuration(span.latency_ms)}</div>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-text-tertiary font-medium">Status</span>
          <div className={`text-sm font-medium mt-0.5 flex items-center gap-1.5 ${span.has_error ? 'text-red-400' : 'text-emerald-400'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${span.has_error ? 'bg-red-400' : 'bg-emerald-400'}`} />
            {span.status_code}
          </div>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-text-tertiary font-medium">Start</span>
          <div className="text-sm font-medium text-text-primary mt-0.5">{formatTime(span.start_time)}</div>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-text-tertiary font-medium">Span ID</span>
          <div className="text-sm font-mono text-text-secondary mt-0.5">{span.span_id.slice(0, 8)}...</div>
        </div>
        {span.llm?.model_name && (
          <div className="col-span-2">
            <span className="text-[10px] uppercase tracking-wider text-text-tertiary font-medium">Model</span>
            <div className="text-sm font-medium text-text-primary mt-0.5">{span.llm.model_name}</div>
          </div>
        )}
      </div>

      {/* Token counts */}
      {span.llm?.token_count && (
        <div className="mt-3 p-3 bg-surface-2 rounded-lg">
          <TokenCountBadge tokenCount={span.llm.token_count} />
        </div>
      )}

      {/* Error display */}
      {span.has_error && (
        <ErrorDisplay events={span.events} statusMessage={span.status_message} />
      )}

      {/* LLM Messages */}
      {span.llm?.input_messages && (
        <ChatMessageView messages={span.llm.input_messages} title="Input Messages" />
      )}
      {span.llm?.output_messages && (
        <ChatMessageView messages={span.llm.output_messages} title="Output Messages" />
      )}

      {/* Tool details */}
      {span.span_kind === 'TOOL' && <ToolCallCard span={span} />}

      {/* Retrieval documents */}
      {span.retrieval && <RetrievalDocTable retrieval={span.retrieval} />}

      {/* I/O for non-LLM spans */}
      {!span.llm && (span.input?.value || span.output?.value) && (
        <div className="mt-3">
          {span.input?.value && (
            <div className="mb-3">
              <h4 className="text-[10px] font-semibold text-text-tertiary uppercase tracking-wider mb-1.5">Input</h4>
              <pre className="text-sm bg-surface-2 rounded-lg p-3 whitespace-pre-wrap break-words max-h-48 overflow-y-auto font-mono text-text-secondary border border-border-subtle">
                {span.input.value}
              </pre>
            </div>
          )}
          {span.output?.value && (
            <div>
              <h4 className="text-[10px] font-semibold text-text-tertiary uppercase tracking-wider mb-1.5">Output</h4>
              <pre className="text-sm bg-surface-2 rounded-lg p-3 whitespace-pre-wrap break-words max-h-48 overflow-y-auto font-mono text-text-secondary border border-border-subtle">
                {span.output.value}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Tags and metadata */}
      {span.tags && span.tags.length > 0 && (
        <div className="mt-3">
          <h4 className="text-[10px] font-semibold text-text-tertiary uppercase tracking-wider mb-1.5">Tags</h4>
          <div className="flex flex-wrap gap-1.5">
            {span.tags.map((tag) => (
              <span key={tag} className="text-xs bg-accent/10 text-accent-hover px-2 py-0.5 rounded-md border border-accent/20">
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
