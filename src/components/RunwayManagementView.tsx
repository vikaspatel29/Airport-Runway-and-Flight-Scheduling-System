import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Pencil,
  Plus,
  Route,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { airportApi } from '../api/client';
import {
  ConflictCheckResponse,
  Flight,
  FlightSchedule,
  QueueOverview,
  Runway,
  RunwayPayload,
  RunwayStatus,
  RunwayType,
  UserRole,
} from '../types/airport';
import {
  formatDateTime,
  priorityChipClass,
  runwayStatusChipClass,
} from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface RunwayManagementViewProps {
  runways: Runway[];
  assignments: FlightSchedule[];
  queue: QueueOverview | null;
  role: UserRole;
  onCreate: (payload: RunwayPayload) => Promise<void>;
  onUpdate: (id: number, payload: RunwayPayload) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onReleaseSchedule: (scheduleId: number) => Promise<void>;
}

const emptyRunway = (): RunwayPayload => ({
  runwayName: '',
  runwayType: 'MIXED',
  status: 'AVAILABLE',
});

function isRunwayCompatibleWithFlight(runway: Runway, flight: Flight): boolean {
  switch (runway.runwayType) {
    case 'MIXED':
      return true;
    case 'ARRIVAL':
      return flight.flightType === 'ARRIVAL';
    case 'DEPARTURE':
      return flight.flightType === 'DEPARTURE';
    case 'EMERGENCY':
      return flight.priority === 'EMERGENCY';
  }
}

