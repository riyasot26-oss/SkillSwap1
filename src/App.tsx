import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer.tsx';
import { Navbar, type AppRoute } from './components/Navbar.tsx';
import { ToastContainer } from './components/ToastContainer.tsx';
import { SkillSwapProvider } from './context/SkillSwapContext.tsx';
import { MarketplacePage } from './pages/MarketplacePage.tsx';
import { MentorDeskPage } from './pages/MentorDeskPage.tsx';
import { MySessionsPage } from './pages/MySessionsPage.tsx';
import { WalletPage } from './pages/WalletPage.tsx';

function parseRouteFromHash(hash: string): AppRoute {
  const cleaned = hash.replace(/^#\/?/, '').toLowerCase();
  if (cleaned === 'wallet') return 'wallet';
  if (cleaned === 'sessions' || cleaned === 'my-sessions') return 'sessions';
  if (cleaned === 'mentor-desk' || cleaned === 'mentor') return 'mentor-desk';
  return 'marketplace';
}

function routeToHash(route: AppRoute): string {
  switch (route) {
    case 'wallet':
      return '#/wallet';
    case 'sessions':
      return '#/sessions';
    case 'mentor-desk':
      return '#/mentor-desk';
    case 'marketplace':
    default:
      return '#/marketplace';
  }
}

function AppShell() {
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() =>
    parseRouteFromHash(window.location.hash)
  );

  useEffect(() => {
    const handleHashChange = () => {
      setCurrentRoute(parseRouteFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((route: AppRoute) => {
    const nextHash = routeToHash(route);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setCurrentRoute(route);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-150">
      <Navbar currentRoute={currentRoute} onNavigate={navigate} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {currentRoute === 'marketplace' && <MarketplacePage />}
        {currentRoute === 'wallet' && <WalletPage />}
        {currentRoute === 'sessions' && <MySessionsPage />}
        {currentRoute === 'mentor-desk' && <MentorDeskPage />}
      </main>

      <Footer />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <SkillSwapProvider>
      <AppShell />
    </SkillSwapProvider>
  );
}
