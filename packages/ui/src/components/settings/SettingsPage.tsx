import { useState } from 'react';
import { ModelCostsTab } from './ModelCostsTab';

type SettingsTab = 'model-costs';

const TABS: { key: SettingsTab; label: string }[] = [
  { key: 'model-costs', label: 'Model Costs' },
];

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('model-costs');

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 pt-5 pb-0 border-b border-border-subtle">
        <h1 className="text-lg font-semibold text-text-primary mb-4">Settings</h1>
        <div className="flex">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              className={`relative px-4 py-2.5 text-sm font-medium transition-colors duration-150 ${
                activeTab === tab.key
                  ? 'text-text-primary'
                  : 'text-text-tertiary hover:text-text-secondary'
              }`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
              {activeTab === tab.key && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'model-costs' && <ModelCostsTab />}
      </div>
    </div>
  );
}
