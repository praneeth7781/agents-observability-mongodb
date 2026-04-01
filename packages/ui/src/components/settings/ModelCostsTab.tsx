import { useState } from 'react';
import { useModelCosts, useSaveModelCost, useDeleteModelCost } from '../../api/settings';
import type { ModelCostConfig } from '../../api/types';

export function ModelCostsTab() {
  const { data, isLoading } = useModelCosts();
  const saveMutation = useSaveModelCost();
  const deleteMutation = useDeleteModelCost();

  const [formData, setFormData] = useState({
    model_name: '',
    match_type: 'exact' as 'exact' | 'regex',
    input_cost_per_token: '',
    output_cost_per_token: '',
  });
  const [editingModel, setEditingModel] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.model_name.trim()) return;

    saveMutation.mutate({
      model_name: formData.model_name.trim(),
      match_type: formData.match_type,
      input_cost_per_token: parseFloat(formData.input_cost_per_token) || 0,
      output_cost_per_token: parseFloat(formData.output_cost_per_token) || 0,
    });
    setFormData({ model_name: '', match_type: 'exact', input_cost_per_token: '', output_cost_per_token: '' });
    setEditingModel(null);
  };

  const handleEdit = (config: ModelCostConfig) => {
    setEditingModel(config.model_name);
    setFormData({
      model_name: config.model_name,
      match_type: config.match_type,
      input_cost_per_token: String(config.input_cost_per_token),
      output_cost_per_token: String(config.output_cost_per_token),
    });
  };

  const handleCancelEdit = () => {
    setEditingModel(null);
    setFormData({ model_name: '', match_type: 'exact', input_cost_per_token: '', output_cost_per_token: '' });
  };

  const configs = data?.configs ?? [];

  return (
    <div>
      <div className="mb-6">
        <h3 className="text-sm font-medium text-text-primary mb-1">Model Cost Configuration</h3>
        <p className="text-xs text-text-tertiary">
          Set the cost per token for each model. Costs are calculated from token counts recorded in spans.
        </p>
      </div>

      {/* Add / Edit form */}
      <form onSubmit={handleSubmit} className="bg-surface-2 rounded-lg p-4 mb-6 border border-border-subtle">
        <div className="text-xs font-medium text-text-secondary mb-3">
          {editingModel ? `Editing: ${editingModel}` : 'Add Model'}
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr_1fr] gap-3">
          <div>
            <label className="block text-[10px] font-medium text-text-tertiary uppercase tracking-wider mb-1">
              {formData.match_type === 'regex' ? 'Regex Pattern' : 'Model Name'}
            </label>
            <input
              type="text"
              placeholder={formData.match_type === 'regex' ? 'e.g. gpt-4.*' : 'e.g. gpt-4o'}
              value={formData.model_name}
              onChange={(e) => setFormData({ ...formData, model_name: e.target.value })}
              disabled={editingModel !== null}
              className={`w-full text-sm bg-surface-0 border border-border-default rounded-md px-3 py-2 text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-1 focus:ring-accent/30 disabled:opacity-50 ${formData.match_type === 'regex' ? 'font-mono' : ''}`}
            />
          </div>
          <div>
            <label className="block text-[10px] font-medium text-text-tertiary uppercase tracking-wider mb-1">
              Match Type
            </label>
            <select
              value={formData.match_type}
              onChange={(e) => setFormData({ ...formData, match_type: e.target.value as 'exact' | 'regex' })}
              disabled={editingModel !== null}
              className="text-sm bg-surface-0 border border-border-default rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-1 focus:ring-accent/30 disabled:opacity-50"
            >
              <option value="exact">Exact</option>
              <option value="regex">Regex</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-medium text-text-tertiary uppercase tracking-wider mb-1">
              Input Cost / Token
            </label>
            <input
              type="text"
              placeholder="e.g. 0.0000025"
              value={formData.input_cost_per_token}
              onChange={(e) => setFormData({ ...formData, input_cost_per_token: e.target.value })}
              className="w-full text-sm bg-surface-0 border border-border-default rounded-md px-3 py-2 text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-1 focus:ring-accent/30 font-mono"
            />
          </div>
          <div>
            <label className="block text-[10px] font-medium text-text-tertiary uppercase tracking-wider mb-1">
              Output Cost / Token
            </label>
            <input
              type="text"
              placeholder="e.g. 0.00001"
              value={formData.output_cost_per_token}
              onChange={(e) => setFormData({ ...formData, output_cost_per_token: e.target.value })}
              className="w-full text-sm bg-surface-0 border border-border-default rounded-md px-3 py-2 text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-1 focus:ring-accent/30 font-mono"
            />
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <button
            type="submit"
            disabled={saveMutation.isPending || !formData.model_name.trim()}
            className="text-xs px-4 py-2 rounded-md bg-accent text-white hover:bg-accent-hover disabled:opacity-50 transition-colors duration-150"
          >
            {saveMutation.isPending ? 'Saving...' : editingModel ? 'Update' : 'Add Model'}
          </button>
          {editingModel && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="text-xs px-4 py-2 rounded-md bg-surface-3 text-text-secondary hover:text-text-primary transition-colors duration-150"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-12 rounded-lg" />
          ))}
        </div>
      ) : configs.length === 0 ? (
        <div className="text-center py-12 text-text-tertiary">
          <p className="text-sm">No model costs configured yet.</p>
          <p className="text-xs mt-1">Add a model above to start calculating costs.</p>
        </div>
      ) : (
        <div className="border border-border-subtle rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-2/50 text-[10px] text-text-tertiary uppercase tracking-wider">
                <th className="text-left px-4 py-2.5 font-medium">Model</th>
                <th className="text-left px-4 py-2.5 font-medium">Match</th>
                <th className="text-left px-4 py-2.5 font-medium">Input Cost / Token</th>
                <th className="text-left px-4 py-2.5 font-medium">Output Cost / Token</th>
                <th className="text-right px-4 py-2.5 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {configs.map((config) => (
                <tr key={config.model_name} className="border-t border-border-subtle hover:bg-surface-2/30 transition-colors duration-100">
                  <td className="px-4 py-3 font-medium text-text-primary">
                    <span className={`text-xs bg-accent/10 text-accent-hover px-2 py-0.5 rounded-md border border-accent/20 ${config.match_type === 'regex' ? 'font-mono' : ''}`}>
                      {config.match_type === 'regex' ? `/${config.model_name}/` : config.model_name}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded ${config.match_type === 'regex' ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20' : 'bg-surface-3 text-text-tertiary'}`}>
                      {config.match_type}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-text-secondary text-xs">
                    ${config.input_cost_per_token}
                  </td>
                  <td className="px-4 py-3 font-mono text-text-secondary text-xs">
                    ${config.output_cost_per_token}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex gap-1 justify-end">
                      <button
                        onClick={() => handleEdit(config)}
                        className="text-xs px-2 py-1 rounded text-text-tertiary hover:text-text-primary hover:bg-surface-3 transition-colors duration-150"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteMutation.mutate(config.model_name)}
                        disabled={deleteMutation.isPending}
                        className="text-xs px-2 py-1 rounded text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-colors duration-150"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
