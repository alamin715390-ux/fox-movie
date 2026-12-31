import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute, MovieCategory } from '../types/movie';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenStudio: () => void;
}

const NAV_ITEMS: Array<{ label: string; route: AppRoute; key: string }> = [
  { label: 'Home', route: { view: 'home' }, key: 'home' },
  { label: 'Movie', route: { view: 'category', category: 'Movie' }, key: 'Movie' },
  { label: 'Drama', route: { view: 'category', category: 'Drama' }, key: 'Drama' },
  { label: 'Netflix', route: { view: 'category', category: 'Netflix' }, key: 'Netflix' },
  { label: 'Latest', route: { view: 'category', category: 'Latest' }, key: 'Latest' },
];

export function Navbar({ currentRoute, onNavigate, onOpenStudio }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (key: string): boolean => {
    if (key === 'home') return currentRoute.view === 'home';
    if (currentRoute.view === 'category') {
      return currentRoute.category === (key as 'Latest' | MovieCategory);
    }
    return false;
  };

  const handleNavClick = (route: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07080a]/95 backdrop-blur-md">
      <div className="mx-auto flex h-[68px] w-full max-w-[1380px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick({ view: 'home' });
          }}
          className="font-display shrink-0 text-[28px] leading-none font-extrabold tracking-[-0.04em] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e50914] sm:text-[34px]"
        >
          <span className="text-[#e50914]">FOX</span>{' '}
          <span className="text-white">Movie</span>
        </a>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex lg:gap-9"
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.key);
            return (
              <a
                key={item.key}
                href={item.key === 'home' ? '/' : `/category/${item.key.toLowerCase()}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.route);
                }}
                className={`relative shrink-0 py-1 text-[15px] font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e50914] ${
                  active ? 'text-[#e50914]' : 'text-neutral-200 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[22px] h-[2px] bg-[#e50914]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action + mobile menu trigger */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenStudio}
            className="hidden h-10 shrink-0 cursor-pointer items-center justify-center rounded-md bg-[#e50914] px-4 text-sm font-semibold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#ff1744] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:inline-flex"
          >
            Manage Catalog
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/10 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-white/10 bg-[#090a0d] px-5 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.key);
              return (
                <a
                  key={item.key}
                  href={item.key === 'home' ? '/' : `/category/${item.key.toLowerCase()}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.route);
                  }}
                  className={`flex min-h-[44px] items-center rounded-md px-3 text-base font-semibold transition-colors ${
                    active
                      ? 'bg-[#e50914]/15 text-[#e50914]'
                      : 'text-neutral-200 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenStudio();
              }}
              className="mt-2 flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-md bg-[#e50914] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#ff1744]"
            >
              Manage Catalog
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
