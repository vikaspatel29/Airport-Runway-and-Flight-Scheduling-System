import {
  AnalyticsData,
  ConflictCheckResponse,
  DashboardStats,
  Flight,
  FlightPayload,
  FlightSchedule,
  JavaSourceFile,
  QueueOverview,
  ReschedulePayload,
  Runway,
  RunwayPayload,
  SchedulingHistoryItem,
  SystemHealth,
  TimelineEntry,
} from '../types/airport';

export class ConflictApiError extends Error {
  suggestedRunways: Runway[];
  constructor(message: string, suggestedRunways: Runway[] = []) {
    super(message);
    this.suggestedRunways = suggestedRunways;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 409 && Array.isArray(data.suggestedRunways)) {
      throw new ConflictApiError(
        data.message || 'Scheduling conflict detected.',
        data.suggestedRunways
      );
    }
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export const airportApi = {
  getStats: () => request<DashboardStats>('/dashboard/stats'),
  getAnalytics: () => request<AnalyticsData>('/dashboard/analytics'),
  getHealth: () => request<SystemHealth>('/dashboard/health'),

  getFlights: () => request<Flight[]>('/flights'),
  createFlight: (payload: FlightPayload) =>
    request<Flight>('/flights', { method: 'POST', body: JSON.stringify(payload) }),
  updateFlight: (id: number, payload: FlightPayload) =>
    request<Flight>(`/flights/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  cancelFlight: (id: number) =>
    request<Flight>(`/flights/${id}/cancel`, { method: 'POST' }),
  rescheduleFlight: (id: number, payload: ReschedulePayload) =>
    request<Flight>(`/flights/${id}/reschedule`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteFlight: (id: number) =>
    request<void>(`/flights/${id}`, { method: 'DELETE' }),

  getRunways: () => request<Runway[]>('/runways'),
  createRunway: (payload: RunwayPayload) =>
    request<Runway>('/runways', { method: 'POST', body: JSON.stringify(payload) }),
  updateRunway: (id: number, payload: RunwayPayload) =>
    request<Runway>(`/runways/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteRunway: (id: number) =>
    request<void>(`/runways/${id}`, { method: 'DELETE' }),

  getQueue: () => request<QueueOverview>('/scheduling/queue'),
  getTimeline: () => request<TimelineEntry[]>('/scheduling/timeline'),
  getAssignments: () => request<FlightSchedule[]>('/scheduling/assignments'),
  getHistory: () => request<SchedulingHistoryItem[]>('/scheduling/history'),
  assignNextFlight: () =>
    request<{ success: boolean; message: string; assignment: FlightSchedule }>('/scheduling/assign', {
      method: 'POST',
    }),
  checkConflict: (flightId: number, runwayId: number) =>
    request<ConflictCheckResponse>('/scheduling/check-conflict', {
      method: 'POST',
      body: JSON.stringify({ flightId, runwayId }),
    }),
  assignManual: (flightId: number, runwayId: number) =>
    request<{ success: boolean; message: string; assignment: FlightSchedule }>('/scheduling/assign-manual', {
      method: 'POST',
      body: JSON.stringify({ flightId, runwayId }),
    }),
  releaseSchedule: (scheduleId: number) =>
    request<FlightSchedule>(`/scheduling/release/${scheduleId}`, { method: 'POST' }),

  getJavaBlueprint: () => request<JavaSourceFile[]>('/java-blueprint'),
};
