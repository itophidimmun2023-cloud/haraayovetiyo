/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { Footer } from './components/Footer.jsx';
import { Navbar } from './components/Navbar.jsx';
import { AuthProvider } from './contexts/AuthContext.jsx';
import { useOnlineStatus } from './hooks/usePWAInstall.js';
import { fetchApprovedReports, fetchCategories, fetchSuccessStories } from './lib/firestoreService.js';

const lazyNamed = (importPage, name) =>
  lazy(() => importPage().then((module) => ({ default: module[name] })));

const AdminPortalPage = lazyNamed(() => import('./pages/AdminPortalPage.jsx'), 'AdminPortalPage');
const CompleteProfilePage = lazyNamed(() => import('./pages/AuthPages.jsx'), 'CompleteProfilePage');
const ForgotPasswordPage = lazyNamed(() => import('./pages/AuthPages.jsx'), 'ForgotPasswordPage');
const LoginPage = lazyNamed(() => import('./pages/AuthPages.jsx'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('./pages/AuthPages.jsx'), 'RegisterPage');
const VerifyEmailPage = lazyNamed(() => import('./pages/AuthPages.jsx'), 'VerifyEmailPage');
const BrowseReportsPage = lazyNamed(() => import('./pages/BrowseReportsPage.jsx'), 'BrowseReportsPage');
const FindAIMatchPage = lazyNamed(() => import('./pages/FindAIMatchPage.jsx'), 'FindAIMatchPage');
const HomePage = lazyNamed(() => import('./pages/HomePage.jsx'), 'HomePage');
const AboutPage = lazyNamed(() => import('./pages/InfoPages.jsx'), 'AboutPage');
const ContactPage = lazyNamed(() => import('./pages/InfoPages.jsx'), 'ContactPage');
const FAQPage = lazyNamed(() => import('./pages/InfoPages.jsx'), 'FAQPage');
const HowItWorksPage = lazyNamed(() => import('./pages/InfoPages.jsx'), 'HowItWorksPage');
const LegalPage = lazyNamed(() => import('./pages/InfoPages.jsx'), 'LegalPage');
const SafetyPage = lazyNamed(() => import('./pages/InfoPages.jsx'), 'SafetyPage');
const ReportDetailPage = lazyNamed(() => import('./pages/ReportDetailPage.jsx'), 'ReportDetailPage');
const ReportWizardPage = lazyNamed(() => import('./pages/ReportWizardPage.jsx'), 'ReportWizardPage');
const UserDashboardPage = lazyNamed(() => import('./pages/UserDashboardPage.jsx'), 'UserDashboardPage');

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function AppShell() {
  const isOnline = useOnlineStatus();
  const [reports, setReports] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);

  const reloadPublicCatalog = async () => {
    setLoading(true);
    try {
      const [repList, catList, storyList] = await Promise.all([
        fetchApprovedReports(100),
        fetchCategories(),
        fetchSuccessStories(),
      ]);
      setReports(repList);
      setCategories(catList);
      setStories(storyList);
    } catch (err) {
      console.warn('Public catalog fetch deferred:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reloadPublicCatalog();
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#17233D]">
      <ScrollToTop />
      {!isOnline && (
        <div className="bg-amber-600 text-white text-xs font-medium py-2 px-4 flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5" />
          <span>You are currently offline. Viewing cached Haraayo Vetiyo pages.</span>
        </div>
      )}
      <Navbar />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="min-h-[50vh] flex items-center justify-center" role="status" aria-live="polite">
              <span className="rounded-full border-4 border-slate-200 border-t-[#2457C5] w-8 h-8 animate-spin" />
              <span className="sr-only">Loading page</span>
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<HomePage reports={reports} stories={stories} loading={loading} />} />
            <Route
              path="/lost"
              element={
                <BrowseReportsPage
                  reports={reports}
                  categories={categories}
                  loading={loading}
                  fixedType="LOST"
                />
              }
            />
            <Route
              path="/found"
              element={
                <BrowseReportsPage
                  reports={reports}
                  categories={categories}
                  loading={loading}
                  fixedType="FOUND"
                />
              }
            />
            <Route
              path="/missing-people"
              element={
                <BrowseReportsPage
                  reports={reports}
                  categories={categories}
                  loading={loading}
                  fixedType="MISSING_OR_FOUND_PERSON"
                />
              }
            />
            <Route path="/browse" element={<BrowseReportsPage reports={reports} categories={categories} loading={loading} />} />
            <Route path="/search" element={<BrowseReportsPage reports={reports} categories={categories} loading={loading} />} />
            <Route path="/find-ai-match" element={<FindAIMatchPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/reports/:id" element={<ReportDetailPage onReportsChanged={reloadPublicCatalog} />} />
            <Route
              path="/report/new"
              element={
                <ReportWizardPage
                  categories={categories}
                  existingReports={reports}
                  onPublished={reloadPublicCatalog}
                />
              }
            />
            <Route
              path="/report/edit/:id"
              element={
                <ReportWizardPage
                  categories={categories}
                  existingReports={reports}
                  onPublished={reloadPublicCatalog}
                />
              }
            />

            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/safety" element={<SafetyPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/faq" element={<FAQPage />} />
            <Route path="/privacy" element={<LegalPage mode="privacy" />} />
            <Route path="/terms" element={<LegalPage mode="terms" />} />

            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/complete-profile" element={<CompleteProfilePage />} />

            <Route path="/dashboard" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/dashboard/lost-reports" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/dashboard/found-reports" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/dashboard/matches" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/dashboard/chat" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/dashboard/notifications" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/dashboard/claims" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/dashboard/saved" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />
            <Route path="/dashboard/settings" element={<UserDashboardPage onReportsChanged={reloadPublicCatalog} />} />

            <Route path="/admin" element={<AdminPortalPage />} />
            <Route path="/admin/users" element={<AdminPortalPage />} />
            <Route path="/admin/reports" element={<AdminPortalPage />} />
            <Route path="/admin/missing-persons" element={<AdminPortalPage />} />
            <Route path="/admin/categories" element={<AdminPortalPage />} />
            <Route path="/admin/locations" element={<AdminPortalPage />} />
            <Route path="/admin/ai-settings" element={<AdminPortalPage />} />
            <Route path="/admin/cms" element={<AdminPortalPage />} />
            <Route path="/admin/flags" element={<AdminPortalPage />} />
            <Route path="/admin/audit-logs" element={<AdminPortalPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
