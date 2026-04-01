import { useParams, useLocation, useNavigate, Outlet } from 'react-router';

const TABS = [
  { label: 'Traces', path: 'traces' },
  { label: 'Spans', path: 'spans' },
] as const;

export function ProjectTabLayout() {
  const { projectId } = useParams<{ projectId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = TABS.find((t) => location.pathname.includes(`/${t.path}`))?.path ?? 'traces';

  return (
    <div className="flex flex-col h-full">
      {/* Project-level tab bar */}
      <div className="flex items-center gap-0 px-4 bg-surface-0 border-b border-border-default shrink-0">
        {TABS.map((tab) => (
          <button
            key={tab.path}
            className={`relative px-5 py-3 text-sm font-medium transition-colors duration-150 ${
              activeTab === tab.path
                ? 'text-text-primary'
                : 'text-text-tertiary hover:text-text-secondary'
            }`}
            onClick={() => navigate(`/projects/${projectId}/${tab.path}`)}
          >
            {tab.label}
            {activeTab === tab.path && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
}