export function RunwayManagementView({
  runways,
  assignments,
  queue,
  role,
  onCreate,
  onUpdate,
  onDelete,
  onReleaseSchedule,
}: RunwayManagementViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<RunwayPayload>(emptyRunway);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Runway | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [assignmentsRunway, setAssignmentsRunway] = useState<Runway | null>(null);
  const [conflictRunway, setConflictRunway] = useState<Runway | null>(null);
  const [conflictFlightId, setConflictFlightId] = useState<string>('');
  const [conflictResult, setConflictResult] = useState<ConflictCheckResponse | null>(null);
  const [checkingConflict, setCheckingConflict] = useState(false);

  const waitingFlights = queue?.priorityQueue ?? [];

  const activeByRunway = useMemo(() => {
    const map = new Map<number, FlightSchedule>();
    for (const a of assignments) {
      if (a.schedulingStatus === 'ACTIVE') {
        map.set(a.runway.id, a);
      }
    }
    return map;
  }, [assignments]);

  const allByRunway = useMemo(() => {
    const map = new Map<number, FlightSchedule[]>();
    for (const a of assignments) {
      const list = map.get(a.runway.id) ?? [];
      list.push(a);
      map.set(a.runway.id, list);
    }
    return map;
  }, [assignments]);

  function openCreate() {
    setEditingId(null);
    setFormError(null);
    setForm(emptyRunway());
    setModalOpen(true);
  }

  function startEdit(runway: Runway) {
    setEditingId(runway.id);
    setFormError(null);
    setForm({
      runwayName: runway.runwayName,
      runwayType: runway.runwayType,
      status: runway.status,
    });
    setModalOpen(true);
  }

  function openConflictInspector(runway: Runway) {
    setConflictRunway(runway);
    setConflictResult(null);
    setConflictFlightId(waitingFlights[0] ? String(waitingFlights[0].id) : '');
  }

  async function runConflictCheck() {
    if (!conflictRunway || !conflictFlightId) return;
    setCheckingConflict(true);
    try {
      const res = await airportApi.checkConflict(Number(conflictFlightId), conflictRunway.id);
      setConflictResult(res);
    } finally {
      setCheckingConflict(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!form.runwayName.trim()) {
      setFormError('Runway name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: RunwayPayload = {
        ...form,
        runwayName: form.runwayName.trim().toUpperCase(),
      };
      if (editingId !== null) {
        await onUpdate(editingId, payload);
      } else {
        await onCreate(payload);
      }
      setModalOpen(false);
      setEditingId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save runway.');
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const availableCount = runways.filter((r) => r.status === 'AVAILABLE').length;
  const occupiedCount = runways.filter((r) => r.status === 'OCCUPIED').length;
  const maintenanceCount = runways.filter((r) => r.status === 'MAINTENANCE').length;
  const operationalTotal = Math.max(availableCount + occupiedCount, 1);
  const utilizationPct = Math.round((occupiedCount / operationalTotal) * 100);

  return (
    <div className="space-y-6">
      {/* Runway Control Header + Utilization Overview */}
      <section className="aviation-surface rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">Runway Control & Status</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Monitor runway occupancy, next eligible priority flights, turnaround intervals, and maintenance windows.
            </p>
          </div>
          {role === 'ADMIN' ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Runway</span>
            </button>
          ) : (
            <span className="rounded-lg border border-slate-700 bg-[#0C1629] px-3 py-2 text-xs text-[#94A3B8]">
              ATC Mode · Clear Runways & Inspect Conflicts
            </span>
          )}
        </div>

        {/* Utilization Overview Strip */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-800 pt-4 md:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-[#080F1E]/70 px-3.5 py-2.5">
            <div className="text-[11px] text-[#94A3B8]">Available Runways</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-[#10B981] tabular-nums">
              {availableCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080F1E]/70 px-3.5 py-2.5">
            <div className="text-[11px] text-[#94A3B8]">Occupied Runways</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-[#3B82F6] tabular-nums">
              {occupiedCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080F1E]/70 px-3.5 py-2.5">
            <div className="text-[11px] text-[#94A3B8]">Maintenance</div>
            <div className="mt-0.5 font-mono text-xl font-bold text-[#F59E0B] tabular-nums">
              {maintenanceCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080F1E]/70 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
              <span>Operational Load</span>
              <span className="font-mono font-semibold text-[#22D3EE] tabular-nums">{utilizationPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-[#22D3EE] transition-all duration-300"
                style={{ width: `${utilizationPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Runway Cards Grid */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {runways.map((runway) => {
          const active = activeByRunway.get(runway.id);
          const nextCandidate = waitingFlights.find((f) => isRunwayCompatibleWithFlight(runway, f));
          const historyCount = (allByRunway.get(runway.id) ?? []).length;

          return (
            <div
              key={runway.id}
              className="aviation-surface flex flex-col justify-between rounded-xl p-5 transition-all hover:border-slate-600/80"
            >
              <div>
                <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="font-mono tabular-nums">Runway #{runway.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#22D3EE]">{runway.runwayType}</span>
                    </div>
                    <h3 className="mt-1 font-mono text-xl font-bold text-[#F8FAFC]">
                      {runway.runwayName}
                    </h3>
                  </div>
                  <span className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${runwayStatusChipClass(runway.status)}`}>
                    {runway.status}
                  </span>
                </div>

                <dl className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                    <dt className="text-[#94A3B8]">Assigned Flight</dt>
                    <dd className="font-mono font-semibold text-[#F8FAFC]">
                      {active ? `${active.flight.flightNumber} (${active.flight.flightType})` : 'None'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                    <dt className="text-[#94A3B8]">Estimated Availability</dt>
                    <dd className="font-mono text-[#F8FAFC] tabular-nums">
                      {active
                        ? formatDateTime(active.estimatedEndTime)
                        : runway.status === 'MAINTENANCE'
                        ? 'Under Maintenance'
                        : 'Immediate'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                    <dt className="text-[#94A3B8]">Next Scheduled Flight</dt>
                    <dd className="flex items-center gap-1.5 font-mono">
                      {runway.status === 'MAINTENANCE' ? (
                        <span className="text-[#94A3B8]">Paused</span>
                      ) : nextCandidate ? (
                        <>
                          <span className="font-semibold text-[#22D3EE]">
                            {nextCandidate.flightNumber}
                          </span>
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityChipClass(nextCandidate.priority)}`}>
                            {nextCandidate.priority}
                          </span>
                        </>
                      ) : (
                        <span className="text-[#94A3B8]">Queue clear</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3.5">
                {active && (
                  <button
                    type="button"
                    onClick={() => onReleaseSchedule(active.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#020617] hover:bg-emerald-400"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Clear Runway</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAssignmentsRunway(runway)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080F1E] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-slate-500"
                >
                  <ClipboardList className="h-3.5 w-3.5 text-[#22D3EE]" />
                  <span>Assignments ({historyCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => openConflictInspector(runway)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080F1E] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-slate-500"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>Conflicts</span>
                </button>
                {role === 'ADMIN' && (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit(runway)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080F1E] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-slate-500"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit / Status</span>
                    </button>
                    {!active && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(runway)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/12 px-2.5 py-1.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Add / Edit Runway Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111E33] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[#22D3EE]" />
                <h3 className="text-base font-bold text-[#F8FAFC]">
                  {editingId !== null ? 'Edit Runway Configuration' : 'Add Airport Runway'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/15 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="runwayName">
                  Runway Name
                </label>
                <input
                  id="runwayName"
                  type="text"
                  required
                  placeholder="e.g. RWY-09R"
                  value={form.runwayName}
                  onChange={(e) => setForm({ ...form, runwayName: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] uppercase focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="runwayType">
                  Runway Type
                </label>
                <select
                  id="runwayType"
                  value={form.runwayType}
                  onChange={(e) => setForm({ ...form, runwayType: e.target.value as RunwayType })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="MIXED">MIXED (Arrival & Departure)</option>
                  <option value="ARRIVAL">ARRIVAL Only</option>
                  <option value="DEPARTURE">DEPARTURE Only</option>
                  <option value="EMERGENCY">EMERGENCY Priority</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="runwayStatus">
                  Operational Status
                </label>
                <select
                  id="runwayStatus"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as RunwayStatus })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="AVAILABLE">AVAILABLE</option>
                  <option value="OCCUPIED">OCCUPIED</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={submitting}
                  className="rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingId !== null ? 'Save Changes' : 'Create Runway'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Assignments Modal */}
      {assignmentsRunway && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-[#111E33] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Route className="h-4 w-4 text-[#22D3EE]" />
                <h3 className="text-base font-bold text-[#F8FAFC]">
                  Assignments · {assignmentsRunway.runwayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignmentsRunway(null)}
                className="rounded-md p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto">
              {(allByRunway.get(assignmentsRunway.id) ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs text-[#94A3B8]">
                  No assignments logged for {assignmentsRunway.runwayName} yet.
                </p>
              ) : (
                (allByRunway.get(assignmentsRunway.id) ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#080F1E]/75 p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#F8FAFC]">
                          {item.flight.flightNumber}
                        </span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priorityChipClass(item.flight.priority)}`}>
                          {item.flight.priority}
                        </span>
                        <span className="text-[#94A3B8]">{item.schedulingStatus}</span>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                        {formatDateTime(item.estimatedStartTime)} – {formatDateTime(item.estimatedEndTime)}
                      </div>
                    </div>
                    {item.schedulingStatus === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => onReleaseSchedule(item.id)}
                        className="rounded-md bg-[#10B981] px-2.5 py-1 text-[11px] font-semibold text-[#020617] hover:bg-emerald-400"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setAssignmentsRunway(null)}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Conflict Check Modal */}
      {conflictRunway && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-[#111E33] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-[#F8FAFC]">
                Scheduling Conflict Check · {conflictRunway.runwayName}
              </h3>
              <button
                type="button"
                onClick={() => setConflictRunway(null)}
                className="rounded-md p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs text-[#94A3B8]">
              Evaluate interval overlap (including the 10-minute turnaround buffer), status, and type compatibility against any waiting flight.
            </p>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <select
                value={conflictFlightId}
                onChange={(e) => {
                  setConflictFlightId(e.target.value);
                  setConflictResult(null);
                }}
                className="flex-1 rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
              >
                {waitingFlights.length === 0 ? (
                  <option value="">No waiting flights in queue</option>
                ) : (
                  waitingFlights.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.flightNumber} · {f.priority} · {f.flightType} · {formatDateTime(f.scheduledTime)}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                onClick={runConflictCheck}
                disabled={checkingConflict || waitingFlights.length === 0}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] disabled:opacity-50"
              >
                {checkingConflict ? 'Checking...' : 'Evaluate Slot'}
              </button>
            </div>

            {conflictResult && (
              <div
                className={`mt-4 rounded-lg border p-3.5 text-xs ${
                  conflictResult.conflict
                    ? 'border-[#F59E0B]/40 bg-[#F59E0B]/12 text-[#FCD34D]'
                    : 'border-[#10B981]/40 bg-[#10B981]/12 text-[#6EE7B7]'
                }`}
              >
                <div className="flex items-start gap-2">
                  {conflictResult.conflict ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div>
                    <div className="font-semibold">{conflictResult.message}</div>
                    {conflictResult.conflict && conflictResult.suggestedRunways.length > 0 && (
                      <div className="mt-2 text-[#F8FAFC]">
                        Compatible alternatives:{' '}
                        <span className="font-mono text-[#22D3EE]">
                          {conflictResult.suggestedRunways.map((r) => r.runwayName).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setConflictRunway(null)}
                className="rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteTarget !== null}
        title="Confirm Runway Deletion"
        message={
          deleteTarget
            ? `Delete runway ${deleteTarget.runwayName} (${deleteTarget.runwayType})?`
            : ''
        }
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
