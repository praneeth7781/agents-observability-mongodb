import { useQuery } from '@tanstack/react-query';
import { fetchJSON } from './client';
import type { ProjectList } from './types';

export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: () => fetchJSON<ProjectList>('/projects'),
    staleTime: 30_000,
  });
}
