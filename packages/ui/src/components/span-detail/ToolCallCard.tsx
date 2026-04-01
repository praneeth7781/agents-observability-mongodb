import type { Span } from '../../api/types';

interface ToolCallCardProps {
  span: Span;
}

export function ToolCallCard({ span }: ToolCallCardProps) {
  if (!span.tool) return null;

  return (
    <div className="mt-3">
      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-2">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
          <path d="M8.5 5.5l-3-3-3 3 3 3zM5.5 8.5l3 3 3-3-3-3z" />
        </svg>
        Tool
      </h4>
      <div className="bg-orange-500/8 border border-orange-500/20 rounded-lg p-4">
        <div className="font-mono font-bold text-orange-400 text-sm">
          {span.tool.name}
        </div>
        {span.tool.description && (
          <div className="text-xs text-text-tertiary mt-1">{span.tool.description}</div>
        )}
        {span.input?.value && (
          <div className="mt-3">
            <div className="text-[10px] font-medium text-text-tertiary uppercase tracking-wider mb-1">Input</div>
            <pre className="text-[11px] bg-surface-2 rounded-md p-3 whitespace-pre-wrap break-words font-mono text-text-secondary border border-border-subtle">
              {formatJSON(span.input.value)}
            </pre>
          </div>
        )}
        {span.output?.value && (
          <div className="mt-3">
            <div className="text-[10px] font-medium text-text-tertiary uppercase tracking-wider mb-1">Output</div>
            <pre className="text-[11px] bg-surface-2 rounded-md p-3 whitespace-pre-wrap break-words font-mono text-text-secondary border border-border-subtle">
              {formatJSON(span.output.value)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

function formatJSON(str: string): string {
  try {
    return JSON.stringify(JSON.parse(str), null, 2);
  } catch {
    return str;
  }
}
