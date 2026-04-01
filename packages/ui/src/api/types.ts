export interface TokenCount {
  prompt?: number | null;
  completion?: number | null;
  total?: number | null;
  prompt_details?: Record<string, number> | null;
  completion_details?: Record<string, number> | null;
}

export interface ToolCallFunction {
  name: string;
  arguments?: string | null;
}

export interface ToolCall {
  id?: string | null;
  function?: ToolCallFunction | null;
}

export interface Message {
  role: string;
  content?: string | null;
  name?: string | null;
  tool_calls?: ToolCall[] | null;
}

export interface LLMData {
  model_name?: string | null;
  system?: string | null;
  provider?: string | null;
  invocation_parameters?: string | null;
  input_messages?: Message[] | null;
  output_messages?: Message[] | null;
  token_count?: TokenCount | null;
  cost?: { prompt?: number; completion?: number; total?: number } | null;
  tools?: Record<string, unknown>[] | null;
}

export interface RetrievalDocument {
  id?: string | null;
  content?: string | null;
  score?: number | null;
  metadata?: string | Record<string, unknown> | null;
}

export interface RetrievalData {
  documents?: RetrievalDocument[] | null;
}

export interface ToolData {
  name?: string | null;
  description?: string | null;
  parameters?: string | null;
}

export interface IOData {
  value?: string | null;
  mime_type?: string | null;
}

export interface SpanEvent {
  name: string;
  timestamp?: string | null;
  attributes: Record<string, unknown>;
}

export interface Span {
  trace_id: string;
  span_id: string;
  parent_span_id?: string | null;
  name: string;
  span_kind: string;
  start_time: string;
  end_time: string;
  latency_ms: number;
  status_code: string;
  status_message?: string | null;
  input?: IOData | null;
  output?: IOData | null;
  llm?: LLMData | null;
  retrieval?: RetrievalData | null;
  embedding?: Record<string, unknown> | null;
  tool?: ToolData | null;
  session_id?: string | null;
  user_id?: string | null;
  metadata?: Record<string, unknown> | string | null;
  tags?: string[] | null;
  events: SpanEvent[];
  resource: Record<string, unknown>;
  is_root: boolean;
  has_error: boolean;
}

export interface TraceListItem {
  trace_id: string;
  root_span_name: string;
  start_time: string;
  end_time: string;
  latency_ms: number;
  span_count: number;
  total_tokens?: number | null;
  model_name?: string | null;
  total_cost?: number | null;
  has_error: boolean;
  session_id?: string | null;
  status_code: string;
}

export interface TraceListResponse {
  traces: TraceListItem[];
  total: number;
  has_more: boolean;
  next_cursor?: string | null;
}

export interface TraceDetailResponse {
  trace_id: string;
  spans: Span[];
  total_latency_ms?: number | null;
  total_tokens?: number | null;
  span_count: number;
}

export interface SpanListItem {
  trace_id: string;
  span_id: string;
  parent_span_id?: string | null;
  name: string;
  span_kind: string;
  start_time: string;
  end_time: string;
  latency_ms: number;
  status_code: string;
  has_error: boolean;
  is_root: boolean;
  llm?: LLMData | null;
  session_id?: string | null;
}

export interface SpanListResponse {
  spans: SpanListItem[];
  total: number;
  has_more: boolean;
}

export interface Project {
  project_id: string;
  name: string;
  description?: string | null;
  span_count: number;
  trace_count: number;
  last_active?: string | null;
}

export interface ProjectList {
  projects: Project[];
}

export interface ModelCostConfig {
  model_name: string;
  match_type: 'exact' | 'regex';
  input_cost_per_token: number;
  output_cost_per_token: number;
}

export interface ModelCostConfigList {
  configs: ModelCostConfig[];
}

export interface TraceStats {
  total_traces: number;
  total_cost: number | null;
  latency_p50: number | null;
  latency_p99: number | null;
}