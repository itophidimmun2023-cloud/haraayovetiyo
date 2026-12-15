import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Download,
  Globe,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { usePWAInstall } from '../hooks/usePWAInstall.js';
import { LogoMark } from './LogoMark.jsx';

export const Navbar = () => {
  const { t, i18n } = useTranslation();
  const { user, profile, isAdmin, unreadCount, signOutUser } = useAuth();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [installModal, setInstallModal] = useState(null);

  const toggleLanguage = () => {
    const next = i18n.language === 'ne' ? 'en' : 'ne';
    i18n.changeLanguage(next);
    localStorage.setItem('hv_lang', next);
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setInstallModal('ios');
      return;
    }
    setInstallModal('fallback');
  };

  const navLinks = [
    { to: '/', label: t('nav.home') },
    { to: '/lost', label: t('nav.lost') },
    { to: '/found', label: t('nav.found') },
    { to: '/find-ai-match', label: t('nav.aiMatch') },
    { to: '/missing-people', label: t('nav.missing') },
  ];
  const reportType = pathname === '/found'
    ? 'FOUND'
    : pathname === '/missing-people'
    ? 'MISSING_PERSON'
    : 'LOST';
  const createReportTo = `/report/new?type=${reportType}`;

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <Link
            to="/"
            className="flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457C5] rounded-lg"
          >
            <LogoMark className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            <span className="text-sm sm:text-lg font-bold tracking-tight text-[#17233D]">
              {i18n.language === 'ne' ? 'हरायो भेटियो' : 'Haraayo Vetiyo'}
            </span>
          </Link>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav className="hidden xl:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#2457C5] ${
                    isActive ? 'text-[#2457C5] font-semibold' : ''
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: Actions & Account */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-[#17233D] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              aria-label="Switch Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#2457C5]" />
              <span className="hidden sm:inline">{i18n.language === 'ne' ? 'English' : 'नेपाली'}</span>
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-[#17233D] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#13A89E]" />
                <span>{t('nav.installApp')}</span>
              </button>
            )}

            {user ? (
              <div className="relative flex items-center gap-2">
                <Link
                  to="/dashboard/notifications"
                  className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#2457C5] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </Link>

                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-medium text-[#17233D] whitespace-nowrap shrink-0"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-5 h-5 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-[#2457C5]" />
                  )}
                  <span className="hidden md:inline max-w-[110px] truncate">
                    {profile?.displayName || user.displayName || 'Account'}
                  </span>
                </button>

                {profileMenuOpen && (
                  <div
                    className="absolute right-0 top-12 w-52 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-50"
                    onMouseLeave={() => setProfileMenuOpen(false)}
                  >
                    <Link
                      to="/dashboard"
                      onClick={() => setProfileMenuOpen(false)}
                      className="block px-4 py-2 text-sm text-[#17233D] hover:bg-slate-50"
                    >
                      {t('nav.dashboard')}
                    </Link>
                    <Link
                      to={createReportTo}
                      onClick={() => setProfileMenuOpen(false)}
                      className="block px-4 py-2 text-sm text-[#17233D] hover:bg-slate-50"
                    >
                      {t('nav.createReport')}
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#2457C5] hover:bg-slate-50"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{t('nav.admin')}</span>
                      </Link>
                    )}
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={async () => {
                        setProfileMenuOpen(false);
                        await signOutUser();
                        navigate('/');
                      }}
                      className="w-full text-left flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('nav.signOut')}</span>
                    </button>
                  </div>
                )}

                <Link
                  to={createReportTo}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2457C5] text-white text-xs font-semibold hover:bg-[#1e49a8] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('nav.createReport')}</span>
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to="/login"
                  className="hidden sm:inline-block px-3 py-2 text-xs font-semibold text-[#17233D] hover:text-[#2457C5] whitespace-nowrap shrink-0"
                >
                  {t('nav.login')}
                </Link>
                <Link
                  to={createReportTo}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2457C5] text-white text-xs font-semibold hover:bg-[#1e49a8] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('nav.createReport')}</span>
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="xl:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#17233D] hover:bg-slate-50"
              >
                {link.label}
              </Link>
            ))}
            <Link
              to={createReportTo}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-lg bg-[#2457C5] text-sm font-semibold text-white hover:bg-[#1e49a8]"
            >
              {t('nav.createReport')}
            </Link>
            <div className="border-t border-slate-100 pt-2 flex flex-col gap-2">
              <Link
                to="/how-it-works"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 text-sm text-slate-600"
              >
                {t('nav.howItWorks')}
              </Link>
              <Link
                to="/about"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 text-sm text-slate-600"
              >
                {t('nav.about')}
              </Link>
              <Link
                to="/contact"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 text-sm text-slate-600"
              >
                {t('nav.contact')}
              </Link>
              {!user && (
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg border border-slate-200 text-center text-sm font-semibold text-[#17233D]"
                >
                  {t('nav.login')} / {t('nav.register')}
                </Link>
              )}
              {!isInstalled && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    handleInstallClick();
                  }}
                  className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-[#17233D] flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 text-[#13A89E]" />
                  <span>{t('nav.installApp')}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* PWA Install Modal for iOS or Browser Fallback */}
      {installModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-sm w-full bg-white rounded-2xl p-6 border border-slate-200 shadow-xl">
            <h3 className="text-lg font-semibold text-[#17233D]">
              {installModal === 'ios' ? 'Install Haraayo Vetiyo on iPhone / iPad' : 'Install Haraayo Vetiyo App'}
            </h3>
            {installModal === 'ios' ? (
              <ol className="mt-3 space-y-2 text-sm text-slate-600 list-decimal list-inside">
                <li>Tap the <strong>Share</strong> icon in the Safari toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch Haraayo Vetiyo as a standalone app.</li>
              </ol>
            ) : (
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Your browser supports installing this app from the browser menu (look for the install icon in the address bar or choose <strong>Install App</strong> / <strong>Add to Home Screen</strong>).
              </p>
            )}
            <button
              type="button"
              onClick={() => setInstallModal(null)}
              className="mt-5 w-full py-2.5 rounded-lg bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
