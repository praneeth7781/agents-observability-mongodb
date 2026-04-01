import { useQuery } from '@tanstack/react-query';
import { fetchJSON } from './client';
import type { TraceListResponse, TraceDetailResponse, TraceStats } from './types';

export interface TraceListParams {
  project_id?: string;
  limit?: number;
  offset?: number;
  start_time_gte?: string;
  start_time_lte?: string;
  has_error?: boolean;
  session_id?: string;
  search?: string;
}

export function useTraceList(params: TraceListParams = {}) {
  return useQuery({
    queryKey: ['traces', params],
    queryFn: () => {
      const queryParams: Record<string, string> = {};
      if (params.project_id) queryParams.project_id = params.project_id;
      if (params.limit) queryParams.limit = String(params.limit);
      if (params.offset) queryParams.offset = String(params.offset);
      if (params.start_time_gte) queryParams.start_time_gte = params.start_time_gte;
      if (params.start_time_lte) queryParams.start_time_lte = params.start_time_lte;
      if (params.has_error !== undefined) queryParams.has_error = String(params.has_error);
      if (params.session_id) queryParams.session_id = params.session_id;
      if (params.search) queryParams.search = params.search;
      return fetchJSON<TraceListResponse>('/traces', queryParams);
    },
    staleTime: 30_000,
  });
}

export function useTraceStats(params: Omit<TraceListParams, 'limit' | 'offset'> = {}) {
  return useQuery({
    queryKey: ['traceStats', params],
    queryFn: () => {
      const queryParams: Record<string, string> = {};
      if (params.project_id) queryParams.project_id = params.project_id;
      if (params.start_time_gte) queryParams.start_time_gte = params.start_time_gte;
      if (params.start_time_lte) queryParams.start_time_lte = params.start_time_lte;
      if (params.has_error !== undefined) queryParams.has_error = String(params.has_error);
      if (params.session_id) queryParams.session_id = params.session_id;
      if (params.search) queryParams.search = params.search;
      return fetchJSON<TraceStats>('/traces/stats', queryParams);
    },
    staleTime: 30_000,
  });
}

export function useTraceDetail(traceId: string | undefined) {
  return useQuery({
    queryKey: ['trace', traceId],
    queryFn: () => fetchJSON<TraceDetailResponse>(`/traces/${traceId}`),
    enabled: !!traceId,
    staleTime: 60_000,
  });
}
