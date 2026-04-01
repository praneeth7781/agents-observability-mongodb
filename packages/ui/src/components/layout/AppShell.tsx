import { Outlet, Link, useLocation } from 'react-router';
import { useTheme } from '../../hooks/useTheme';

const NAV_ITEMS = [
  {
    label: 'Projects',
    path: '/',
    exact: true,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" className="w-4 h-4">
        <rect x="3" y="5" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M3 5l2.5-2.5h9L17 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: 'Settings',
    path: '/settings',
    exact: false,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" className="w-4 h-4">
        <circle cx="10" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10 2v2m0 12v2M2 10h2m12 0h2m-2.34-5.66-1.42 1.42M5.76 14.24l-1.42 1.42m0-11.32 1.42 1.42m8.48 8.48 1.42 1.42" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function AppShell() {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="h-screen flex bg-surface-0 text-text-primary">
      {/* Sidebar */}
      <aside className="flex flex-col w-48 shrink-0 border-r border-border-subtle bg-surface-0">
        {/* Logo */}
        <div className="flex items-center gap-2 h-12 px-4 shrink-0">
          <Link to="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity duration-150">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" className="w-5 h-5 text-accent">
              <path d="M10 2c0 3-3 5-3 8a3 3 0 0 0 6 0c0-1.5-.5-2.5-1-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M10 2c0 3 3 5 3 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M8.5 13a1.5 1.5 0 0 0 3 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span className="font-semibold text-sm tracking-tight text-text-primary">Phoenix</span>
          </Link>
        </div>

        {/* Nav items */}
        <nav className="flex flex-col gap-1 px-2 py-2">
          {NAV_ITEMS.map((item) => {
            const isActive = item.exact
              ? location.pathname === item.path
              : location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-accent-glow text-text-primary'
                    : 'text-text-tertiary hover:text-text-secondary hover:bg-surface-2'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-accent" />
                )}
                <span className={isActive ? 'text-accent' : ''}>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Theme toggle */}
        <div className="mt-auto px-2 py-3 border-t border-border-subtle">
          <button
            onClick={toggleTheme}
            className="flex items-center gap-2.5 w-full px-2.5 py-1.5 rounded-md text-sm font-medium text-text-tertiary hover:text-text-secondary hover:bg-surface-2 transition-colors duration-150"
          >
            {theme === 'dark' ? (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" className="w-4 h-4">
                <circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M10 2v1.5m0 13V18m-5.66-2.34 1.06-1.06m8.12-8.12 1.06-1.06M2 10h1.5m13 0H18m-2.34 5.66-1.06-1.06M5.4 5.4 4.34 4.34" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" className="w-4 h-4">
                <path d="M17 11.15A7 7 0 0 1 8.85 3a7 7 0 1 0 8.15 8.15z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
      </aside>

      {/* Page content */}
      <main className="flex-1 overflow-hidden bg-surface-0">
        <Outlet />
      </main>
    </div>
  );
}
