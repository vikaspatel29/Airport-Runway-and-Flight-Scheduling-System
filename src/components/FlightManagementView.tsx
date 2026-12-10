import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Eye,
  Pencil,
  Plane,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  Flight,
  FlightPayload,
  FlightPriority,
  FlightSchedule,
  FlightStatus,
  FlightType,
  ReschedulePayload,
  UserRole,
} from '../types/airport';
import {
  formatDateTime,
  priorityChipClass,
  statusChipClass,
  toLocalDateAndTime,
  toLocalInputDateTime,
} from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface FlightManagementViewProps {
  flights: Flight[];
  assignments: FlightSchedule[];
  role: UserRole;
  initialSearch?: string;
  onClearInitialSearch?: () => void;
  onCreate: (payload: FlightPayload) => Promise<void>;
  onUpdate: (id: number, payload: FlightPayload) => Promise<void>;
  onCancelFlight: (id: number) => Promise<void>;
  onRescheduleFlight: (id: number, payload: ReschedulePayload) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

interface FlightModalFormState {
  flightNumber: string;
  airline: string;
  source: string;
  destination: string;
  flightType: FlightType;
  priority: FlightPriority;
  scheduledDate: string;
  scheduledClock: string;
  estimatedDuration: number;
}

const buildEmptyModalForm = (): FlightModalFormState => {
  const { date, time } = toLocalDateAndTime();
  return {
    flightNumber: '',
    airline: '',
    source: '',
    destination: '',
    flightType: 'ARRIVAL',
    priority: 'NORMAL',
    scheduledDate: date,
    scheduledClock: time,
    estimatedDuration: 20,
  };
};

export function FlightManagementView({
  flights,
  assignments,
  role,
  initialSearch = '',
  onClearInitialSearch,
  onCreate,
  onUpdate,
  onCancelFlight,
  onRescheduleFlight,
  onDelete,
}: FlightManagementViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FlightModalFormState>(buildEmptyModalForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [search, setSearch] = useState(initialSearch);
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | FlightPriority>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FlightStatus>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FlightType>('ALL');

  const [detailTarget, setDetailTarget] = useState<Flight | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Flight | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Flight | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [rescheduleTarget, setRescheduleTarget] = useState<Flight | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState<{
    scheduledTime: string;
    priority: FlightPriority;
    estimatedDuration: number;
  }>({ scheduledTime: '', priority: 'NORMAL', estimatedDuration: 20 });
  const [rescheduling, setRescheduling] = useState(false);

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
      onClearInitialSearch?.();
    }
  }, [initialSearch, onClearInitialSearch]);

  const scheduleByFlightId = useMemo(() => {
    const map = new Map<number, FlightSchedule>();
    for (const s of assignments) {
      if (s.schedulingStatus === 'ACTIVE' || !map.has(s.flight.id)) {
        map.set(s.flight.id, s);
      }
    }
    return map;
  }, [assignments]);

  const filteredFlights = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flights.filter((f) => {
      const runwayName = scheduleByFlightId.get(f.id)?.runway.runwayName.toLowerCase() ?? '';
      const matchesQuery =
        !q ||
        f.flightNumber.toLowerCase().includes(q) ||
        f.airline.toLowerCase().includes(q) ||
        f.source.toLowerCase().includes(q) ||
        f.destination.toLowerCase().includes(q) ||
        runwayName.includes(q);
      const matchesPriority = priorityFilter === 'ALL' || f.priority === priorityFilter;
      const matchesStatus = statusFilter === 'ALL' || f.status === statusFilter;
      const matchesType = typeFilter === 'ALL' || f.flightType === typeFilter;
      return matchesQuery && matchesPriority && matchesStatus && matchesType;
    });
  }, [flights, search, priorityFilter, statusFilter, typeFilter, scheduleByFlightId]);

  function openCreateModal() {
    setEditingId(null);
    setFormError(null);
    setForm(buildEmptyModalForm());
    setModalOpen(true);
  }

  function startEdit(flight: Flight) {
    const { date, time } = toLocalDateAndTime(flight.scheduledTime);
    setEditingId(flight.id);
    setFormError(null);
    setForm({
      flightNumber: flight.flightNumber,
      airline: flight.airline,
      source: flight.source,
      destination: flight.destination,
      flightType: flight.flightType,
      priority: flight.priority,
      scheduledDate: date,
      scheduledClock: time,
      estimatedDuration: flight.estimatedDuration,
    });
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingId(null);
    setFormError(null);
  }

  function openReschedule(flight: Flight) {
    setRescheduleTarget(flight);
    setRescheduleForm({
      scheduledTime: toLocalInputDateTime(flight.scheduledTime),
      priority: flight.priority,
      estimatedDuration: flight.estimatedDuration,
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.flightNumber.trim() || !form.airline.trim() || !form.source.trim() || !form.destination.trim()) {
      setFormError('Flight number, airline, source airport, and destination airport are required.');
      return;
    }
    if (form.source.trim().toUpperCase() === form.destination.trim().toUpperCase()) {
      setFormError('Source and destination airport codes must be different.');
      return;
    }
    if (!form.scheduledDate || !form.scheduledClock) {
      setFormError('Scheduled date and scheduled time are both required.');
      return;
    }

    const combinedDate = new Date(`${form.scheduledDate}T${form.scheduledClock}`);
    if (Number.isNaN(combinedDate.getTime())) {
      setFormError('Please provide a valid scheduled date and time.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: FlightPayload = {
        flightNumber: form.flightNumber.trim().toUpperCase(),
        airline: form.airline.trim(),
        source: form.source.trim().toUpperCase(),
        destination: form.destination.trim().toUpperCase(),
        flightType: form.flightType,
        priority: form.priority,
        scheduledTime: combinedDate.toISOString(),
        estimatedDuration: Math.max(5, Number(form.estimatedDuration) || 20),
      };
      if (editingId !== null) {
        await onUpdate(editingId, payload);
      } else {
        await onCreate(payload);
      }
      closeModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save flight.');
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

  async function confirmCancelFlight() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await onCancelFlight(cancelTarget.id);
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  }

  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleForm.scheduledTime) return;
    setRescheduling(true);
    try {
      await onRescheduleFlight(rescheduleTarget.id, {
        scheduledTime: new Date(rescheduleForm.scheduledTime).toISOString(),
        priority: rescheduleForm.priority,
        estimatedDuration: Number(rescheduleForm.estimatedDuration) || 20,
      });
      setRescheduleTarget(null);
    } finally {
      setRescheduling(false);
    }
  }

  const headerCounts = {
    total: flights.length,
    waiting: flights.filter((f) => f.status === 'WAITING').length,
    scheduled: flights.filter((f) => f.status === 'SCHEDULED').length,
    emergency: flights.filter((f) => f.priority === 'EMERGENCY').length,
  };

  return (
    <div className="space-y-6">
      {/* Header Stats & Action Bar */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800/80 bg-[#111E33] px-5 py-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">Flight Operations Registry</h2>
            <p className="text-xs text-[#94A3B8]">
              Register arrivals/departures, update flight priority, reschedule, or cancel waiting flights.
            </p>
          </div>
          <div className="hidden items-center gap-4 border-l border-slate-800 pl-6 sm:flex">
            <div>
              <div className="text-[11px] text-[#94A3B8]">Total</div>
              <div className="font-mono text-lg font-bold text-[#F8FAFC] tabular-nums">
                {headerCounts.total}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#94A3B8]">Waiting</div>
              <div className="font-mono text-lg font-bold text-[#F59E0B] tabular-nums">
                {headerCounts.waiting}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#94A3B8]">Scheduled</div>
              <div className="font-mono text-lg font-bold text-[#22D3EE] tabular-nums">
                {headerCounts.scheduled}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#94A3B8]">Emergency</div>
              <div className="font-mono text-lg font-bold text-[#EF4444] tabular-nums">
                {headerCounts.emergency}
              </div>
            </div>
          </div>
        </div>

        {role === 'ADMIN' ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#3B82F6] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add New Flight</span>
          </button>
        ) : (
          <span className="rounded-lg border border-slate-700 bg-[#0C1629] px-3 py-2 text-xs text-[#94A3B8]">
            ATC View-Only · Switch to Admin for CRUD
          </span>
        )}
      </section>

      {/* Filter Bar + Flight Registry Table */}
      <section className="aviation-surface overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
            <Plane className="h-4 w-4 text-[#22D3EE]" />
            <span>Flights ({filteredFlights.length})</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#94A3B8]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search flight, airline, route..."
                className="w-56 rounded-lg border border-slate-700/80 bg-[#080F1E] py-1.5 pr-3 pl-8 text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | FlightPriority)}
              className="rounded-lg border border-slate-700/80 bg-[#080F1E] px-3 py-1.5 text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="ALL">All Priorities</option>
              <option value="EMERGENCY">EMERGENCY</option>
              <option value="HIGH">HIGH</option>
              <option value="NORMAL">NORMAL</option>
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | FlightStatus)}
              className="rounded-lg border border-slate-700/80 bg-[#080F1E] px-3 py-1.5 text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="WAITING">WAITING</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>

            <select
              aria-label="Filter by flight type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | FlightType)}
              className="rounded-lg border border-slate-700/80 bg-[#080F1E] px-3 py-1.5 text-xs text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="ARRIVAL">ARRIVAL</option>
              <option value="DEPARTURE">DEPARTURE</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0C1629] text-xs font-semibold text-[#94A3B8]">
                <th className="px-5 py-2.5">Flight Number</th>
                <th className="px-4 py-2.5">Airline</th>
                <th className="px-4 py-2.5">Route</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Priority</th>
                <th className="px-4 py-2.5">Scheduled Time</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Assigned Runway</th>
                <th className="px-5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredFlights.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-sm text-[#94A3B8]">
                    No flights match the current search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredFlights.map((flight) => {
                  const schedule = scheduleByFlightId.get(flight.id);
                  const canReschedule = flight.status === 'WAITING' || flight.status === 'CANCELLED';
                  const canCancel = flight.status === 'WAITING';
                  return (
                    <tr key={flight.id} className="transition-colors hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono font-semibold text-[#F8FAFC]">
                        {flight.flightNumber}
                      </td>
                      <td className="px-4 py-3 text-[#F8FAFC]">{flight.airline}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#94A3B8]">
                        {flight.source} → {flight.destination}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#94A3B8]">{flight.flightType}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${priorityChipClass(flight.priority)}`}>
                          {flight.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#94A3B8] tabular-nums">
                        {formatDateTime(flight.scheduledTime)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${statusChipClass(flight.status)}`}>
                          {flight.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#22D3EE]">
                        {schedule ? schedule.runway.runwayName : '—'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(flight)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#080F1E] px-2 py-1 text-xs font-medium text-[#94A3B8] hover:border-slate-500 hover:text-[#F8FAFC] whitespace-nowrap"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>

                          {role === 'ADMIN' && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(flight)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#080F1E] px-2 py-1 text-xs font-medium text-[#F8FAFC] hover:border-slate-500 whitespace-nowrap"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              {canReschedule && (
                                <button
                                  type="button"
                                  onClick={() => openReschedule(flight)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#3B82F6]/40 bg-[#2563EB]/15 px-2 py-1 text-xs font-medium text-[#93C5FD] hover:bg-[#2563EB]/25 whitespace-nowrap"
                                >
                                  <CalendarClock className="h-3.5 w-3.5" />
                                  <span>Reschedule</span>
                                </button>
                              )}
                              {canCancel && (
                                <button
                                  type="button"
                                  onClick={() => setCancelTarget(flight)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/12 px-2 py-1 text-xs font-medium text-[#FCD34D] hover:bg-[#F59E0B]/20 whitespace-nowrap"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>Cancel</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(flight)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/12 px-2 py-1 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20 whitespace-nowrap"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Flight Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="flight-modal-title"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-700/80 bg-[#111E33] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 id="flight-modal-title" className="text-base font-bold text-[#F8FAFC]">
                  {editingId !== null ? 'Edit Flight Record' : 'Add New Flight'}
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Registered flights enter the Min-Heap PriorityQueue and FIFO Queue in WAITING status.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/15 px-4 py-2.5 text-xs text-[#FCA5A5]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="flightNumber">
                  Flight Number
                </label>
                <input
                  id="flightNumber"
                  type="text"
                  required
                  placeholder="e.g. AI-205"
                  value={form.flightNumber}
                  onChange={(e) => setForm({ ...form, flightNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] uppercase focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="airline">
                  Airline
                </label>
                <input
                  id="airline"
                  type="text"
                  required
                  placeholder="e.g. Air India"
                  value={form.airline}
                  onChange={(e) => setForm({ ...form, airline: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="source">
                  Source Airport (IATA)
                </label>
                <input
                  id="source"
                  type="text"
                  required
                  maxLength={10}
                  placeholder="DEL"
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] uppercase focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="destination">
                  Destination Airport (IATA)
                </label>
                <input
                  id="destination"
                  type="text"
                  required
                  maxLength={10}
                  placeholder="BOM"
                  value={form.destination}
                  onChange={(e) => setForm({ ...form, destination: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] uppercase focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="flightType">
                  Flight Type
                </label>
                <select
                  id="flightType"
                  value={form.flightType}
                  onChange={(e) => setForm({ ...form, flightType: e.target.value as FlightType })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="ARRIVAL">ARRIVAL</option>
                  <option value="DEPARTURE">DEPARTURE</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="priority">
                  Priority
                </label>
                <select
                  id="priority"
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as FlightPriority })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="NORMAL">NORMAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="EMERGENCY">EMERGENCY</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="scheduledDate">
                  Scheduled Date
                </label>
                <input
                  id="scheduledDate"
                  type="date"
                  required
                  value={form.scheduledDate}
                  onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="scheduledClock">
                    Scheduled Time
                  </label>
                  <input
                    id="scheduledClock"
                    type="time"
                    required
                    value={form.scheduledClock}
                    onChange={(e) => setForm({ ...form, scheduledClock: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#94A3B8]" htmlFor="duration">
                    Duration (min)
                  </label>
                  <input
                    id="duration"
                    type="number"
                    min={5}
                    max={120}
                    required
                    value={form.estimatedDuration}
                    onChange={(e) =>
                      setForm({ ...form, estimatedDuration: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingId !== null ? 'Save Flight' : 'Register Flight'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Flight Details Modal */}
      {detailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111E33] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-mono text-lg font-bold text-[#F8FAFC]">
                  {detailTarget.flightNumber}
                </h3>
                <p className="text-xs text-[#94A3B8]">{detailTarget.airline}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-md p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                <dt className="text-[#94A3B8]">Route</dt>
                <dd className="font-mono font-semibold text-[#F8FAFC]">
                  {detailTarget.source} → {detailTarget.destination}
                </dd>
              </div>
              <div className="flex justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                <dt className="text-[#94A3B8]">Operation Type</dt>
                <dd className="font-semibold text-[#F8FAFC]">{detailTarget.flightType}</dd>
              </div>
              <div className="flex justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                <dt className="text-[#94A3B8]">Priority Level</dt>
                <dd className={`rounded px-2 py-0.5 font-semibold ${priorityChipClass(detailTarget.priority)}`}>
                  {detailTarget.priority}
                </dd>
              </div>
              <div className="flex justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                <dt className="text-[#94A3B8]">Status</dt>
                <dd className={`rounded px-2 py-0.5 font-semibold ${statusChipClass(detailTarget.status)}`}>
                  {detailTarget.status}
                </dd>
              </div>
              <div className="flex justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                <dt className="text-[#94A3B8]">Scheduled Time</dt>
                <dd className="font-mono text-[#F8FAFC] tabular-nums">
                  {formatDateTime(detailTarget.scheduledTime)}
                </dd>
              </div>
              <div className="flex justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                <dt className="text-[#94A3B8]">Runway Slot Duration</dt>
                <dd className="font-mono text-[#F8FAFC] tabular-nums">
                  {detailTarget.estimatedDuration} min
                </dd>
              </div>
              <div className="flex justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                <dt className="text-[#94A3B8]">Assigned Runway</dt>
                <dd className="font-mono font-semibold text-[#22D3EE]">
                  {scheduleByFlightId.get(detailTarget.id)?.runway.runwayName ?? 'Unassigned'}
                </dd>
              </div>
              <div className="flex justify-between rounded-lg bg-[#080F1E]/70 px-3 py-2">
                <dt className="text-[#94A3B8]">FIFO Insertion Sequence</dt>
                <dd className="font-mono text-[#94A3B8] tabular-nums">#{detailTarget.insertionOrder}</dd>
              </div>
            </dl>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111E33] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[#F8FAFC]">
              Reschedule Flight · {rescheduleTarget.flightNumber}
            </h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Updating time or priority restores WAITING status and re-orders the Min-Heap PriorityQueue.
            </p>
            <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#94A3B8]">
                  New Scheduled Date & Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={rescheduleForm.scheduledTime}
                  onChange={(e) =>
                    setRescheduleForm({ ...rescheduleForm, scheduledTime: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#94A3B8]">Priority</label>
                  <select
                    value={rescheduleForm.priority}
                    onChange={(e) =>
                      setRescheduleForm({
                        ...rescheduleForm,
                        priority: e.target.value as FlightPriority,
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="NORMAL">NORMAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="EMERGENCY">EMERGENCY</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#94A3B8]">Duration (min)</label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    required
                    value={rescheduleForm.estimatedDuration}
                    onChange={(e) =>
                      setRescheduleForm({
                        ...rescheduleForm,
                        estimatedDuration: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080F1E] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  disabled={rescheduling}
                  className="rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rescheduling}
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B82F6] disabled:opacity-50"
                >
                  {rescheduling ? 'Saving...' : 'Confirm Reschedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={cancelTarget !== null}
        title="Confirm Flight Cancellation"
        confirmLabel="Cancel Flight"
        message={
          cancelTarget
            ? `Cancel waiting flight ${cancelTarget.flightNumber} (${cancelTarget.source} → ${cancelTarget.destination}) and remove it from the priority queue? You can reschedule it later.`
            : ''
        }
        busy={cancelling}
        onConfirm={confirmCancelFlight}
        onCancel={() => setCancelTarget(null)}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        title="Confirm Flight Deletion"
        message={
          deleteTarget
            ? `Remove flight ${deleteTarget.flightNumber} (${deleteTarget.airline}) from the database? This action cannot be undone.`
            : ''
        }
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
