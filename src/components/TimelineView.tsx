import { useMemo, useState } from 'react';
import { Calendar, GanttChart, RefreshCw, Route } from 'lucide-react';
import { Runway, TimelineEntry } from '../types/airport';
import {
  formatDateOnly,
  formatDateTime,
  formatTimeOnly,
  priorityChipClass,
  runwayStatusChipClass,
  statusChipClass,
} from '../utils/format';

interface TimelineViewProps {
  entries: TimelineEntry[];
  runways: Runway[];
  onRefresh: () => void;
  refreshing: boolean;
}

export function TimelineView({ entries, runways, onRefresh, refreshing }: TimelineViewProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'WAITING' | 'SCHEDULED' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [runwayFilter, setRunwayFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [selectedEntry, setSelectedEntry] = useState<TimelineEntry | null>(null);

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (runwayFilter !== 'ALL') {
        if (runwayFilter === 'UNASSIGNED') {
          if (e.runwayId !== null) return false;
        } else if (String(e.runwayId) !== runwayFilter) {
          return false;
        }
      }
      if (dateFilter && formatDateOnly(e.startTime) !== dateFilter) return false;
      return true;
    });
  }, [entries, statusFilter, runwayFilter, dateFilter]);

  const { minMs, totalSpanMs, axisTicks } = useMemo(() => {
    const baseEntries = filtered.length > 0 ? filtered : entries;
    if (baseEntries.length === 0) {
      const now = Date.now();
      return {
        minMs: now,
        totalSpanMs: 90 * 60_000,
        axisTicks: [0, 0.25, 0.5, 0.75, 1].map((p) => ({
          pct: p * 100,
          label: formatTimeOnly(new Date(now + p * 90 * 60_000).toISOString()),
        })),
      };
    }
    let min = Infinity;
    let max = -Infinity;
    for (const e of baseEntries) {
      const s = new Date(e.startTime).getTime();
      const end = new Date(e.endTime).getTime();
      if (s < min) min = s;
      if (end > max) max = end;
    }
    const span = Math.max(max - min, 45 * 60_000);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => ({
      pct: p * 100,
      label: formatTimeOnly(new Date(min + p * span).toISOString()),
    }));
    return { minMs: min, totalSpanMs: span, axisTicks: ticks };
  }, [filtered, entries]);

  // Build vertical swimlane rows: each runway + Unassigned Queue
  const lanes = useMemo(() => {
    const list: Array<{
      key: string;
      title: string;
      subtitle: string;
      status?: Runway['status'];
      items: TimelineEntry[];
    }> = [];

    for (const r of runways) {
      if (runwayFilter !== 'ALL' && runwayFilter !== String(r.id)) continue;
      list.push({
        key: `r-${r.id}`,
        title: r.runwayName,
        subtitle: r.runwayType,
        status: r.status,
        items: filtered.filter((e) => e.runwayId === r.id),
      });
    }

    if (runwayFilter === 'ALL' || runwayFilter === 'UNASSIGNED') {
      list.push({
        key: 'unassigned',
        title: 'Waiting Queue',
        subtitle: 'Pending Slot',
        items: filtered.filter((e) => e.runwayId === null),
      });
    }
    return list;
  }, [runways, filtered, runwayFilter]);

  function blockClass(entry: TimelineEntry): string {
    if (entry.status === 'COMPLETED') {
      return 'border-[#10B981]/60 bg-[#10B981]/25 text-[#6EE7B7]';
    }
    switch (entry.priority) {
      case 'EMERGENCY':
        return 'border-[#EF4444]/80 bg-[#EF4444]/30 text-[#FECACA] shadow-[0_0_16px_-4px_rgba(239,68,68,0.6)]';
      case 'HIGH':
        return 'border-[#F59E0B]/70 bg-[#F59E0B]/25 text-[#FDE68A]';
      case 'NORMAL':
        return 'border-[#3B82F6]/70 bg-[#2563EB]/30 text-[#DBEAFE]';
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <section className="aviation-surface rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
              <GanttChart className="h-4 w-4" />
              <span>Runway Occupancy & Slot Window Visualization</span>
            </div>
            <h2 className="mt-1 text-base font-bold text-[#F8FAFC]">Flight Scheduling Timeline</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Compare runway lanes across time, verify 10-minute turnaround gaps, and monitor waiting vs active flights.
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080F1E] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] hover:border-slate-500 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#22D3EE] ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Timeline</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#080F1E] px-2.5 py-1.5">
              <Route className="h-3.5 w-3.5 text-[#94A3B8]" />
              <select
                aria-label="Filter timeline by runway"
                value={runwayFilter}
                onChange={(e) => setRunwayFilter(e.target.value)}
                className="bg-transparent text-xs text-[#F8FAFC] focus:outline-none"
              >
                <option value="ALL" className="bg-[#080F1E]">All Runways & Queue</option>
                {runways.map((r) => (
                  <option key={r.id} value={String(r.id)} className="bg-[#080F1E]">
                    {r.runwayName} ({r.runwayType})
                  </option>
                ))}
                <option value="UNASSIGNED" className="bg-[#080F1E]">Waiting Queue Only</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#080F1E] px-2.5 py-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" />
              <input
                type="date"
                aria-label="Filter timeline by date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="bg-transparent font-mono text-xs text-[#F8FAFC] focus:outline-none"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-[11px] text-[#22D3EE] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#080F1E] p-1">
            {(['ALL', 'WAITING', 'SCHEDULED', 'ACTIVE', 'COMPLETED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === tab
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Runway Swimlane Gantt Chart */}
      <section className="aviation-surface overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <span className="text-sm font-semibold text-[#F8FAFC]">
            Runway Swimlane Gantt ({filtered.length} flights)
          </span>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#EF4444]" /> Emergency
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#F59E0B]" /> High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#3B82F6]" /> Normal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#10B981]" /> Completed
            </span>
          </div>
        </div>

        <div className="overflow-x-auto p-5">
          <div className="min-w-[760px]">
            {/* Time Axis Header */}
            <div className="mb-3 flex items-center">
              <div className="w-44 shrink-0 pr-4 text-xs font-semibold text-[#94A3B8]">
                Runway Lane
              </div>
              <div className="relative h-6 flex-1 border-b border-slate-800">
                {axisTicks.map((t, idx) => (
                  <span
                    key={idx}
                    className="absolute top-0 -translate-x-1/2 font-mono text-[11px] text-[#94A3B8] tabular-nums"
                    style={{ left: `${Math.min(96, Math.max(4, t.pct))}%` }}
                  >
                    {t.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Swimlanes */}
            <div className="space-y-3">
              {lanes.map((lane) => {
                const isMaintenance = lane.status === 'MAINTENANCE';
                return (
                  <div key={lane.key} className="flex items-stretch gap-4">
                    <div className="flex w-40 shrink-0 flex-col justify-center rounded-lg border border-slate-800 bg-[#080F1E]/80 px-3 py-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-bold text-[#F8FAFC]">
                          {lane.title}
                        </span>
                        {lane.status && (
                          <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${runwayStatusChipClass(lane.status)}`}>
                            {lane.status === 'MAINTENANCE' ? 'MAINT' : lane.status}
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 text-[11px] text-[#94A3B8]">{lane.subtitle}</span>
                    </div>

                    <div
                      className={`relative min-h-[56px] flex-1 overflow-hidden rounded-lg border border-slate-800/80 ${
                        isMaintenance ? 'maintenance-stripes' : 'bg-[#080F1E]/75'
                      }`}
                    >
                      {/* Vertical grid guides */}
                      {axisTicks.map((t, idx) => (
                        <div
                          key={idx}
                          className="pointer-events-none absolute inset-y-0 border-l border-slate-800/60"
                          style={{ left: `${t.pct}%` }}
                        />
                      ))}

                      {isMaintenance && lane.items.length === 0 && (
                        <div className="flex h-full items-center justify-center text-xs font-medium text-[#FCD34D]/80">
                          Runway Closed for Scheduled Maintenance
                        </div>
                      )}

                      {!isMaintenance && lane.items.length === 0 && (
                        <div className="flex h-full items-center px-4 text-xs text-slate-600">
                          No flights in current filter window
                        </div>
                      )}

                      {lane.items.map((item, idx) => {
                        const startMs = new Date(item.startTime).getTime();
                        const endMs = new Date(item.endTime).getTime();
                        const leftPct = Math.max(0, Math.min(88, ((startMs - minMs) / totalSpanMs) * 100));
                        const widthPct = Math.max(9, Math.min(100 - leftPct, ((endMs - startMs) / totalSpanMs) * 100));
                        const rowOffset = lane.key === 'unassigned' ? (idx % 3) * 4 : 0;

                        return (
                          <button
                            key={item.flightId}
                            type="button"
                            onClick={() => setSelectedEntry(item)}
                            style={{
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                              top: `${6 + rowOffset}px`,
                            }}
                            title={`${item.flightNumber} · ${item.priority} · ${formatTimeOnly(item.startTime)}–${formatTimeOnly(item.endTime)} (${item.status})`}
                            className={`absolute flex h-10 flex-col justify-center overflow-hidden rounded-md border px-2 text-left transition-transform hover:z-10 hover:scale-[1.02] ${blockClass(
                              item
                            )}`}
                          >
                            <div className="flex items-center justify-between gap-1 font-mono text-[11px] font-bold">
                              <span className="truncate">{item.flightNumber}</span>
                              <span className="hidden text-[9px] opacity-85 sm:inline">{item.status}</span>
                            </div>
                            <div className="truncate font-mono text-[10px] opacity-85 tabular-nums">
                              {formatTimeOnly(item.startTime)}–{formatTimeOnly(item.endTime)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {selectedEntry && (
          <div className="border-t border-slate-800 bg-[#0C1629] px-5 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-sm font-bold text-[#F8FAFC]">
                  {selectedEntry.flightNumber}
                </span>
                <span className="text-[#94A3B8]">{selectedEntry.airline}</span>
                <span className="font-mono text-[#22D3EE]">
                  {selectedEntry.source} → {selectedEntry.destination}
                </span>
                <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${priorityChipClass(selectedEntry.priority)}`}>
                  {selectedEntry.priority}
                </span>
                <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${statusChipClass(selectedEntry.status)}`}>
                  {selectedEntry.status}
                </span>
                <span className="font-mono text-[#94A3B8] tabular-nums">
                  {selectedEntry.runwayName} · {formatDateTime(selectedEntry.startTime)} –{' '}
                  {formatDateTime(selectedEntry.endTime)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                Close Inspector
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Detailed Schedule Table */}
      <section className="aviation-surface overflow-hidden rounded-xl">
        <div className="border-b border-slate-800 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">Chronological Flight Slot Ledger</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0C1629] text-xs font-semibold text-[#94A3B8]">
                <th className="px-5 py-2.5">Flight</th>
                <th className="px-4 py-2.5">Route</th>
                <th className="px-4 py-2.5">Priority</th>
                <th className="px-4 py-2.5">Runway</th>
                <th className="px-4 py-2.5">Start Time</th>
                <th className="px-4 py-2.5">End Time</th>
                <th className="px-5 py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-[#94A3B8]">
                    No flights match the selected timeline filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.flightId} className="hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-mono font-semibold text-[#F8FAFC]">
                      {item.flightNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#94A3B8]">
                      {item.source} → {item.destination}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${priorityChipClass(item.priority)}`}>
                        {item.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#22D3EE]">
                      {item.runwayName}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#94A3B8] tabular-nums">
                      {formatDateTime(item.startTime)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#94A3B8] tabular-nums">
                      {formatDateTime(item.endTime)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${statusChipClass(item.status)}`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
