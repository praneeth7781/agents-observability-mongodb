import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchJSON, fetchMutate } from './client';
import type { ModelCostConfig, ModelCostConfigList } from './types';

export function useModelCosts() {
  return useQuery({
    queryKey: ['modelCosts'],
    queryFn: () => fetchJSON<ModelCostConfigList>('/settings/model-costs'),
  });
}

export function useSaveModelCost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: ModelCostConfig) =>
      fetchMutate<ModelCostConfig>('/settings/model-costs', 'PUT', config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modelCosts'] });
      queryClient.invalidateQueries({ queryKey: ['traceStats'] });
      queryClient.invalidateQueries({ queryKey: ['traces'] });
    },
  });
}

export function useDeleteModelCost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (modelName: string) =>
      fetchMutate(`/settings/model-costs/${encodeURIComponent(modelName)}`, 'DELETE'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['modelCosts'] });
      queryClient.invalidateQueries({ queryKey: ['traceStats'] });
      queryClient.invalidateQueries({ queryKey: ['traces'] });
    },
  });
}
