import type { TokenCount } from '../../api/types';
import { formatTokens } from '../../utils/formatters';

interface TokenCountBadgeProps {
  tokenCount: TokenCount;
}

export function TokenCountBadge({ tokenCount }: TokenCountBadgeProps) {
  return (
    <div className="flex gap-4 text-xs">
      <div className="flex items-center gap-1.5">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="w-3 h-3 text-text-tertiary">
          <path d="M6 9V3M3.5 5.5L6 3l2.5 2.5" />
        </svg>
        <span className="text-text-tertiary">Prompt</span>
        <span className="font-medium font-mono tabular-nums text-text-secondary">{formatTokens(tokenCount.prompt)}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="w-3 h-3 text-text-tertiary">
          <path d="M6 3v6M3.5 6.5L6 9l2.5-2.5" />
        </svg>
        <span className="text-text-tertiary">Completion</span>
        <span className="font-medium font-mono tabular-nums text-text-secondary">{formatTokens(tokenCount.completion)}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-text-tertiary">Total</span>
        <span className="font-bold font-mono tabular-nums text-accent">{formatTokens(tokenCount.total)}</span>
      </div>
    </div>
  );
}
