import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  GitCompare,
  Home,
  Layers,
  Lock,
  LogOut,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function AirumniLogoMark() {
  return (
    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
      <Flame className="w-5 h-5 text-slate-950 stroke-[2.4]" />
    </div>
  );
}

export function Layout({ children }) {
  const { isDark, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const { isAdmin, login, logout, isLoginOpen, openLogin, closeLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authErr, setAuthErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('airumni_sidebar_collapsed') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('airumni_sidebar_collapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  const navItems = [
    { to: '/', label: t('nav.home'), icon: Home, end: true },
    { to: '/roster', label: t('nav.roster'), icon: Users },
    { to: '/cards', label: t('nav.cards'), icon: Layers },
    { to: '/internal', label: t('nav.internal'), icon: Trophy },
    { to: '/champions', label: t('nav.champions'), icon: Crown },
    { to: '/friendlies', label: t('nav.friendlies'), icon: Swords },
    { to: '/stats', label: t('nav.stats'), icon: BarChart3 },
    { to: '/compare', label: t('nav.compare'), icon: GitCompare },
  ];

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setAuthErr('');
    setSubmitting(true);
    try {
      await login(email, password);
      setEmail('');
      setPassword('');
      navigate('/');
    } catch (err) {
      setAuthErr(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F8FAFC] text-slate-900 dark:bg-[#0B0D12] dark:text-slate-100 transition-colors">
      {/* Minimal Sticky Top Header — ONLY Logo (left) and Theme, VI/EN, Admin, Sign Out (right) */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 border-b border-slate-200/80 dark:border-slate-800/90 bg-white/90 dark:bg-[#0B0D12]/90 backdrop-blur-md">
        <div className="w-full h-full px-3 sm:px-6 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <AirumniLogoMark />
            <span className="font-display text-xl sm:text-2xl font-bold tracking-wider uppercase text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors">
              {t('brand.name')}
            </span>
          </Link>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-11 min-w-11 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#141821] hover:border-amber-500/50 flex items-center justify-center text-slate-700 dark:text-amber-400 transition-colors"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="min-h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#141821] hover:border-amber-500/50 text-xs font-bold tracking-wider uppercase text-slate-700 dark:text-slate-200 transition-colors"
              aria-label="Toggle language"
            >
              {lang === 'vi' ? 'VI' : 'EN'}
            </button>

            {isAdmin ? (
              <div className="flex items-center gap-1.5">
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `min-h-11 px-3 rounded-lg flex items-center gap-1.5 text-xs font-bold border transition-colors ${
                      isActive
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40 hover:bg-amber-500/25'
                    }`
                  }
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('nav.admin')}</span>
                </NavLink>
                <button
                  type="button"
                  onClick={logout}
                  title={t('auth.signOut')}
                  className="min-h-11 min-w-11 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#141821] hover:border-rose-500/50 hover:text-rose-500 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden md:inline">{t('auth.signOut')}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openLogin}
                title={t('auth.adminLogin')}
                className="min-h-11 min-w-11 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#141821] hover:border-amber-500/50 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
              >
                <Lock className="w-4 h-4 text-amber-500" />
                <span className="hidden sm:inline">{t('nav.admin')}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Body Wrapper: Left Sidebar (>= md) + Main Content */}
      <div className="flex-1 flex w-full">
        {/* Collapsible Left Navigation Sidebar (>= 768px) */}
        <aside
          className={`hidden md:flex flex-col justify-between shrink-0 border-r border-slate-200/80 dark:border-slate-800/90 bg-white/60 dark:bg-[#0E1118]/90 sticky top-14 sm:top-16 h-[calc(100dvh-3.5rem)] sm:h-[calc(100dvh-4rem)] transition-all duration-200 overflow-y-auto thin-scrollbar ${
            sidebarCollapsed ? 'w-[72px] p-2.5' : 'w-56 lg:w-60 p-3 lg:p-4'
          }`}
        >
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `w-full min-h-11 rounded-xl flex items-center text-sm font-semibold transition-all ${
                      sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3.5 py-2.5'
                    } ${
                      isActive
                        ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/35 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 border border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>

          {/* Collapse / Expand Sidebar Toggle */}
          <div className="pt-3 mt-3 border-t border-slate-200/80 dark:border-slate-800/80">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? t('nav.expandMenu') : t('nav.collapseMenu')}
              className={`w-full min-h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#141821] hover:border-amber-500/50 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center transition-colors ${
                sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'
              }`}
            >
              {!sidebarCollapsed && <span>{t('nav.collapseMenu')}</span>}
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4 text-amber-500 shrink-0" />
              ) : (
                <ChevronLeft className="w-4 h-4 text-amber-500 shrink-0" />
              )}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 main-safe-bottom">
            {children}
          </div>
        </main>
      </div>

      {/* Fixed Bottom Navigation Bar on Mobile (< 768px) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#0B0D12]/95 backdrop-blur-md pb-safe">
        <div className="flex items-center overflow-x-auto no-scrollbar">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `min-h-14 min-w-[68px] flex-1 py-1.5 px-1.5 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold shrink-0 transition-colors ${
                    isActive
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full">{tab.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Admin Login Modal (+ Future Claim Profile Badge) */}
      {isLoginOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141821] p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <AirumniLogoMark />
                <h2 className="font-display text-xl font-bold uppercase tracking-wide">
                  {t('auth.adminLogin')}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeLogin}
                className="min-h-11 min-w-11 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
              {t('auth.publicHint')}
            </p>

            {authErr && (
              <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-medium">
                {authErr}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  {t('auth.email')}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@airumni.club"
                  className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12] text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  {t('auth.password')}
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12] text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-11 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-sm transition-all disabled:opacity-60"
              >
                {submitting ? t('auth.signingIn') : t('auth.signIn')}
              </button>
            </form>

            {/* Future Player Claim Profile Ready Badge */}
            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-start gap-2.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 shrink-0">
                <Sparkles className="w-3 h-3" />
                {t('common.claimSoon')}
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                {t('auth.claimFutureNote')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
