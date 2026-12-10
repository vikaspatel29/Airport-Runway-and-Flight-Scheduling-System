import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { BarChart3, Calendar, Download } from 'lucide-react';
import { AnalyticsData, Flight } from '../types/airport';
import { formatDateOnly } from '../utils/format';

interface AnalyticsViewProps {
  analytics: AnalyticsData | null;
  flights: Flight[];
}

export function AnalyticsView({ analytics, flights }: AnalyticsViewProps) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const priorityCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const typeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const runwayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dailyActivityCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const avgWaitCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const filteredFlights = useMemo(() => {
    return flights.filter((f) => {
      const d = formatDateOnly(f.scheduledTime);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    });
  }, [flights, startDate, endDate]);

  const dateFilterActive = Boolean(startDate || endDate);

  const computed = useMemo(() => {
    if (!analytics) return null;
    if (!dateFilterActive) return analytics;

    const nowMs = Date.now();
    let totalWait = 0;
    let waitCount = 0;
    const countMap = new Map<string, number>();
    const waitMap = new Map<string, number[]>();

    for (const f of filteredFlights) {
      const key = formatDateOnly(f.scheduledTime);
      countMap.set(key, (countMap.get(key) ?? 0) + 1);
      if (f.status === 'WAITING') {
        const mins = Math.max(0, (nowMs - new Date(f.createdAt).getTime()) / 60_000);
        totalWait += mins;
        waitCount++;
        const arr = waitMap.get(key) ?? [];
        arr.push(mins);
        waitMap.set(key, arr);
      }
    }

    const dailyActivity = [...countMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, flightCount]) => {
        const waits = waitMap.get(date) ?? [];
        return {
          date,
          flightCount,
          avgWaitMinutes:
            waits.length > 0
              ? Math.round((waits.reduce((s, v) => s + v, 0) / waits.length) * 10) / 10
              : analytics.averageWaitingTimeMinutes,
        };
      });

    return {
      ...analytics,
      totalFlights: filteredFlights.length,
      waitingFlights: filteredFlights.filter((f) => f.status === 'WAITING').length,
      scheduledFlights: filteredFlights.filter((f) => f.status === 'SCHEDULED').length,
      completedFlights: filteredFlights.filter((f) => f.status === 'COMPLETED').length,
      cancelledFlights: filteredFlights.filter((f) => f.status === 'CANCELLED').length,
      emergencyFlights: filteredFlights.filter((f) => f.priority === 'EMERGENCY').length,
      highPriorityFlights: filteredFlights.filter((f) => f.priority === 'HIGH').length,
      normalFlights: filteredFlights.filter((f) => f.priority === 'NORMAL').length,
      arrivalFlights: filteredFlights.filter((f) => f.flightType === 'ARRIVAL').length,
      departureFlights: filteredFlights.filter((f) => f.flightType === 'DEPARTURE').length,
      averageWaitingTimeMinutes:
        waitCount > 0
          ? Math.round((totalWait / waitCount) * 10) / 10
          : analytics.averageWaitingTimeMinutes,
      dailyActivity,
    };
  }, [analytics, dateFilterActive, filteredFlights]);

  useEffect(() => {
    if (!computed) return;

    const charts: Chart[] = [];
    const tooltipTheme = {
      backgroundColor: '#0C1629',
      borderColor: 'rgba(148, 163, 184, 0.25)',
      borderWidth: 1,
      titleColor: '#F8FAFC',
      bodyColor: '#CBD5E1',
    };

    // 1. Flight distribution by priority
    if (priorityCanvasRef.current) {
      charts.push(
        new Chart(priorityCanvasRef.current, {
          type: 'doughnut',
          data: {
            labels: ['Emergency', 'High Priority', 'Normal'],
            datasets: [
              {
                data: [
                  computed.emergencyFlights,
                  computed.highPriorityFlights,
                  computed.normalFlights,
                ],
                backgroundColor: ['#EF4444', '#F59E0B', '#3B82F6'],
                borderColor: '#111E33',
                borderWidth: 2,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { color: '#CBD5E1', font: { family: 'Manrope' } } },
              tooltip: tooltipTheme,
            },
          },
        })
      );
    }

    // 2. Flight distribution by type (Arrival / Departure)
    if (typeCanvasRef.current) {
      charts.push(
        new Chart(typeCanvasRef.current, {
          type: 'doughnut',
          data: {
            labels: ['Arrival', 'Departure'],
            datasets: [
              {
                data: [computed.arrivalFlights, computed.departureFlights],
                backgroundColor: ['#22D3EE', '#2563EB'],
                borderColor: '#111E33',
                borderWidth: 2,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { color: '#CBD5E1', font: { family: 'Manrope' } } },
              tooltip: tooltipTheme,
            },
          },
        })
      );
    }

    // 3. Runway utilization chart
    if (runwayCanvasRef.current) {
      charts.push(
        new Chart(runwayCanvasRef.current, {
          type: 'bar',
          data: {
            labels: computed.runwayBreakdown.map((r) => r.runwayName),
            datasets: [
              {
                label: 'Allocated Minutes',
                data: computed.runwayBreakdown.map((r) => r.totalMinutes),
                backgroundColor: '#3B82F6',
                borderRadius: 5,
              },
              {
                label: 'Flights Assigned',
                data: computed.runwayBreakdown.map((r) => r.assignedCount),
                backgroundColor: '#22D3EE',
                borderRadius: 5,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { color: '#CBD5E1', font: { family: 'Manrope' } } },
              tooltip: tooltipTheme,
            },
            scales: {
              x: { ticks: { color: '#94A3B8' }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { color: '#94A3B8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
            },
          },
        })
      );
    }

    // 4. Daily flight activity
    if (dailyActivityCanvasRef.current) {
      const activity = computed.dailyActivity.length > 0
        ? computed.dailyActivity
        : [{ date: formatDateOnly(new Date().toISOString()), flightCount: computed.totalFlights, avgWaitMinutes: computed.averageWaitingTimeMinutes }];
      charts.push(
        new Chart(dailyActivityCanvasRef.current, {
          type: 'bar',
          data: {
            labels: activity.map((d) => d.date),
            datasets: [
              {
                label: 'Scheduled Flights',
                data: activity.map((d) => d.flightCount),
                backgroundColor: '#10B981',
                borderRadius: 6,
                maxBarThickness: 48,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: tooltipTheme,
            },
            scales: {
              x: { ticks: { color: '#94A3B8' }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { precision: 0, color: '#94A3B8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
            },
          },
        })
      );
    }

    // 5. Average waiting time trend
    if (avgWaitCanvasRef.current) {
      const activity = computed.dailyActivity.length > 0
        ? computed.dailyActivity
        : [{ date: formatDateOnly(new Date().toISOString()), flightCount: computed.totalFlights, avgWaitMinutes: computed.averageWaitingTimeMinutes }];
      charts.push(
        new Chart(avgWaitCanvasRef.current, {
          type: 'line',
          data: {
            labels: activity.map((d) => d.date),
            datasets: [
              {
                label: 'Avg Wait Time (min)',
                data: activity.map((d) => d.avgWaitMinutes),
                borderColor: '#F59E0B',
                backgroundColor: 'rgba(245, 158, 11, 0.18)',
                fill: true,
                tension: 0.3,
                pointRadius: 4,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { color: '#CBD5E1', font: { family: 'Manrope' } } },
              tooltip: tooltipTheme,
            },
            scales: {
              x: { ticks: { color: '#94A3B8' }, grid: { display: false } },
              y: { beginAtZero: true, ticks: { color: '#94A3B8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
            },
          },
        })
      );
    }

    return () => {
      charts.forEach((c) => c.destroy());
    };
  }, [computed]);

  function exportCsv() {
    if (!computed) return;
    const rows = [
      ['Metric', 'Value'],
      ['Total Flights Processed', String(computed.totalFlights)],
      ['Average Waiting Time (min)', String(computed.averageWaitingTimeMinutes)],
      ['Total Emergency Flights', String(computed.emergencyFlights)],
      ['Runway Utilization (%)', String(computed.runwayUtilizationPercent)],
      ['Completed Flights', String(computed.completedFlights)],
      ['Cancelled Flights', String(computed.cancelledFlights)],
      ['Scheduling Conflicts', String(computed.schedulingConflictsCount)],
      [],
      ['Flight Number', 'Airline', 'Source', 'Destination', 'Type', 'Priority', 'Status', 'Scheduled Time', 'Duration (min)'],
      ...filteredFlights.map((f) => [
        f.flightNumber,
        f.airline,
        f.source,
        f.destination,
        f.flightType,
        f.priority,
        f.status,
        f.scheduledTime,
        String(f.estimatedDuration),
      ]),
    ];

    const csvContent = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aeroschedule-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!computed) {
    return (
      <div className="aviation-surface rounded-xl p-8 text-center text-sm text-[#94A3B8]">
        Loading scheduling analytics from backend...
      </div>
    );
  }

  const sevenMetrics = [
    {
      label: 'Total Flights Processed',
      value: computed.totalFlights,
      sub: `${computed.arrivalFlights} arrival · ${computed.departureFlights} departure`,
      color: 'text-[#F8FAFC]',
    },
    {
      label: 'Average Waiting Time',
      value: `${computed.averageWaitingTimeMinutes} min`,
      sub: 'Live database timestamp delta',
      color: 'text-[#F59E0B]',
    },
    {
      label: 'Total Emergency Flights',
      value: computed.emergencyFlights,
      sub: `${computed.highPriorityFlights} high priority`,
      color: 'text-[#EF4444]',
    },
    {
      label: 'Runway Utilization',
      value: `${computed.runwayUtilizationPercent}%`,
      sub: `${computed.occupiedRunways} occupied / ${computed.availableRunways + computed.occupiedRunways} open`,
      color: 'text-[#22D3EE]',
    },
    {
      label: 'Completed Flights',
      value: computed.completedFlights,
      sub: 'Released from active runways',
      color: 'text-[#10B981]',
    },
    {
      label: 'Cancelled Flights',
      value: computed.cancelledFlights,
      sub: 'Removed from queue',
      color: 'text-[#94A3B8]',
    },
    {
      label: 'Scheduling Conflicts',
      value: computed.schedulingConflictsCount,
      sub: '10m buffer & deferral blocks',
      color: 'text-[#3B82F6]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header with Date Range Filter & Export CSV */}
      <section className="aviation-surface flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
            <BarChart3 className="h-4 w-4" />
            <span>Operational Telemetry & Chart.js Reports</span>
          </div>
          <h2 className="mt-1 text-base font-bold text-[#F8FAFC]">Analytics & Performance Reports</h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Computed from live flight, runway, assignment, and scheduling conflict records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#080F1E] px-3 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" />
            <input
              type="date"
              aria-label="Filter analytics start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-transparent font-mono text-xs text-[#F8FAFC] focus:outline-none"
            />
            <span className="text-[#94A3B8]">to</span>
            <input
              type="date"
              aria-label="Filter analytics end date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-transparent font-mono text-xs text-[#F8FAFC] focus:outline-none"
            />
            {dateFilterActive && (
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="text-[11px] font-semibold text-[#22D3EE] hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </section>

      {/* 7 Required Key Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {sevenMetrics.map((m) => (
          <div key={m.label} className="aviation-surface rounded-xl p-4">
            <div className="text-[11px] font-medium text-[#94A3B8]">{m.label}</div>
            <div className={`mt-2 font-mono text-2xl font-bold tabular-nums ${m.color}`}>
              {m.value}
            </div>
            <div className="mt-1 text-[11px] text-[#94A3B8]">{m.sub}</div>
          </div>
        ))}
      </section>

      {/* Priority & Flight Type Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="aviation-surface rounded-xl p-5">
          <h3 className="border-b border-slate-800 pb-3 text-sm font-semibold text-[#F8FAFC]">
            Flight Distribution by Priority
          </h3>
          <div className="mt-4 h-64">
            <canvas ref={priorityCanvasRef} />
          </div>
        </div>

        <div className="aviation-surface rounded-xl p-5">
          <h3 className="border-b border-slate-800 pb-3 text-sm font-semibold text-[#F8FAFC]">
            Flight Distribution by Type (Arrival vs Departure)
          </h3>
          <div className="mt-4 h-64">
            <canvas ref={typeCanvasRef} />
          </div>
        </div>
      </section>

      {/* Daily Flight Activity & Average Waiting Time Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="aviation-surface rounded-xl p-5">
          <h3 className="border-b border-slate-800 pb-3 text-sm font-semibold text-[#F8FAFC]">
            Daily Flight Activity
          </h3>
          <div className="mt-4 h-64">
            <canvas ref={dailyActivityCanvasRef} />
          </div>
        </div>

        <div className="aviation-surface rounded-xl p-5">
          <h3 className="border-b border-slate-800 pb-3 text-sm font-semibold text-[#F8FAFC]">
            Average Waiting Time (Minutes)
          </h3>
          <div className="mt-4 h-64">
            <canvas ref={avgWaitCanvasRef} />
          </div>
        </div>
      </section>

      {/* Runway Utilization Chart */}
      <section className="aviation-surface rounded-xl p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">
            Runway Utilization & Allocated Minutes
          </h3>
          <span className="font-mono text-xs text-[#94A3B8]">
            Maintenance Runways: {computed.maintenanceRunways}
          </span>
        </div>
        <div className="mt-4 h-68">
          <canvas ref={runwayCanvasRef} />
        </div>
      </section>
    </div>
  );
}
