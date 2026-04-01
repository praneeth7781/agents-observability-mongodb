import { useQuery } from '@tanstack/react-query';
import { fetchJSON } from './client';
import type { SpanListResponse } from './types';

export interface SpanListParams {
  project_id?: string;
  limit?: number;
  offset?: number;
  start_time_gte?: string;
  start_time_lte?: string;
  has_error?: boolean;
  span_kind?: string;
  session_id?: string;
}

export function useSpanList(params: SpanListParams = {}) {
  return useQuery({
    queryKey: ['spans', params],
    queryFn: () => {
      const queryParams: Record<string, string> = {};
      if (params.project_id) queryParams.project_id = params.project_id;
      if (params.limit) queryParams.limit = String(params.limit);
      if (params.offset) queryParams.offset = String(params.offset);
      if (params.start_time_gte) queryParams.start_time_gte = params.start_time_gte;
      if (params.start_time_lte) queryParams.start_time_lte = params.start_time_lte;
      if (params.has_error !== undefined) queryParams.has_error = String(params.has_error);
      if (params.span_kind) queryParams.span_kind = params.span_kind;
      if (params.session_id) queryParams.session_id = params.session_id;
      return fetchJSON<SpanListResponse>('/spans', queryParams);
    },
    staleTime: 30_000,
  });
}
