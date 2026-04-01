import { useNavigate } from 'react-router';
import { useProjects } from '../../api/projects';
import { formatRelativeTime } from '../../utils/formatters';

export function ProjectsPage() {
  const navigate = useNavigate();
  const { data, isLoading, error } = useProjects();

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-5 pb-4 border-b border-border-subtle">
        <h1 className="text-lg font-semibold text-text-primary">Projects</h1>
        <p className="text-xs text-text-tertiary mt-1">Select a project to view its traces.</p>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton h-36 rounded-lg" />
            ))}
          </div>
        )}

        {error && (
          <div className="p-6 text-center bg-red-500/10 border border-red-500/20 rounded-lg">
            <p className="text-sm text-red-300">Error loading projects: {(error as Error).message}</p>
          </div>
        )}

        {data && data.projects.length === 0 && (
          <div className="text-center py-16">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-12 h-12 mx-auto mb-4 text-text-tertiary">
              <rect x="6" y="10" width="36" height="28" rx="3" />
              <path d="M6 10l6-6h24l6 6" />
            </svg>
            <p className="text-lg font-medium text-text-secondary mb-2">No projects yet</p>
            <p className="text-sm text-text-tertiary">Run your instrumented LLM application or seed sample data to create projects.</p>
          </div>
        )}

        {data && data.projects.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.projects.map((project) => (
              <button
                key={project.project_id}
                onClick={() => navigate(`/projects/${project.project_id}/traces`)}
                className="text-left bg-surface-2 border border-border-subtle rounded-lg p-5 hover:border-accent/40 hover:bg-surface-3/50 transition-all duration-150 group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-md bg-accent/10 flex items-center justify-center">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-accent">
                        <rect x="2" y="4" width="12" height="10" rx="1.5" />
                        <path d="M2 4l2-2h8l2 2" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-text-primary group-hover:text-accent-hover transition-colors duration-150">
                        {project.name}
                      </h3>
                      {project.description && (
                        <p className="text-xs text-text-tertiary mt-0.5 line-clamp-1">{project.description}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs text-text-tertiary">
                  <div className="flex items-center gap-1.5">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                      <path d="M3 3h8M5 7h6M5 11h6M3 6.5v1M3 10.5v1" />
                    </svg>
                    {project.trace_count.toLocaleString()} traces
                  </div>
                  <div className="flex items-center gap-1.5">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                      <path d="M2 5h10M2 9h10M5 2v10" />
                    </svg>
                    {project.span_count.toLocaleString()} spans
                  </div>
                  {project.last_active && (
                    <div className="ml-auto">
                      {formatRelativeTime(project.last_active)}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
