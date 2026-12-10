import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Calendar, ChevronLeft, ChevronRight, History, Search } from 'lucide-react';
import { SchedulingHistoryItem } from '../types/airport';
import { formatDateOnly, formatDateTime, statusChipClass } from '../utils/format';

interface SchedulingHistoryViewProps {
  history: SchedulingHistoryItem[];
}

const PAGE_SIZE = 10;

export function SchedulingHistoryView({ history }: SchedulingHistoryViewProps) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const actionOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of history) {
      set.add(item.action);
    }
    return [...set].sort();
  }, [history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      const matchesText =
        !q ||
        (item.flightNumber ?? '').toLowerCase().includes(q) ||
        (item.runwayName ?? '').toLowerCase().includes(q) ||
        item.action.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      const matchesAction = actionFilter === 'ALL' || item.action === actionFilter;
      const matchesDate = !dateFilter || formatDateOnly(item.timestamp) === dateFilter;
      return matchesText && matchesAction && matchesDate;
    });
  }, [history, search, actionFilter, dateFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, actionFilter, dateFilter, history.length]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  return (
    <section className="aviation-surface overflow-hidden rounded-xl">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <History className="h-4 w-4 text-[#22D3EE]" />
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">
              Scheduling History ({filtered.length})
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Immutable audit log of flight registrations, assignments, reschedules, conflicts, and clearances
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search flight, runway, action..."
              className="w-56 rounded-lg border border-slate-700/80 bg-[#080F1E] py-1.5 pr-3 pl-8 text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#080F1E] px-2.5 py-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" />
            <input
              type="date"
              aria-label="Filter history by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-transparent font-mono text-xs text-[#F8FAFC] focus:outline-none"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-[11px] font-semibold text-[#22D3EE] hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <select
            aria-label="Filter history by action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-lg border border-slate-700/80 bg-[#080F1E] px-3 py-1.5 text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
          >
            <option value="ALL">All Actions</option>
            {actionOptions.map((act) => (
              <option key={act} value={act}>
                {act.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 7-Column Audit Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-[#0C1629] text-xs font-semibold text-[#94A3B8]">
              <th className="px-5 py-2.5">Flight Number</th>
              <th className="px-4 py-2.5">Runway</th>
              <th className="px-4 py-2.5">Action</th>
              <th className="px-4 py-2.5">Previous Status</th>
              <th className="px-4 py-2.5">New Status</th>
              <th className="px-4 py-2.5">Timestamp</th>
              <th className="px-5 py-2.5">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-sm text-[#94A3B8]">
                  No scheduling history entries match the current filters.
                </td>
              </tr>
            ) : (
              paginated.map((item) => {
                const prev = item.previousStatus || '—';
                const next = item.newStatus || item.schedulingStatus || '—';
                return (
                  <tr key={item.id} className="transition-colors hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-mono font-semibold text-[#F8FAFC]">
                      {item.flightNumber || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#22D3EE]">
                      {item.runwayName || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded border border-slate-700 bg-[#080F1E] px-2 py-0.5 font-mono text-[11px] font-medium text-[#F8FAFC]">
                        {item.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {prev === '—' ? (
                        <span className="text-xs text-[#94A3B8]">—</span>
                      ) : (
                        <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${statusChipClass(prev)}`}>
                          {prev}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        <ArrowRight className="h-3 w-3 text-[#94A3B8]" />
                        <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${statusChipClass(next)}`}>
                          {next}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#94A3B8] tabular-nums">
                      {formatDateTime(item.timestamp)}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#94A3B8]">{item.description}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0C1629]/70 px-5 py-3 text-xs text-[#94A3B8]">
        <div>
          Showing{' '}
          <span className="font-mono text-[#F8FAFC] tabular-nums">
            {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}
          </span>
          –
          <span className="font-mono text-[#F8FAFC] tabular-nums">
            {Math.min(safePage * PAGE_SIZE, filtered.length)}
          </span>{' '}
          of{' '}
          <span className="font-mono text-[#F8FAFC] tabular-nums">{filtered.length}</span> entries
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080F1E] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-slate-500 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>
          <span className="font-mono text-xs text-[#F8FAFC] tabular-nums">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080F1E] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-slate-500 disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
