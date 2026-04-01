import type { RetrievalData } from '../../api/types';

interface RetrievalDocTableProps {
  retrieval: RetrievalData;
}

export function RetrievalDocTable({ retrieval }: RetrievalDocTableProps) {
  if (!retrieval.documents || retrieval.documents.length === 0) return null;

  return (
    <div className="mt-3">
      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-2">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
          <ellipse cx="7" cy="4" rx="5" ry="2" />
          <path d="M2 4v3c0 1.1 2.2 2 5 2s5-.9 5-2V4" />
          <path d="M2 7v3c0 1.1 2.2 2 5 2s5-.9 5-2V7" />
        </svg>
        Retrieved Documents ({retrieval.documents.length})
      </h4>
      <div className="space-y-2">
        {retrieval.documents.map((doc, i) => (
          <div key={i} className="bg-purple-500/8 border border-purple-500/20 rounded-lg p-4">
            <div className="flex items-center gap-3 mb-1.5">
              {doc.id && (
                <span className="text-xs font-mono text-purple-400">{doc.id}</span>
              )}
              {doc.score != null && (
                <span className="text-xs font-medium text-purple-300 bg-purple-500/15 px-2 py-0.5 rounded-full">
                  Score: {doc.score.toFixed(3)}
                </span>
              )}
            </div>
            {doc.content && (
              <p className="text-sm text-text-secondary line-clamp-3 leading-relaxed">{doc.content}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
