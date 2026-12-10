import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Layers,
  Route,
  Sparkles,
} from 'lucide-react';
import { ConflictApiError, airportApi } from '../api/client';
import { ConflictCheckResponse, FlightSchedule, QueueOverview, Runway } from '../types/airport';
import { formatDateTime, priorityChipClass } from '../utils/format';

interface FlightSchedulingViewProps {
  queue: QueueOverview | null;
  runways: Runway[];
  assignments: FlightSchedule[];
  schedulingBusy: boolean;
  onScheduleNext: () => void;
  onAssignManual: (flightId: number, runwayId: number) => Promise<void>;
  onReleaseSchedule: (scheduleId: number) => void;
}

export function FlightSchedulingView({
  queue,
  runways,
  assignments,
  schedulingBusy,
  onScheduleNext,
  onAssignManual,
  onReleaseSchedule,
}: FlightSchedulingViewProps) {
  const emergencyQueue = queue?.emergencyQueue ?? [];
  const normalFifoQueue = queue?.normalFifoQueue ?? [];
  const priorityQueue = queue?.priorityQueue ?? [];
  const availableRunways = queue?.availableRunways ?? [];
  const activeAssignments = assignments.filter((a) => a.schedulingStatus === 'ACTIVE');

  const highAndNormalQueue = priorityQueue.filter((f) => f.priority !== 'EMERGENCY');

  const [selectedFlightId, setSelectedFlightId] = useState<string>('');
  const [selectedRunwayId, setSelectedRunwayId] = useState<string>('');
  const [conflictStatus, setConflictStatus] = useState<ConflictCheckResponse | null>(null);
  const [checkingConflict, setCheckingConflict] = useState(false);
  const [manualBusy, setManualBusy] = useState(false);

  useEffect(() => {
    if (priorityQueue.length > 0 && !priorityQueue.some((f) => String(f.id) === selectedFlightId)) {
      setSelectedFlightId(String(priorityQueue[0].id));
    }
    if (runways.length > 0 && !runways.some((r) => String(r.id) === selectedRunwayId)) {
      setSelectedRunwayId(String(runways[0].id));
    }
  }, [priorityQueue, runways, selectedFlightId, selectedRunwayId]);

  async function handleCheckConflict() {
    if (!selectedFlightId || !selectedRunwayId) return;
    setCheckingConflict(true);
    try {
      const res = await airportApi.checkConflict(Number(selectedFlightId), Number(selectedRunwayId));
      setConflictStatus(res);
    } finally {
      setCheckingConflict(false);
    }
  }

  async function handleManualAssign(overrideRunwayId?: number) {
    const fId = Number(selectedFlightId);
    const rId = overrideRunwayId ?? Number(selectedRunwayId);
    if (!fId || !rId) return;
    setManualBusy(true);
    try {
      await onAssignManual(fId, rId);
      setConflictStatus(null);
    } catch (err) {
      if (err instanceof ConflictApiError) {
        setConflictStatus({
          conflict: true,
          message: err.message,
          suggestedRunways: err.suggestedRunways,
        });
      }
    } finally {
      setManualBusy(false);
    }
  }

  const nextCandidate = priorityQueue[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Main Greedy Dispatch Action Bar */}
      <section className="aviation-surface rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
              <Cpu className="h-4 w-4" />
              <span>Greedy Priority Runway Allocation Engine</span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#F8FAFC]">
              Smart Flight Scheduling Dispatch
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              Polls the highest-priority flight from the Min-Heap PriorityQueue, checks runway type compatibility and maintenance status, enforces a 10-minute turnaround buffer, and commits the assignment inside a database transaction.
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={onScheduleNext}
              disabled={schedulingBusy || priorityQueue.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(37,99,235,0.85)] transition-all hover:bg-[#3B82F6] disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {schedulingBusy ? 'Allocating Runway...' : 'Schedule Next Eligible Flight'}
              </span>
            </button>
            {nextCandidate && (
              <span className="font-mono text-[11px] text-[#94A3B8]">
                Next in Min-Heap:{' '}
                <strong className="text-[#22D3EE]">{nextCandidate.flightNumber}</strong> ({nextCandidate.priority})
              </span>
            )}
          </div>
        </div>
      </section>

      {/* 3-Column Live Dispatch View: Emergency Queue | Normal/High Queue | Available Runways */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Left Panel: Emergency Flight Queue */}
        <div className="aviation-surface flex flex-col overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <AlertOctagon className="h-4 w-4 text-[#EF4444]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Emergency Flight Queue</h3>
                <p className="text-[11px] text-[#94A3B8]">Highest Min-Heap priority</p>
              </div>
            </div>
            <span className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#FCA5A5] tabular-nums">
              {emergencyQueue.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-800/70">
            {emergencyQueue.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-[#94A3B8]">
                No emergency flights waiting.
              </div>
            ) : (
              emergencyQueue.map((f, idx) => (
                <div key={f.id} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-800/40">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#EF4444]">#{idx + 1}</span>
                      <span className="font-mono text-sm font-bold text-[#F8FAFC]">{f.flightNumber}</span>
                      <span className="rounded border border-[#EF4444]/40 bg-[#EF4444]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#FCA5A5]">
                        {f.flightType}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#94A3B8]">
                      {f.airline} · {f.source} → {f.destination}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    <div>{formatDateTime(f.scheduledTime)}</div>
                    <div>{f.estimatedDuration}m slot</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Middle Panel: High & Normal Priority Queue */}
        <div className="aviation-surface flex flex-col overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#22D3EE]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Normal & High Priority Queue</h3>
                <p className="text-[11px] text-[#94A3B8]">
                  Sorted by Priority, Scheduled Time & FIFO ({normalFifoQueue.length} normal)
                </p>
              </div>
            </div>
            <span className="rounded-md border border-[#3B82F6]/35 bg-[#3B82F6]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#93C5FD] tabular-nums">
              {highAndNormalQueue.length}
            </span>
          </div>

          <div className="max-h-96 flex-1 divide-y divide-slate-800/70 overflow-y-auto">
            {highAndNormalQueue.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-[#94A3B8]">
                No high or normal flights waiting in queue.
              </div>
            ) : (
              highAndNormalQueue.map((f, idx) => (
                <div key={f.id} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-800/40">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#94A3B8]">#{idx + 1}</span>
                      <span className="font-mono text-sm font-bold text-[#F8FAFC]">{f.flightNumber}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityChipClass(f.priority)}`}>
                        {f.priority}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#94A3B8]">
                      {f.flightType} · {f.source} → {f.destination} · Seq #{f.insertionOrder}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    {formatDateTime(f.scheduledTime)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Panel: Available Runways */}
        <div className="aviation-surface flex flex-col overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Route className="h-4 w-4 text-[#10B981]" />
              <div>
                <h3 className="text-sm font-semibold text-[#F8FAFC]">Available Runways</h3>
                <p className="text-[11px] text-[#94A3B8]">Ready for immediate assignment</p>
              </div>
            </div>
            <span className="rounded-md border border-[#10B981]/35 bg-[#10B981]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#6EE7B7] tabular-nums">
              {availableRunways.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-800/70">
            {availableRunways.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-[#94A3B8]">
                No runways currently available. Clear an active assignment below.
              </div>
            ) : (
              availableRunways.map((r) => (
                <div key={r.id} className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-800/40">
                  <div>
                    <div className="font-mono text-sm font-bold text-[#F8FAFC]">{r.runwayName}</div>
                    <div className="mt-0.5 text-xs text-[#94A3B8]">
                      Compatible: <span className="text-[#22D3EE]">{r.runwayType}</span>
                    </div>
                  </div>
                  <span className="rounded-md border border-[#10B981]/35 bg-[#10B981]/12 px-2 py-0.5 text-[11px] font-semibold text-[#6EE7B7]">
                    AVAILABLE
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Manual Runway Assignment & Conflict Detection Console */}
      <section className="aviation-surface rounded-xl p-5">
        <div className="border-b border-slate-800 pb-3">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">
            Manual Runway Assignment & Conflict Detection (10-Min Turnaround Buffer)
          </h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Verify or commit a specific flight-to-runway pairing. Overlapping intervals, occupied/maintenance runways, or incompatible runway types are blocked with alternative runway suggestions.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="manual-flight" className="mb-1 block text-xs font-medium text-[#94A3B8]">
              Waiting Flight
            </label>
            <select
              id="manual-flight"
              value={selectedFlightId}
              onChange={(e) => {
                setSelectedFlightId(e.target.value);
                setConflictStatus(null);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
            >
              {priorityQueue.length === 0 ? (
                <option value="">No waiting flights</option>
              ) : (
                priorityQueue.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.flightNumber} · {f.priority} · {f.flightType} · {formatDateTime(f.scheduledTime)}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="manual-runway" className="mb-1 block text-xs font-medium text-[#94A3B8]">
              Target Runway
            </label>
            <select
              id="manual-runway"
              value={selectedRunwayId}
              onChange={(e) => {
                setSelectedRunwayId(e.target.value);
                setConflictStatus(null);
              }}
              className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
            >
              {runways.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.runwayName} · {r.runwayType} · {r.status}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2.5">
            <button
              type="button"
              onClick={handleCheckConflict}
              disabled={checkingConflict || priorityQueue.length === 0}
              className="rounded-lg border border-slate-700 bg-[#080F1E] px-4 py-2 text-xs font-medium text-[#F8FAFC] hover:border-slate-500 disabled:opacity-50 whitespace-nowrap"
            >
              {checkingConflict ? 'Checking...' : 'Check Conflict'}
            </button>
            <button
              type="button"
              onClick={() => handleManualAssign()}
              disabled={manualBusy || priorityQueue.length === 0}
              className="flex-1 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] disabled:opacity-50 whitespace-nowrap"
            >
              {manualBusy ? 'Assigning...' : 'Assign to Runway'}
            </button>
          </div>
        </div>

        {conflictStatus && (
          <div
            className={`mt-4 rounded-xl border p-4 text-xs ${
              conflictStatus.conflict
                ? 'border-[#F59E0B]/40 bg-[#F59E0B]/12 text-[#FCD34D]'
                : 'border-[#10B981]/40 bg-[#10B981]/12 text-[#6EE7B7]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {conflictStatus.conflict ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div className="flex-1">
                <div className="font-semibold">{conflictStatus.message}</div>
                {conflictStatus.conflict && (
                  <div className="mt-2.5">
                    {conflictStatus.suggestedRunways.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#F8FAFC]">
                          Suggested Compatible Runways:
                        </span>
                        {conflictStatus.suggestedRunways.map((alt) => (
                          <button
                            key={alt.id}
                            type="button"
                            onClick={() => handleManualAssign(alt.id)}
                            disabled={manualBusy}
                            className="rounded-md border border-[#22D3EE]/50 bg-[#080F1E] px-2.5 py-1 font-mono text-xs font-semibold text-[#22D3EE] hover:bg-[#22D3EE]/15"
                          >
                            Assign to {alt.runwayName} ({alt.runwayType})
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[#FCD34D]/90">
                        No alternative compatible runways are currently free for this time slot.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Active Runway Assignments */}
      <section className="aviation-surface overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              Active Runway Assignments ({activeAssignments.length})
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Complete an active runway operation to free the runway for waiting flights
            </p>
          </div>
        </div>
        <div className="divide-y divide-slate-800/70">
          {activeAssignments.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-[#94A3B8]">
              No active runway assignments.
            </p>
          ) : (
            activeAssignments.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-mono font-bold text-[#F8FAFC]">{a.flight.flightNumber}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityChipClass(a.flight.priority)}`}>
                      {a.flight.priority}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8]" />
                    <span className="font-mono font-semibold text-[#22D3EE]">{a.runway.runwayName}</span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-[#94A3B8] tabular-nums">
                    {formatDateTime(a.estimatedStartTime)} – {formatDateTime(a.estimatedEndTime)} ·{' '}
                    {a.flight.source} → {a.flight.destination}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onReleaseSchedule(a.id)}
                  className="rounded-lg bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#020617] hover:bg-emerald-400 whitespace-nowrap shrink-0"
                >
                  Complete & Free Runway
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
