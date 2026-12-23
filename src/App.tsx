import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Printer,
  Pencil,
  Trash2,
  ImageOff,
  ArrowRight,
  LogOut,
  Lock,
} from 'lucide-react';
import {
  ACTIVITY_TYPES,
  ACTIVITY_TYPE_LABELS,
  type Activity,
  type ActivityType,
  type AuthStatus,
} from './types';
import { JAVA_PROJECT_FILES } from './data/javaProjectFiles';
import { ArchitectureScene3D } from './components/ArchitectureScene3D';
import { TiltCard3D } from './components/TiltCard3D';
import { AdminAuthModal } from './components/AdminAuthModal';
import { ActivityFormModal } from './components/ActivityFormModal';
import { ReportPreviewModal } from './components/ReportPreviewModal';
import { CodeExplorerView } from './components/CodeExplorerView';
import { DeployDocsView } from './components/DeployDocsView';
import { ReportBuilderView } from './components/ReportBuilderView';

type TabKey = 'overview' | 'activities' | 'reports' | 'code' | 'setup';

interface PhotoCardImageProps {
  src?: string;
  alt: string;
  fallbackTitle: string;
}

const PhotoCardImage: React.FC<PhotoCardImageProps> = ({ src, alt, fallbackTitle }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-[#F1EDE5] px-4 text-center text-[#78716C]">
        <ImageOff className="h-6 w-6 opacity-60" />
        <span className="line-clamp-2 text-xs font-medium">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <div className="aspect-[4/3] w-full overflow-hidden bg-[#EBE6DF]">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ActivityType>('ALL');

  // Auth state (Bearer token stored strictly in React memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    needsSetup: false,
    authenticated: false,
    username: null,
    usesEnvPassword: false,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Modals & toast
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [previewActivity, setPreviewActivity] = useState<Activity | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const showNotice = useCallback((kind: 'success' | 'error', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const fetchAuthStatus = useCallback(async (token: string | null) => {
    try {
      const response = await fetch('/api/auth/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (response.ok) {
        const data = (await response.json()) as AuthStatus;
        setAuthStatus(data);
        if (!data.authenticated && token) {
          setAuthToken(null);
        }
      }
    } catch {
      // Keep current state silently if status check fails transiently
    }
  }, []);

  const fetchActivities = useCallback(async (q: string, t: 'ALL' | ActivityType) => {
    setLoading(true);
    setLoadError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (t !== 'ALL') params.set('type', t);
      const response = await fetch(`/api/activities?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Could not load department activities.');
      }
      const data = (await response.json()) as { activities: Activity[] };
      setActivities(data.activities);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load activities.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus(null);
  }, [fetchAuthStatus]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchActivities(searchQuery, typeFilter);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchQuery, typeFilter, fetchActivities]);

  const totalParticipants = useMemo(
    () => activities.reduce((sum, item) => sum + item.participantCount, 0),
    [activities]
  );

  const isAdmin = authStatus.authenticated && Boolean(authToken);

  const handleOpenCreate = () => {
    if (!isAdmin) {
      setAuthModalOpen(true);
      return;
    }
    setEditingActivity(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (activity: Activity) => {
    if (!isAdmin) {
      setAuthModalOpen(true);
      return;
    }
    setPreviewActivity(null);
    setEditingActivity(activity);
    setFormModalOpen(true);
  };

  const handleRequestDelete = (activity: Activity) => {
    if (!isAdmin) {
      setAuthModalOpen(true);
      return;
    }
    setPendingDelete(activity);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !authToken) return;
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/activities/${encodeURIComponent(pendingDelete.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        showNotice('error', err.error || 'Could not delete activity.');
        return;
      }
      setActivities((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      if (previewActivity?.id === pendingDelete.id) setPreviewActivity(null);
      showNotice('success', `Deleted "${pendingDelete.title}".`);
      setPendingDelete(null);
    } catch {
      showNotice('error', 'Network error while deleting activity.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setAuthStatus((prev) => ({ ...prev, authenticated: false, username: null }));
    showNotice('success', 'Signed out of admin mode.');
  };

  const navItems: Array<{ key: TabKey; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'activities', label: 'Activities' },
    { key: 'reports', label: 'Report Builder' },
    { key: 'code', label: 'Source Code' },
    { key: 'setup', label: 'Deploy & Docs' },
  ];

  return (
    <div className="min-h-screen bg-[#F8F6F1] text-[#1C1917]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 border-b border-[#E2DDD3] bg-[#F8F6F1]/95">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="shrink-0 whitespace-nowrap font-serif text-lg font-semibold tracking-tight text-[#1C1917]"
          >
            Activity Report Studio
          </button>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`shrink-0 whitespace-nowrap text-sm font-medium transition-colors ${
                  activeTab === item.key
                    ? 'text-[#1E3A8A] underline decoration-[#1E3A8A]/60 underline-offset-8'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F1EDE5]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172E6E]"
              >
                <Lock className="h-3.5 w-3.5" />
                Admin Sign In
              </button>
            )}
          </div>
        </div>

        {/* Compact mobile navigation row */}
        <div className="flex items-center gap-4 overflow-x-auto border-t border-[#E2DDD3] px-6 py-2 md:hidden">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`shrink-0 whitespace-nowrap text-xs font-medium ${
                activeTab === item.key ? 'text-[#1E3A8A]' : 'text-[#57534E]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="no-print mx-auto max-w-[1200px] px-6 py-10 md:py-14">
        {notice && (
          <div
            role={notice.kind === 'error' ? 'alert' : 'status'}
            className={`mb-6 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              notice.kind === 'error'
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="ml-4 text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ── OVERVIEW TAB ── */}
        {activeTab === 'overview' && (
          <div className="space-y-14">
            <section className="grid items-stretch gap-10 lg:grid-cols-12">
              <div className="flex flex-col justify-center lg:col-span-6">
                <p className="text-xs font-medium text-[#78716C]">
                  VTU Java Mini Project · Academic Year 2026–27
                </p>
                <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-[#1C1917] sm:text-5xl">
                  Department Activity Report Generator
                </h1>
                <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-[#57534E]">
                  Explore a live interactive preview with printable VTU report sheets and 3D
                  depth effects, then inspect or download the complete Java 17, Spring Boot 3,
                  Maven, Thymeleaf, Spring Data JPA, and Supabase PostgreSQL project code.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('activities')}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
                  >
                    Explore Activities
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('code')}
                    className="whitespace-nowrap rounded-lg border border-[#D6CEBE] bg-white px-5 py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:bg-[#F1EDE5]"
                  >
                    Inspect Spring Boot Code
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <ArchitectureScene3D />
              </div>
            </section>

            {/* Clean 4-column institutional stats strip */}
            <section className="grid grid-cols-2 gap-6 border-y border-[#E2DDD3] py-7 md:grid-cols-4">
              <div>
                <p className="text-xs text-[#78716C]">Activities Logged</p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#1C1917]">
                  {activities.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Total Participants</p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#1C1917]">
                  {totalParticipants}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Source Files Ready</p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#1C1917]">
                  {JAVA_PROJECT_FILES.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Cloud Upload Cap</p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#1C1917]">
                  4.0 MB
                </p>
              </div>
            </section>

            {/* Recent highlights */}
            <section>
              <div className="mb-6 flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                    Featured Department Reports
                  </h2>
                  <p className="mt-1 text-sm text-[#57534E]">
                    Select any card to inspect the formatted printable VTU report sheet.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('activities')}
                  className="shrink-0 whitespace-nowrap text-sm font-medium text-[#1E3A8A] hover:underline"
                >
                  View All
                </button>
              </div>

              {activities.length === 0 ? (
                <div className="rounded-xl border border-[#E2DDD3] bg-white px-6 py-12 text-center">
                  <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                    No activities added yet
                  </h3>
                  <p className="mt-1.5 text-sm text-[#57534E]">
                    Sign in as admin and add your first activity to generate a formatted individual
                    VTU / BLDEACET report.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172E6E]"
                  >
                    <Plus className="h-4 w-4" />
                    {isAdmin ? 'Add First Activity' : 'Sign In to Add'}
                  </button>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-3">
                  {activities.slice(0, 3).map((activity) => (
                    <TiltCard3D key={activity.id} className="rounded-xl">
                      <button
                        type="button"
                        onClick={() => setPreviewActivity(activity)}
                        className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-[#E2DDD3] bg-white text-left transition-shadow hover:shadow-md"
                      >
                        <PhotoCardImage
                          src={activity.photos[0]?.url}
                          alt={activity.title}
                          fallbackTitle={activity.title}
                        />
                        <div className="flex flex-1 flex-col p-5">
                          <p className="text-xs text-[#78716C]">
                            <span>{ACTIVITY_TYPE_LABELS[activity.type]}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{activity.date}</span>
                          </p>
                          <h3 className="mt-1.5 font-serif text-lg font-semibold leading-snug text-[#1C1917]">
                            {activity.title}
                          </h3>
                          <p className="mt-auto pt-3 text-xs text-[#57534E]">
                            {activity.venue}
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">
                              {activity.participantCount} participants
                            </span>
                          </p>
                        </div>
                      </button>
                    </TiltCard3D>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ── ACTIVITIES TAB ── */}
        {activeTab === 'activities' && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  BLDEA’s V. P. Dr. P. G. Halakatti CET, Vijayapura · VTU
                </p>
                <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
                  Activity Reports Archive
                </h2>
                <p className="mt-1.5 text-sm text-[#57534E]">
                  Search, filter, preview printable reports, or sign in as admin to add, edit, and
                  delete entries with 4 MB validated photo uploads.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172E6E]"
              >
                <Plus className="h-4 w-4" />
                {isAdmin ? 'New Activity' : 'Sign In to Add'}
              </button>
            </div>

            {/* Search & interactive segmented type filters */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, coordinator, resource person, venue..."
                  aria-label="Search activities"
                  className="w-full rounded-lg border border-[#D6CEBE] bg-white py-2.5 pl-10 pr-4 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1EDE5] p-1">
                <button
                  type="button"
                  onClick={() => setTypeFilter('ALL')}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    typeFilter === 'ALL'
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  All
                </button>
                {ACTIVITY_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      typeFilter === t
                        ? 'bg-white text-[#1C1917] shadow-sm'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {ACTIVITY_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            {loadError && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]">
                {loadError}
              </div>
            )}

            {loading ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-[340px] animate-pulse rounded-xl border border-[#E2DDD3] bg-[#F1EDE5]"
                  />
                ))}
              </div>
            ) : activities.length === 0 ? (
              <div className="rounded-xl border border-[#E2DDD3] bg-white px-6 py-14 text-center">
                <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                  No activities match your search
                </h3>
                <p className="mt-2 text-sm text-[#57534E]">
                  Try clearing your filters or log a new department activity report.
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setTypeFilter('ALL');
                    }}
                    className="rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F1EDE5]"
                  >
                    Reset Filters
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#172E6E]"
                  >
                    Add Activity
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {activities.map((activity) => (
                  <TiltCard3D key={activity.id} className="rounded-xl">
                    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E2DDD3] bg-white">
                      <PhotoCardImage
                        src={activity.photos[0]?.url}
                        alt={activity.title}
                        fallbackTitle={activity.title}
                      />
                      <div className="flex flex-1 flex-col p-5">
                        <p className="text-xs text-[#78716C]">
                          <span>{ACTIVITY_TYPE_LABELS[activity.type]}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{activity.date}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {activity.participantCount} attendees
                          </span>
                        </p>

                        <h3 className="mt-2 font-serif text-lg font-semibold leading-snug text-[#1C1917]">
                          {activity.title}
                        </h3>

                        <p className="mt-2 text-xs text-[#57534E]">
                          {activity.venue}
                          <span aria-hidden="true"> · </span>
                          {activity.coordinator}
                        </p>

                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E2DDD3] pt-4">
                          <button
                            type="button"
                            onClick={() => setPreviewActivity(activity)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#1E3A8A] hover:underline"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Open Report
                          </button>

                          {isAdmin && (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(activity)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRequestDelete(activity)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] hover:opacity-75"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  </TiltCard3D>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ── REPORT BUILDER TAB ── */}
        {activeTab === 'reports' && (
          <ReportBuilderView
            activities={activities}
            authToken={authToken}
            isAdmin={isAdmin}
            onRequireAuth={() => setAuthModalOpen(true)}
            onNotify={showNotice}
          />
        )}

        {/* ── SOURCE CODE TAB ── */}
        {activeTab === 'code' && <CodeExplorerView />}

        {/* ── DEPLOY & DOCS TAB ── */}
        {activeTab === 'setup' && <DeployDocsView />}
      </main>

      <footer className="no-print mt-10 border-t border-[#E2DDD3] px-6 py-6 text-center text-xs text-[#78716C]">
        <span>Department Activity Report Generator</span>
        <span aria-hidden="true"> · </span>
        <span>Java 17, Spring Boot 3, Maven, Thymeleaf, JPA &amp; Supabase</span>
      </footer>

      {/* Modals */}
      <AdminAuthModal
        isOpen={authModalOpen}
        authStatus={authStatus}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(token, username) => {
          setAuthToken(token);
          setAuthStatus((prev) => ({
            ...prev,
            needsSetup: false,
            authenticated: true,
            username,
          }));
          setAuthModalOpen(false);
          showNotice('success', `Signed in as ${username}. You can now manage activities.`);
        }}
      />

      <ActivityFormModal
        isOpen={formModalOpen}
        editingActivity={editingActivity}
        authToken={authToken}
        onClose={() => setFormModalOpen(false)}
        onSaved={(saved, isEdit) => {
          setFormModalOpen(false);
          setEditingActivity(null);
          setActivities((prev) => {
            if (isEdit) {
              return prev.map((item) => (item.id === saved.id ? saved : item));
            }
            return [saved, ...prev];
          });
          setPreviewActivity(saved);
          showNotice(
            'success',
            isEdit ? 'Activity report updated successfully.' : 'Activity report created.'
          );
        }}
      />

      <ReportPreviewModal
        activity={previewActivity}
        isAdmin={isAdmin}
        onClose={() => setPreviewActivity(null)}
        onEdit={handleOpenEdit}
        onDelete={handleRequestDelete}
      />

      {/* Safe inline delete confirmation dialog (no window.confirm) */}
      {pendingDelete && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2DDD3] bg-white p-6 shadow-2xl">
            <h2
              id="delete-modal-title"
              className="font-serif text-xl font-semibold text-[#1C1917]"
            >
              Delete Activity Report?
            </h2>
            <p className="mt-2 text-sm text-[#57534E]">
              This will permanently remove{' '}
              <span className="font-semibold text-[#1C1917]">{pendingDelete.title}</span> and its
              attached photographs from this workspace.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="rounded-lg border border-[#D6CEBE] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F1EDE5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-medium text-white hover:bg-[#991B1B] disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
