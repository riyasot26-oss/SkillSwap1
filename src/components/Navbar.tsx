import { useState } from 'react';
import { Menu, Moon, RotateCcw, Sun, X } from 'lucide-react';
import { useSkillSwap } from '../context/SkillSwapContext.tsx';
import { ConfirmModal } from './ConfirmModal.tsx';

export type AppRoute = 'marketplace' | 'wallet' | 'sessions' | 'mentor-desk';

export const NAV_ITEMS: Array<{ route: AppRoute; label: string; href: string }> = [
  { route: 'marketplace', label: 'Marketplace', href: '#/marketplace' },
  { route: 'wallet', label: 'Wallet', href: '#/wallet' },
  { route: 'sessions', label: 'My Sessions', href: '#/sessions' },
  { route: 'mentor-desk', label: 'Mentor Desk', href: '#/mentor-desk' },
];

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const {
    state,
    activeMemberId,
    activeBalance,
    setActiveMemberId,
    theme,
    toggleTheme,
    resetDemo,
  } = useSkillSwap();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const handleNavClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    route: AppRoute
  ) => {
    event.preventDefault();
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  const handleConfirmReset = () => {
    resetDemo();
    setResetModalOpen(false);
    setMobileMenuOpen(false);
  };

  const isDark = theme === 'dark';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
          {/* Brand Logo */}
          <a
            href="#/marketplace"
            onClick={(e) => handleNavClick(e, 'marketplace')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
          >
            SkillSwap
          </a>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = currentRoute === item.route;
              return (
                <a
                  key={item.route}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 ${
                    isActive
                      ? 'text-teal-800 dark:text-teal-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-teal-700 dark:bg-teal-400"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Desktop Member Switcher, Live Balance Chip, Theme Toggle, and Reset Demo */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <label
                htmlFor="acting-as-desktop"
                className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
              >
                Acting as
              </label>
              <select
                id="acting-as-desktop"
                value={activeMemberId}
                onChange={(e) => setActiveMemberId(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
              >
                {state.members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>

            <div
              aria-label={`Live credit balance: ${activeBalance} credits`}
              className="inline-flex h-9 items-center rounded-lg border border-teal-200 bg-teal-50 px-3 text-sm font-semibold text-teal-900 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-200 font-mono tabular-nums whitespace-nowrap shrink-0"
            >
              {activeBalance} {activeBalance === 1 ? 'credit' : 'credits'}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 shrink-0 cursor-pointer"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Demo</span>
            </button>
          </div>

          {/* Mobile Compact Controls: Live Balance + Theme Toggle + Hamburger */}
          <div className="flex items-center gap-2 lg:hidden">
            <div
              aria-label={`Live credit balance: ${activeBalance} credits`}
              className="inline-flex h-9 items-center rounded-lg border border-teal-200 bg-teal-50 px-2.5 text-xs font-semibold text-teal-900 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-200 font-mono tabular-nums whitespace-nowrap shrink-0"
            >
              {activeBalance} {activeBalance === 1 ? 'credit' : 'credits'}
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-panel"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Menu */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-panel"
            className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = currentRoute === item.route;
                return (
                  <a
                    key={item.route}
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.route)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 ${
                      isActive
                        ? 'bg-teal-50 text-teal-900 font-semibold dark:bg-teal-950/70 dark:text-teal-200'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="acting-as-mobile"
                  className="text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Acting as
                </label>
                <select
                  id="acting-as-mobile"
                  value={activeMemberId}
                  onChange={(e) => setActiveMemberId(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400"
                >
                  {state.members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset Demo</span>
              </button>
            </div>
          </div>
        )}
      </header>

      <ConfirmModal
        open={resetModalOpen}
        title="Reset demo data?"
        description="This will restore all 5 members, 15 skill offers, bookings, credit ledgers, and ratings back to their initial demo state."
        confirmLabel="Reset Demo"
        cancelLabel="Cancel"
        tone="danger"
        onConfirm={handleConfirmReset}
        onCancel={() => setResetModalOpen(false)}
      />
    </>
  );
}
