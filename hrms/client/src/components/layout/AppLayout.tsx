import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { titleForPath } from '@/lib/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const title = titleForPath(pathname);

  useEffect(() => {
    document.title = `${title} · HRMS`;
    setMobileOpen(false);
  }, [title, pathname]);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="lg:pl-60">
        <Topbar title={title} onMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
