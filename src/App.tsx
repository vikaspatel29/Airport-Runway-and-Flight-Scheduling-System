import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  BarChart3,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  GanttChart,
  History,
  LayoutDashboard,
  Menu,
  Plane,
  Radar,
  RefreshCw,
  Route,
  Search,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { airportApi } from './api/client';
import { AnalyticsView } from './components/AnalyticsView';
import { DashboardView } from './components/DashboardView';
import { FlightManagementView } from './components/FlightManagementView';
import { FlightSchedulingView } from './components/FlightSchedulingView';
import { JavaBlueprintView } from './components/JavaBlueprintView';
import { RunwayManagementView } from './components/RunwayManagementView';
import { SchedulingHistoryView } from './components/SchedulingHistoryView';
import { TimelineView } from './components/TimelineView';
import {
  AnalyticsData,
  DashboardStats,
  Flight,
  FlightPayload,
  FlightSchedule,
  QueueOverview,
  ReschedulePayload,
  Runway,
  RunwayPayload,
  SchedulingHistoryItem,
  SystemHealth,
  TimelineEntry,
  UserRole,
} from './types/airport';
import { formatTimeOnly, priorityTextClass } from './utils/format';

export type NavTab =
  | 'dashboard'
  | 'flights'
  | 'runways'
  | 'scheduling'
  | 'timeline'
  | 'analytics'
  | 'history'
  | 'blueprint';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
  { id: 'flights', label: 'Flight Operations', icon: Plane },
  { id: 'runways', label: 'Runway Control', icon: Route },
  { id: 'scheduling', label: 'Smart Scheduling', icon: CalendarClock },
  { id: 'timeline', label: 'Flight Timeline', icon: GanttChart },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'history', label: 'Scheduling History', icon: History },
  { id: 'blueprint', label: 'DSA Visualization Lab', icon: Cpu },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [role, setRole] = useState<UserRole>('ADMIN');

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [runways, setRunways] = useState<Runway[]>([]);
  const [queue, setQueue] = useState<QueueOverview | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [assignments, setAssignments] = useState<FlightSchedule[]>([]);
  const [history, setHistory] = useState<SchedulingHistoryItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [schedulingBusy, setSchedulingBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Header utilities
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());

  // Cross-tab pre-fill from global search
  const [flightSearchPrefill, setFlightSearchPrefill] = useState('');

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const timer = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, an, hlt, f, r, q, t, a, h] = await Promise.all([
        airportApi.getStats(),
        airportApi.getAnalytics(),
        airportApi.getHealth(),
        airportApi.getFlights(),
        airportApi.getRunways(),
        airportApi.getQueue(),
        airportApi.getTimeline(),
        airportApi.getAssignments(),
        airportApi.getHistory(),
      ]);
      setStats(s);
      setAnalytics(an);
      setHealth(hlt);
      setFlights(f);
      setRunways(r);
      setQueue(q);
      setTimeline(t);
      setAssignments(a);
      setHistory(h);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load airport operations data.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!autoRefreshEnabled) return;
    const timer = setInterval(() => {
      refreshAll();
    }, 30_000);
    return () => clearInterval(timer);
  }, [autoRefreshEnabled, refreshAll]);

  async function handleScheduleNext() {
    setSchedulingBusy(true);
    try {
      const result = await airportApi.assignNextFlight();
      showToast('success', result.message);
      await refreshAll();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to assign next flight.');
      await refreshAll();
    } finally {
      setSchedulingBusy(false);
    }
  }

  async function handleAssignManual(flightId: number, runwayId: number) {
    try {
      const result = await airportApi.assignManual(flightId, runwayId);
      showToast('success', result.message);
      await refreshAll();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Manual assignment failed.');
      await refreshAll();
      throw err;
    }
  }

  async function handleReleaseSchedule(scheduleId: number) {
    try {
      await airportApi.releaseSchedule(scheduleId);
      showToast('success', 'Runway cleared and returned to AVAILABLE status.');
      await refreshAll();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to release runway.');
    }
  }

  async function handleCreateFlight(payload: FlightPayload) {
    const created = await airportApi.createFlight(payload);
    showToast('success', `Flight ${created.flightNumber} registered in waiting queue.`);
    await refreshAll();
  }

  async function handleUpdateFlight(id: number, payload: FlightPayload) {
    const updated = await airportApi.updateFlight(id, payload);
    showToast('success', `Updated flight ${updated.flightNumber}.`);
    await refreshAll();
  }

  async function handleCancelFlight(id: number) {
    try {
      const cancelled = await airportApi.cancelFlight(id);
      showToast('success', `Cancelled flight ${cancelled.flightNumber} and removed from queue.`);
      await refreshAll();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to cancel flight.');
    }
  }

  async function handleRescheduleFlight(id: number, payload: ReschedulePayload) {
    try {
      const updated = await airportApi.rescheduleFlight(id, payload);
      showToast('success', `Rescheduled flight ${updated.flightNumber} and updated PriorityQueue.`);
      await refreshAll();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to reschedule flight.');
    }
  }

  async function handleDeleteFlight(id: number) {
    try {
      await airportApi.deleteFlight(id);
      showToast('success', 'Flight deleted from registry.');
      await refreshAll();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to delete flight.');
    }
  }

  async function handleCreateRunway(payload: RunwayPayload) {
    const created = await airportApi.createRunway(payload);
    showToast('success', `Runway ${created.runwayName} added.`);
    await refreshAll();
  }

  async function handleUpdateRunway(id: number, payload: RunwayPayload) {
    const updated = await airportApi.updateRunway(id, payload);
    showToast('success', `Updated runway ${updated.runwayName}.`);
    await refreshAll();
  }

  async function handleDeleteRunway(id: number) {
    try {
      await airportApi.deleteRunway(id);
      showToast('success', 'Runway deleted.');
      await refreshAll();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to delete runway.');
    }
  }

  const pageTitle = NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? 'Command Center';

  const globalSearchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { flights: [] as Flight[], runways: [] as Runway[] };
    return {
      flights: flights
        .filter(
          (f) =>
            f.flightNumber.toLowerCase().includes(q) ||
            f.airline.toLowerCase().includes(q) ||
            f.source.toLowerCase().includes(q) ||
            f.destination.toLowerCase().includes(q)
        )
        .slice(0, 5),
      runways: runways
        .filter(
          (r) =>
            r.runwayName.toLowerCase().includes(q) ||
            r.runwayType.toLowerCase().includes(q) ||
            r.status.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [globalSearch, flights, runways]);

  const emergencyWaitingCount = queue?.emergencyQueue.length ?? 0;
  const formattedClock = nowClock.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const formattedDate = nowClock.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="flex min-h-screen bg-[#080F1E] text-[#F8FAFC]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#020617]/70 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Aviation Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-slate-800/80 bg-[#0C1629] transition-all duration-200 lg:static lg:translate-x-0 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-68'
        } w-68 ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-4">
          <div className={`flex items-center gap-3 min-w-0 ${sidebarCollapsed ? 'lg:justify-center lg:w-full' : ''}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#3B82F6]/40 bg-[#2563EB]/20 text-[#22D3EE]">
              <Radar className="h-5 w-5" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold tracking-tight text-[#F8FAFC]">
                  AeroSchedule ATC
                </div>
                <div className="truncate text-[11px] font-medium text-[#94A3B8]">
                  Airport Operations Management
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-[#94A3B8] hover:bg-slate-800 hover:text-[#F8FAFC] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                  sidebarCollapsed ? 'lg:justify-center lg:px-2' : ''
                } ${
                  active
                    ? 'border border-[#3B82F6]/40 bg-[#2563EB]/20 text-[#F8FAFC] shadow-[0_0_20px_-6px_rgba(37,99,235,0.6)]'
                    : 'border border-transparent text-[#94A3B8] hover:bg-slate-800/60 hover:text-[#F8FAFC]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    active ? 'text-[#22D3EE]' : 'text-[#94A3B8] group-hover:text-[#F8FAFC]'
                  }`}
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Section: Admin Profile, Settings, System Status */}
        <div className="space-y-2 border-t border-slate-800/80 p-3">
          {/* Admin Profile */}
          <div className={`rounded-lg border border-slate-800/80 bg-[#080F1E]/70 p-2.5 ${sidebarCollapsed ? 'lg:p-2' : ''}`}>
            {!sidebarCollapsed ? (
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[#94A3B8]">Admin Profile</span>
                  <ShieldCheck className="h-3.5 w-3.5 text-[#22D3EE]" />
                </div>
                <select
                  id="role-select"
                  aria-label="Active Operator Role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="mt-1.5 w-full rounded-md border border-slate-700/80 bg-[#111E33] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="ADMIN">Airport Admin (Full CRUD)</option>
                  <option value="ATC">ATC Officer (Dispatch)</option>
                </select>
              </div>
            ) : (
              <button
                type="button"
                title={`Role: ${role} (Click to toggle)`}
                onClick={() => setRole((r) => (r === 'ADMIN' ? 'ATC' : 'ADMIN'))}
                className="flex w-full items-center justify-center rounded-md py-1 text-[#22D3EE] hover:bg-slate-800"
              >
                <ShieldCheck className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Settings Button */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Operations Settings"
            className={`flex w-full items-center gap-2.5 rounded-lg border border-slate-800/60 bg-slate-900/40 px-3 py-2 text-xs font-medium text-[#94A3B8] transition-colors hover:border-slate-700 hover:text-[#F8FAFC] ${
              sidebarCollapsed ? 'lg:justify-center lg:px-2' : ''
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Settings</span>}
          </button>

          {/* System Status */}
          <div
            className={`rounded-lg border border-slate-800/80 bg-[#080F1E]/70 px-3 py-2 ${
              sidebarCollapsed ? 'lg:flex lg:justify-center lg:px-2' : ''
            }`}
            title={
              health
                ? `${health.status} · ${health.database} · Scheduler ${health.scheduler}`
                : 'Checking system status...'
            }
          >
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  health?.status === 'OPERATIONAL' ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                }`}
              />
              {!sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#F8FAFC]">
                    <span>System Status</span>
                    <span className="text-[#10B981]">{health?.status ?? 'SYNCING'}</span>
                  </div>
                  <div className="truncate text-[10px] text-[#94A3B8]">
                    {health?.database ?? 'PostgreSQL / Synced'}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Collapse Toggle (Desktop) */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden w-full items-center justify-center gap-2 rounded-lg border border-slate-800/70 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:bg-slate-800/60 hover:text-[#F8FAFC] lg:flex"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="aviation-grid flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0C1629]/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-700/80 bg-[#111E33] p-2 text-[#94A3B8] hover:text-[#F8FAFC] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-medium text-[#94A3B8]">
                <span>AeroSchedule ATC</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#22D3EE]">{pageTitle}</span>
              </div>
              <h1 className="truncate text-lg font-bold tracking-tight text-[#F8FAFC]">
                {pageTitle}
              </h1>
            </div>
          </div>

          {/* Right Bar: Search, Notifications, Clock, Refresh, Admin Profile */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Global Search */}
            <div ref={searchRef} className="relative hidden md:block">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#94A3B8]" />
              <input
                type="search"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search flight or runway..."
                aria-label="Global search for flights and runways"
                className="w-56 rounded-lg border border-slate-700/80 bg-[#111E33] py-1.5 pr-3 pl-8 text-xs text-[#F8FAFC] placeholder-[#94A3B8] transition-all focus:w-68 focus:border-[#3B82F6] focus:outline-none"
              />
              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-700/80 bg-[#111E33] p-2 shadow-2xl">
                  {globalSearchMatches.flights.length === 0 && globalSearchMatches.runways.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-[#94A3B8]">
                      No flights or runways match "{globalSearch}".
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {globalSearchMatches.flights.length > 0 && (
                        <div>
                          <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                            Flights
                          </div>
                          {globalSearchMatches.flights.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => {
                                setFlightSearchPrefill(f.flightNumber);
                                setActiveTab('flights');
                                setSearchFocused(false);
                                setGlobalSearch('');
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-800/80"
                            >
                              <div>
                                <span className="font-mono font-semibold text-[#F8FAFC]">
                                  {f.flightNumber}
                                </span>
                                <span className="ml-2 text-[#94A3B8]">
                                  {f.source} → {f.destination}
                                </span>
                              </div>
                              <span className={`font-semibold ${priorityTextClass(f.priority)}`}>
                                {f.priority}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {globalSearchMatches.runways.length > 0 && (
                        <div>
                          <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                            Runways
                          </div>
                          {globalSearchMatches.runways.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setActiveTab('runways');
                                setSearchFocused(false);
                                setGlobalSearch('');
                              }}
                              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-800/80"
                            >
                              <span className="font-mono font-semibold text-[#F8FAFC]">
                                {r.runwayName}
                              </span>
                              <span className="text-[#94A3B8]">
                                {r.runwayType} · {r.status}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Live Clock */}
            <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-[#111E33] px-3 py-1.5 sm:flex">
              <Activity className="h-3.5 w-3.5 text-[#22D3EE]" />
              <div className="text-right leading-tight">
                <div className="font-mono text-xs font-semibold text-[#F8FAFC] tabular-nums">
                  {formattedClock}
                </div>
                <div className="text-[10px] text-[#94A3B8]">{formattedDate}</div>
              </div>
            </div>

            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-label="Operations notifications"
                onClick={() => setNotificationsOpen((o) => !o)}
                className="relative rounded-lg border border-slate-700/80 bg-[#111E33] p-2 text-[#94A3B8] transition-colors hover:border-slate-600 hover:text-[#F8FAFC]"
              >
                <Bell className="h-4 w-4" />
                {emergencyWaitingCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF4444] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                    {emergencyWaitingCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-slate-700/80 bg-[#111E33] p-3 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      Operations Alerts
                    </span>
                    <span className="font-mono text-[11px] text-[#22D3EE]">
                      {emergencyWaitingCount} urgent
                    </span>
                  </div>
                  <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                    {queue?.emergencyQueue.map((ef) => (
                      <button
                        key={ef.id}
                        type="button"
                        onClick={() => {
                          setActiveTab('scheduling');
                          setNotificationsOpen(false);
                        }}
                        className="flex w-full items-start gap-2.5 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 p-2.5 text-left transition-colors hover:bg-[#EF4444]/15"
                      >
                        <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#FCA5A5]">
                            EMERGENCY · {ef.flightNumber}
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">
                            {ef.flightType} · {ef.source} → {ef.destination} at{' '}
                            {formatTimeOnly(ef.scheduledTime)}
                          </div>
                        </div>
                      </button>
                    ))}
                    {history.slice(0, 4).map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          setActiveTab('history');
                          setNotificationsOpen(false);
                        }}
                        className="flex w-full items-start justify-between gap-2 rounded-lg bg-[#080F1E]/60 p-2 text-left text-[11px] hover:bg-slate-800/70"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#F8FAFC]">
                            {h.flightNumber || h.runwayName || 'SYSTEM'} ·{' '}
                            {h.action.replace(/_/g, ' ')}
                          </div>
                          <div className="truncate text-[#94A3B8]">{h.description}</div>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-[#94A3B8] tabular-nums">
                          {formatTimeOnly(h.timestamp)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={refreshAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#111E33] px-3 py-2 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#22D3EE] ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={handleScheduleNext}
              disabled={schedulingBusy}
              className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_-6px_rgba(37,99,235,0.85)] transition-all hover:bg-[#3B82F6] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {schedulingBusy ? 'Scheduling...' : 'Schedule Next Flight'}
            </button>

            {/* Admin Profile Quick Switch */}
            <div ref={profileRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#111E33] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-slate-600"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2563EB]/25 font-mono text-[11px] font-bold text-[#22D3EE]">
                  {role === 'ADMIN' ? 'AD' : 'TC'}
                </span>
                <span className="hidden xl:inline">{role === 'ADMIN' ? 'Admin' : 'ATC'}</span>
              </button>
              {profileMenuOpen && (
                <div className="absolute right-0 z-30 mt-2 w-52 rounded-xl border border-slate-700/80 bg-[#111E33] p-1.5 shadow-2xl">
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[#94A3B8]">
                    Switch Simulator Role
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRole('ADMIN');
                      setProfileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs ${
                      role === 'ADMIN' ? 'bg-[#2563EB]/20 text-[#F8FAFC]' : 'text-[#94A3B8] hover:bg-slate-800'
                    }`}
                  >
                    <span>Airport Admin</span>
                    {role === 'ADMIN' && <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRole('ATC');
                      setProfileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs ${
                      role === 'ATC' ? 'bg-[#2563EB]/20 text-[#F8FAFC]' : 'text-[#94A3B8] hover:bg-slate-800'
                    }`}
                  >
                    <span>Air Traffic Controller</span>
                    {role === 'ATC' && <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main View Area */}
        <main className="flex-1 p-4 sm:p-6">
          {toast && (
            <div
              role="status"
              className={`mb-5 flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm shadow-lg ${
                toast.type === 'success'
                  ? 'border-[#10B981]/35 bg-[#10B981]/12 text-[#6EE7B7]'
                  : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs font-semibold opacity-75 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading && flights.length === 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-xl border border-slate-800 bg-[#111E33] p-4"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  stats={stats}
                  queue={queue}
                  runways={runways}
                  assignments={assignments}
                  history={history}
                  flights={flights}
                  onScheduleNext={handleScheduleNext}
                  schedulingBusy={schedulingBusy}
                  onNavigate={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'flights' && (
                <FlightManagementView
                  flights={flights}
                  assignments={assignments}
                  role={role}
                  initialSearch={flightSearchPrefill}
                  onClearInitialSearch={() => setFlightSearchPrefill('')}
                  onCreate={handleCreateFlight}
                  onUpdate={handleUpdateFlight}
                  onCancelFlight={handleCancelFlight}
                  onRescheduleFlight={handleRescheduleFlight}
                  onDelete={handleDeleteFlight}
                />
              )}

              {activeTab === 'runways' && (
                <RunwayManagementView
                  runways={runways}
                  assignments={assignments}
                  queue={queue}
                  role={role}
                  onCreate={handleCreateRunway}
                  onUpdate={handleUpdateRunway}
                  onDelete={handleDeleteRunway}
                  onReleaseSchedule={handleReleaseSchedule}
                />
              )}

              {activeTab === 'scheduling' && (
                <FlightSchedulingView
                  queue={queue}
                  runways={runways}
                  assignments={assignments}
                  schedulingBusy={schedulingBusy}
                  onScheduleNext={handleScheduleNext}
                  onAssignManual={handleAssignManual}
                  onReleaseSchedule={handleReleaseSchedule}
                />
              )}

              {activeTab === 'timeline' && (
                <TimelineView
                  entries={timeline}
                  runways={runways}
                  onRefresh={refreshAll}
                  refreshing={loading}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsView analytics={analytics} flights={flights} />
              )}

              {activeTab === 'history' && <SchedulingHistoryView history={history} />}

              {activeTab === 'blueprint' && <JavaBlueprintView flights={flights} runways={runways} />}
            </>
          )}
        </main>

        {/* Discreet Academic Simulator Footer */}
        <footer className="border-t border-slate-800/70 bg-[#0C1629]/60 px-6 py-3 text-center text-[11px] text-[#94A3B8] sm:flex sm:items-center sm:justify-between sm:text-left">
          <span>AeroSchedule ATC · Airport Runway & Flight Scheduling System</span>
          <span>Academic Data Structures & Algorithms Simulator (Not a certified real-world ATC system)</span>
        </footer>
      </div>

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111E33] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 id="settings-modal-title" className="text-base font-semibold text-[#F8FAFC]">
                Simulator Operations Settings
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-md p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080F1E]/70 p-3.5">
                <div>
                  <div className="font-medium text-[#F8FAFC]">Auto-Refresh Telemetry (30s)</div>
                  <div className="text-xs text-[#94A3B8]">
                    Periodically poll REST APIs for queue and runway updates
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoRefreshEnabled}
                  onChange={(e) => setAutoRefreshEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#080F1E]/70 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#94A3B8]">Runway Turnaround Buffer</span>
                  <span className="font-mono text-xs font-semibold text-[#22D3EE]">
                    {stats?.turnaroundBufferMinutes ?? 10} minutes
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#94A3B8]">Backend Status</span>
                  <span className="font-mono text-xs font-semibold text-[#10B981]">
                    {health?.status ?? 'OPERATIONAL'}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#94A3B8]">Persistence Mode</span>
                  <span className="font-mono text-xs text-[#F8FAFC]">
                    {health?.database ?? 'PostgreSQL / Synced'}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-[#3B82F6]/30 bg-[#2563EB]/10 p-3 text-xs leading-relaxed text-[#93C5FD]">
                Academic Notice: AeroSchedule ATC is a college Data Structures and Algorithms simulator demonstrating PriorityQueue, FIFO Queue, Multi-Key Comparator Sorting, Greedy Runway Allocation, and HashMap indexing.
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
