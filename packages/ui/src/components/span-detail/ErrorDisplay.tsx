import type { SpanEvent } from '../../api/types';

interface ErrorDisplayProps {
  events: SpanEvent[];
  statusMessage?: string | null;
}

export function ErrorDisplay({ events, statusMessage }: ErrorDisplayProps) {
  const exceptionEvents = events.filter((e) => e.name === 'exception');

  if (exceptionEvents.length === 0 && !statusMessage) return null;

  return (
    <div className="mt-3">
      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-red-400 uppercase tracking-wider mb-2">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
          <path d="M2.1 13.4L7.1 3.4a1 1 0 0 1 1.8 0l5 10a1 1 0 0 1-.9 1.4H3a1 1 0 0 1-.9-1.4z" />
          <path d="M8 7v2.5M8 12v.5" />
        </svg>
        Errors
      </h4>
      {statusMessage && (
        <div className="bg-red-500/10 border border-red-500/25 rounded-lg p-3 mb-2 text-sm text-red-300">
          {statusMessage}
        </div>
      )}
      {exceptionEvents.map((evt, i) => {
        const exType = evt.attributes['exception.type'];
        const exMsg = evt.attributes['exception.message'];
        const exStack = evt.attributes['exception.stacktrace'];
        return (
          <div key={i} className="bg-red-500/10 border border-red-500/25 rounded-lg p-4 mb-2">
            <div className="font-mono text-sm font-bold text-red-400">
              {String(exType ?? 'Exception')}
            </div>
            <div className="text-sm text-red-300 mt-1.5">
              {String(exMsg ?? '')}
            </div>
            {exStack != null && (
              <details className="mt-2">
                <summary className="text-xs text-red-400/80 cursor-pointer hover:text-red-300 transition-colors duration-150">
                  Stack trace
                </summary>
                <pre className="text-[11px] mt-2 text-red-300/70 bg-red-500/5 rounded-md p-3 whitespace-pre-wrap overflow-x-auto border border-red-500/10">
                  {String(exStack)}
                </pre>
              </details>
            )}
          </div>
        );
      })}
    </div>
  );
}
