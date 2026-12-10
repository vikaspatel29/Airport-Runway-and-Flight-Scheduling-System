import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  Plane,
  PlaneTakeoff,
  Radio,
  Route,
  ShieldAlert,
} from 'lucide-react';
import {
  DashboardStats,
  Flight,
  FlightSchedule,
  QueueOverview,
  Runway,
  SchedulingHistoryItem,
} from '../types/airport';
import {
  formatDateTime,
  priorityChipClass,
  runwayStatusChipClass,
  statusChipClass,
} from '../utils/format';

interface DashboardViewProps {
  stats: DashboardStats | null;
  queue: QueueOverview | null;
  runways: Runway[];
  assignments: FlightSchedule[];
  history: SchedulingHistoryItem[];
  flights: Flight[];
  onScheduleNext: () => void;
  schedulingBusy: boolean;
  onNavigate: (tab: 'flights' | 'runways' | 'scheduling' | 'history' | 'timeline' | 'analytics') => void;
}

export function DashboardView({
  stats,
  queue,
  runways,
  assignments,
  history,
  flights,
  onScheduleNext,
  schedulingBusy,
  onNavigate,
}: DashboardViewProps) {
  const emergencyWaiting = queue?.emergencyQueue ?? [];
  const activeAssignments = assignments.filter((a) => a.schedulingStatus === 'ACTIVE');
  const prioritySummary = queue?.priorityQueue.slice(0, 6) ?? [];

  const statusChartCanvas = useRef<HTMLCanvasElement | null>(null);
  const statusChartInstance = useRef<Chart | null>(null);

  const waitingCount = stats?.waitingFlights ?? 0;
  const scheduledCount = stats?.scheduledFlights ?? 0;
  const activeCount = activeAssignments.length;
  const completedCount = stats?.completedFlights ?? 0;

  useEffect(() => {
    if (!statusChartCanvas.current) return;
    if (statusChartInstance.current) {
      statusChartInstance.current.destroy();
    }

    statusChartInstance.current = new Chart(statusChartCanvas.current, {
      type: 'bar',
      data: {
        labels: ['Waiting', 'Scheduled', 'Active Runway', 'Completed'],
        datasets: [
          {
            label: 'Flights',
            data: [waitingCount, scheduledCount, activeCount, completedCount],
            backgroundColor: ['#F59E0B', '#3B82F6', '#22D3EE', '#10B981'],
            borderRadius: 6,
            maxBarThickness: 44,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0C1629',
            borderColor: 'rgba(148, 163, 184, 0.25)',
            borderWidth: 1,
            titleColor: '#F8FAFC',
            bodyColor: '#CBD5E1',
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#94A3B8', font: { family: 'Manrope', size: 11 } },
          },
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0,
              color: '#94A3B8',
              font: { family: 'JetBrains Mono', size: 11 },
            },
            grid: { color: 'rgba(148, 163, 184, 0.1)' },
          },
        },
      },
    });

    return () => {
      statusChartInstance.current?.destroy();
    };
  }, [waitingCount, scheduledCount, activeCount, completedCount]);

  const operationalRunways = Math.max((stats?.availableRunways ?? 0) + (stats?.occupiedRunways ?? 0), 1);
  const utilizationPct = Math.round(((stats?.occupiedRunways ?? 0) / operationalRunways) * 100);

  const kpis = [
    {
      label: 'Total Flights',
      value: stats?.totalFlights ?? 0,
      subtitle: `${completedCount} completed operations`,
      icon: Plane,
      accent: 'text-[#3B82F6] bg-[#3B82F6]/15 border-[#3B82F6]/30',
      valueColor: 'text-[#F8FAFC]',
    },
    {
      label: 'Scheduled Flights',
      value: scheduledCount,
      subtitle: `${activeCount} active on runway`,
      icon: PlaneTakeoff,
      accent: 'text-[#22D3EE] bg-[#22D3EE]/15 border-[#22D3EE]/30',
      valueColor: 'text-[#22D3EE]',
    },
    {
      label: 'Waiting Flights',
      value: waitingCount,
      subtitle: 'Queued in Min-Heap',
      icon: Clock,
      accent: 'text-[#F59E0B] bg-[#F59E0B]/15 border-[#F59E0B]/30',
      valueColor: 'text-[#FCD34D]',
    },
    {
      label: 'Emergency Flights',
      value: stats?.emergencyFlights ?? 0,
      subtitle: `${emergencyWaiting.length} waiting dispatch`,
      icon: ShieldAlert,
      accent: 'text-[#EF4444] bg-[#EF4444]/15 border-[#EF4444]/35',
      valueColor: emergencyWaiting.length > 0 ? 'text-[#EF4444]' : 'text-[#F8FAFC]',
    },
    {
      label: 'Available Runways',
      value: stats?.availableRunways ?? 0,
      subtitle: `${stats?.maintenanceRunways ?? 0} in maintenance`,
      icon: CheckCircle2,
      accent: 'text-[#10B981] bg-[#10B981]/15 border-[#10B981]/30',
      valueColor: 'text-[#10B981]',
    },
    {
      label: 'Occupied Runways',
      value: stats?.occupiedRunways ?? 0,
      subtitle: `${stats?.turnaroundBufferMinutes ?? 10}m turnaround buffer`,
      icon: Radio,
      accent: 'text-[#3B82F6] bg-[#2563EB]/15 border-[#3B82F6]/35',
      valueColor: 'text-[#93C5FD]',
    },
  ];

  const totalRunwaysSafe = Math.max(runways.length, 1);
  const runwayStatusRows = [
    { label: 'Available', count: stats?.availableRunways ?? 0, barColor: 'bg-[#10B981]' },
    { label: 'Occupied', count: stats?.occupiedRunways ?? 0, barColor: 'bg-[#3B82F6]' },
    { label: 'Maintenance', count: stats?.maintenanceRunways ?? 0, barColor: 'bg-[#F59E0B]' },
  ];

  return (
    <div className="space-y-6">
      {/* Command Center Hero Header */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800/80 bg-[#111E33]/90 px-5 py-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Airport Operations Command Center
          </h2>
          <p className="mt-0.5 text-sm text-[#94A3B8]">
            Monitor flights, manage runways and optimize scheduling.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('timeline')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0C1629] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-slate-600 hover:bg-slate-800"
          >
            <span>Flight Timeline</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#22D3EE]" />
          </button>
          <button
            type="button"
            onClick={onScheduleNext}
            disabled={schedulingBusy}
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3B82F6] disabled:opacity-50"
          >
            {schedulingBusy ? 'Allocating Runway...' : 'Dispatch Next Priority Flight'}
          </button>
        </div>
      </section>

      {/* Emergency Alert Panel */}
      {emergencyWaiting.length > 0 && (
        <section
          role="alert"
          aria-label="Emergency Flight Alerts"
          className="rounded-xl border border-[#EF4444]/45 bg-[#EF4444]/12 p-4 shadow-[0_0_25px_-10px_rgba(239,68,68,0.65)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/20 text-[#EF4444]">
                <AlertOctagon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#FCA5A5]">
                  Emergency Priority Alert · {emergencyWaiting.length} Emergency Flight
                  {emergencyWaiting.length > 1 ? 's' : ''} Awaiting Runway Clearance
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {emergencyWaiting.map((ef) => (
                    <span
                      key={ef.id}
                      className="rounded-md border border-[#EF4444]/35 bg-[#080F1E]/75 px-2.5 py-1 font-mono text-xs text-[#F8FAFC]"
                    >
                      {ef.flightNumber} · {ef.flightType} · {ef.source} → {ef.destination} ·{' '}
                      {formatDateTime(ef.scheduledTime)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onScheduleNext}
              disabled={schedulingBusy}
              className="rounded-lg bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-600 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {schedulingBusy ? 'Dispatching...' : 'Dispatch Emergency Next'}
            </button>
          </div>
        </section>
      )}

      {/* 6 KPI Summary Cards */}
      <section aria-label="Operational Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="aviation-surface rounded-xl p-4 transition-all duration-150 hover:border-slate-600/70"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#94A3B8]">{item.label}</span>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${item.accent}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className={`mt-2.5 font-mono text-3xl font-bold tabular-nums ${item.valueColor}`}>
                {item.value}
              </div>
              <div className="mt-1 text-xs text-[#94A3B8]">{item.subtitle}</div>
            </div>
          );
        })}
      </section>

      {/* Flight Status Analytics Chart + Runway Utilization */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="aviation-surface rounded-xl p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">Flight Status Analytics</h3>
              <p className="text-xs text-[#94A3B8]">
                Real-time distribution across Waiting, Scheduled, Active, and Completed states
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
            >
              Full Reports
            </button>
          </div>
          <div className="mt-4 h-56">
            <canvas ref={statusChartCanvas} aria-label="Flight Status Analytics Chart" />
          </div>
        </div>

        <div className="aviation-surface rounded-xl p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">Runway Utilization</h3>
              <p className="text-xs text-[#94A3B8]">
                Active operational occupancy ({utilizationPct}% of open runways in use)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('runways')}
              className="text-xs font-semibold text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
            >
              Runway Control
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {runwayStatusRows.map((bar) => {
              const pct = Math.round((bar.count / totalRunwaysSafe) * 100);
              return (
                <div key={bar.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#F8FAFC]">{bar.label}</span>
                    <span className="font-mono text-[#94A3B8] tabular-nums">
                      {bar.count} / {runways.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#080F1E]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${bar.barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-800 pt-4 sm:grid-cols-3">
            {runways.slice(0, 6).map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#080F1E]/70 px-2.5 py-2 text-xs"
              >
                <span className="font-mono font-semibold text-[#F8FAFC]">{r.runwayName}</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${runwayStatusChipClass(r.status)}`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Priority Queue Panel + Recent Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="aviation-surface overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <Layers className="h-4 w-4 text-[#22D3EE]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Priority Queue Panel</h3>
                <p className="text-xs text-[#94A3B8]">
                  Next flights ranked by Min-Heap comparator (Emergency → High → Normal)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scheduling')}
              className="text-xs font-semibold text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
            >
              Smart Scheduling
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0C1629] text-xs font-semibold text-[#94A3B8]">
                  <th className="px-5 py-2.5">Rank</th>
                  <th className="px-4 py-2.5">Flight</th>
                  <th className="px-4 py-2.5">Priority</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-5 py-2.5 text-right">Scheduled Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {prioritySummary.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-[#94A3B8]">
                      All queued flights have been dispatched.
                    </td>
                  </tr>
                ) : (
                  prioritySummary.map((f, idx) => (
                    <tr key={f.id} className="transition-colors hover:bg-slate-800/40">
                      <td className="px-5 py-2.5 font-mono text-xs text-[#22D3EE] tabular-nums">
                        #{idx + 1}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#F8FAFC]">
                        {f.flightNumber}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${priorityChipClass(f.priority)}`}>
                          {f.priority}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#94A3B8]">{f.flightType}</td>
                      <td className="px-5 py-2.5 text-right font-mono text-xs text-[#94A3B8] tabular-nums">
                        {formatDateTime(f.scheduledTime)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="aviation-surface overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <Route className="h-4 w-4 text-[#3B82F6]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Recent Activity</h3>
                <p className="text-xs text-[#94A3B8]">
                  Live audit log of scheduling, runway, and flight updates
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
            >
              Full History
            </button>
          </div>
          <div className="divide-y divide-slate-800/70">
            {history.slice(0, 6).length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-[#94A3B8]">
                No scheduling activity recorded yet.
              </p>
            ) : (
              history.slice(0, 6).map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#F8FAFC]">
                        {item.flightNumber || item.runwayName || 'SYSTEM'}
                      </span>
                      <span className="rounded border border-slate-700 bg-[#080F1E] px-1.5 py-0.5 text-[10px] font-medium text-[#22D3EE]">
                        {item.action.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-[#94A3B8]">{item.description}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    {formatDateTime(item.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Active & Registered Flights Table */}
      <section className="aviation-surface overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">Live Operations Overview</h3>
            <p className="text-xs text-[#94A3B8]">
              {activeAssignments.length} active runway assignment(s) across {flights.length} registered flights
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('flights')}
              className="text-xs font-semibold text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
            >
              Flight Operations
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scheduling')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline whitespace-nowrap shrink-0"
            >
              Open Scheduler
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0C1629] text-xs font-semibold text-[#94A3B8]">
                <th className="px-5 py-2.5">Flight</th>
                <th className="px-4 py-2.5">Airline</th>
                <th className="px-4 py-2.5">Route</th>
                <th className="px-4 py-2.5">Priority</th>
                <th className="px-4 py-2.5">Assigned Runway</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Scheduled Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {flights.slice(0, 8).map((flight) => {
                const assignment = activeAssignments.find((a) => a.flight.id === flight.id);
                return (
                  <tr key={flight.id} className="transition-colors hover:bg-slate-800/40">
                    <td className="px-5 py-2.5 font-mono font-semibold text-[#F8FAFC]">
                      {flight.flightNumber}
                    </td>
                    <td className="px-4 py-2.5 text-[#F8FAFC]">{flight.airline}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#94A3B8]">
                      {flight.source} → {flight.destination}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${priorityChipClass(flight.priority)}`}>
                        {flight.priority}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#22D3EE]">
                      {assignment ? assignment.runway.runwayName : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${statusChipClass(flight.status)}`}>
                        {flight.status}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono text-xs text-[#94A3B8] tabular-nums">
                      {formatDateTime(flight.scheduledTime)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
