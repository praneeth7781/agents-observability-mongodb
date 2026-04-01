import type { Message } from '../../api/types';
import { ROLE_COLORS, ROLE_TEXT_COLORS } from '../../utils/colors';

interface ChatMessageViewProps {
  messages: Message[];
  title: string;
}

export function ChatMessageView({ messages, title }: ChatMessageViewProps) {
  if (!messages || messages.length === 0) return null;

  return (
    <div className="mt-3">
      <h4 className="text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-2">{title}</h4>
      <div className="space-y-2">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`rounded-lg border p-3 ${ROLE_COLORS[msg.role] ?? 'bg-surface-2 border-border-subtle'}`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-[10px] font-bold uppercase tracking-wider ${ROLE_TEXT_COLORS[msg.role] ?? 'text-text-tertiary'}`}>
                {msg.role}
              </span>
              {msg.name && (
                <span className="text-[10px] text-text-tertiary">({msg.name})</span>
              )}
            </div>
            {msg.content && (
              <pre className="text-sm whitespace-pre-wrap break-words font-sans text-text-primary leading-relaxed">
                {msg.content}
              </pre>
            )}
            {msg.tool_calls && msg.tool_calls.length > 0 && (
              <div className="mt-2 space-y-1.5">
                {msg.tool_calls.map((tc, j) => (
                  <div key={j} className="bg-surface-3/50 rounded-md p-2.5 border border-border-subtle">
                    <div className="text-xs font-mono font-semibold text-orange-400">
                      {tc.function?.name ?? 'unknown'}
                    </div>
                    {tc.id && (
                      <div className="text-[10px] text-text-tertiary mt-0.5">{tc.id}</div>
                    )}
                    {tc.function?.arguments && (
                      <pre className="text-[11px] mt-1.5 text-text-secondary whitespace-pre-wrap font-mono">
                        {formatJSON(tc.function.arguments)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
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
