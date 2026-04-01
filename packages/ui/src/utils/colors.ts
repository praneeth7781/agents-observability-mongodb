/** Span kind to color mapping for the waterfall timeline (dark theme). */
export const SPAN_KIND_COLORS: Record<string, { bg: string; text: string; bar: string }> = {
  LLM:       { bg: 'bg-blue-500/12',    text: 'text-blue-400',    bar: 'bg-gradient-to-r from-blue-500 to-blue-400' },
  CHAIN:     { bg: 'bg-slate-500/12',   text: 'text-slate-400',   bar: 'bg-gradient-to-r from-slate-500 to-slate-400' },
  TOOL:      { bg: 'bg-orange-500/12',  text: 'text-orange-400',  bar: 'bg-gradient-to-r from-orange-500 to-orange-400' },
  RETRIEVER: { bg: 'bg-purple-500/12',  text: 'text-purple-400',  bar: 'bg-gradient-to-r from-purple-500 to-purple-400' },
  EMBEDDING: { bg: 'bg-teal-500/12',    text: 'text-teal-400',    bar: 'bg-gradient-to-r from-teal-500 to-teal-400' },
  AGENT:     { bg: 'bg-emerald-500/12', text: 'text-emerald-400', bar: 'bg-gradient-to-r from-emerald-500 to-emerald-400' },
  RERANKER:  { bg: 'bg-indigo-500/12',  text: 'text-indigo-400',  bar: 'bg-gradient-to-r from-indigo-500 to-indigo-400' },
  GUARDRAIL: { bg: 'bg-red-500/12',     text: 'text-red-400',     bar: 'bg-gradient-to-r from-red-500 to-red-400' },
};

export function getSpanColors(kind: string) {
  return SPAN_KIND_COLORS[kind] ?? SPAN_KIND_COLORS.CHAIN;
}

/** Chat message role to color mapping (dark theme). */
export const ROLE_COLORS: Record<string, string> = {
  system:    'bg-slate-500/8 border-slate-500/20',
  user:      'bg-blue-500/8 border-blue-500/20',
  assistant: 'bg-emerald-500/8 border-emerald-500/20',
  tool:      'bg-orange-500/8 border-orange-500/20',
  function:  'bg-orange-500/8 border-orange-500/20',
};

/** Role label text colors. */
export const ROLE_TEXT_COLORS: Record<string, string> = {
  system:    'text-slate-400',
  user:      'text-blue-400',
  assistant: 'text-emerald-400',
  tool:      'text-orange-400',
  function:  'text-orange-400',
};
