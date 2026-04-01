import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './hooks/useTheme';
import { AppShell } from './components/layout/AppShell';
import { ProjectsPage } from './components/projects/ProjectsPage';
import { ProjectTabLayout } from './components/projects/ProjectTabLayout';
import { TraceListPage } from './components/trace-list/TraceListPage';
import { TraceDetailPage } from './components/trace-detail/TraceDetailPage';
import { SpanListPage } from './components/span-list/SpanListPage';
import { SettingsPage } from './components/settings/SettingsPage';


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<ProjectsPage />} />
              <Route path="/projects/:projectId" element={<ProjectTabLayout />}>
                <Route index element={<Navigate to="traces" replace />} />
                <Route path="traces" element={<TraceListPage />} />
                <Route path="spans" element={<SpanListPage />} />
              </Route>
              <Route path="/projects/:projectId/traces/:traceId" element={<TraceDetailPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
