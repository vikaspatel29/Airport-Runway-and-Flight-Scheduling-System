export type FlightType = 'ARRIVAL' | 'DEPARTURE';
export type FlightPriority = 'EMERGENCY' | 'HIGH' | 'NORMAL';
export type FlightStatus = 'WAITING' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
export type RunwayType = 'ARRIVAL' | 'DEPARTURE' | 'MIXED' | 'EMERGENCY';
export type RunwayStatus = 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE';
export type SchedulingStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface Flight {
  id: number;
  flightNumber: string;
  airline: string;
  source: string;
  destination: string;
  flightType: FlightType;
  priority: FlightPriority;
  scheduledTime: string;
  estimatedDuration: number;
  status: FlightStatus;
  insertionOrder: number;
  createdAt: string;
}

export interface Runway {
  id: number;
  runwayName: string;
  runwayType: RunwayType;
  status: RunwayStatus;
  createdAt: string;
}

export interface FlightSchedule {
  id: number;
  flight: Flight;
  runway: Runway;
  assignedTime: string;
  estimatedStartTime: string;
  estimatedEndTime: string;
  schedulingStatus: SchedulingStatus;
}

export interface SchedulingHistoryEntry {
  id: number;
  flightId: number | null;
  flightNumber: string | null;
  runwayId: number | null;
  runwayName: string | null;
  action: string;
  previousStatus: string | null;
  newStatus: string | null;
  schedulingStatus: string;
  description: string;
  timestamp: string;
}

export interface ConflictEvaluation {
  conflict: boolean;
  reason: string;
  conflictingSchedule?: FlightSchedule;
  suggestedRunways: Runway[];
}

const PRIORITY_RANK: Record<FlightPriority, number> = {
  EMERGENCY: 1,
  HIGH: 2,
  NORMAL: 3,
};

/**
 * Mirror of com.airport.dsa.FlightSorter
 */
export function compareFlights(a: Flight, b: Flight): number {
  const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (pDiff !== 0) return pDiff;

  const tDiff = new Date(a.scheduledTime).getTime() - new Date(b.scheduledTime).getTime();
  if (tDiff !== 0) return tDiff;

  return a.insertionOrder - b.insertionOrder;
}

export function sortFlights(flights: Flight[]): Flight[] {
  return [...flights].sort(compareFlights);
}

/**
 * Mirror of com.airport.dsa.FlightPriorityQueue (Binary Min-Heap)
 */
export class FlightPriorityQueue {
  private heap: Flight[] = [];

  addFlight(flight: Flight): void {
    this.heap.push(flight);
    this.bubbleUp(this.heap.length - 1);
  }

  getNextFlight(): Flight | undefined {
    if (this.heap.length === 0) return undefined;
    const top = this.heap[0];
    const last = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  peekNextFlight(): Flight | undefined {
    return this.heap[0];
  }

  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  size(): number {
    return this.heap.length;
  }

  displayQueue(): Flight[] {
    return [...this.heap].sort(compareFlights);
  }

  private bubbleUp(idx: number): void {
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (compareFlights(this.heap[idx], this.heap[parent]) < 0) {
        [this.heap[idx], this.heap[parent]] = [this.heap[parent], this.heap[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }

  private sinkDown(idx: number): void {
    const n = this.heap.length;
    while (true) {
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      if (left < n && compareFlights(this.heap[left], this.heap[smallest]) < 0) smallest = left;
      if (right < n && compareFlights(this.heap[right], this.heap[smallest]) < 0) smallest = right;
      if (smallest !== idx) {
        [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
        idx = smallest;
      } else {
        break;
      }
    }
  }
}

/**
 * Mirror of com.airport.dsa.FlightQueue (FIFO Queue)
 */
export class FlightQueue {
  private items: Flight[] = [];

  enqueue(flight: Flight): void {
    this.items.push(flight);
  }

  dequeue(): Flight | undefined {
    return this.items.shift();
  }

  peek(): Flight | undefined {
    return this.items[0];
  }

  isEmpty(): boolean {
    return this.items.length === 0;
  }

  displayQueue(): Flight[] {
    return [...this.items];
  }
}

/**
 * HashMap index of active schedules by runway ID for O(1) lookup
 */
export function indexActiveSchedulesByRunway(activeSchedules: FlightSchedule[]): Map<number, FlightSchedule[]> {
  const map = new Map<number, FlightSchedule[]>();
  for (const s of activeSchedules) {
    if (s.schedulingStatus === 'ACTIVE') {
      const list = map.get(s.runway.id) ?? [];
      list.push(s);
      map.set(s.runway.id, list);
    }
  }
  return map;
}

/**
 * Mirror of com.airport.dsa.RunwayScheduler
 */
export function isRunwayCompatible(runway: Runway, flight: Flight): boolean {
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

export function findConflictingSchedule(
  reqStartIso: string,
  reqEndIso: string,
  existingSchedules: FlightSchedule[],
  turnaroundBufferMinutes: number
): FlightSchedule | undefined {
  const reqStart = new Date(reqStartIso).getTime();
  const reqEndWithBuffer = new Date(reqEndIso).getTime() + turnaroundBufferMinutes * 60_000;

  for (const s of existingSchedules) {
    if (s.schedulingStatus !== 'ACTIVE') continue;
    const existingStart = new Date(s.estimatedStartTime).getTime();
    const existingEndWithBuffer = new Date(s.estimatedEndTime).getTime() + turnaroundBufferMinutes * 60_000;
    if (reqStart < existingEndWithBuffer && reqEndWithBuffer > existingStart) {
      return s;
    }
  }
  return undefined;
}

export function hasTimeConflict(
  reqStartIso: string,
  reqEndIso: string,
  existingSchedules: FlightSchedule[],
  turnaroundBufferMinutes: number
): boolean {
  return findConflictingSchedule(reqStartIso, reqEndIso, existingSchedules, turnaroundBufferMinutes) !== undefined;
}

export function suggestAlternativeRunways(
  flight: Flight,
  excludedRunwayId: number | null,
  allRunways: Runway[],
  schedulesByRunway: Map<number, FlightSchedule[]>,
  turnaroundBufferMinutes: number
): Runway[] {
  const duration = flight.estimatedDuration > 0 ? flight.estimatedDuration : 20;
  const startMs = new Date(flight.scheduledTime).getTime();
  const startIso = new Date(startMs).toISOString();
  const endIso = new Date(startMs + duration * 60_000).toISOString();

  const suggestions: Runway[] = [];
  for (const r of allRunways) {
    if (excludedRunwayId !== null && r.id === excludedRunwayId) continue;
    if (r.status !== 'AVAILABLE') continue;
    if (!isRunwayCompatible(r, flight)) continue;
    const rSchedules = schedulesByRunway.get(r.id) ?? [];
    if (!hasTimeConflict(startIso, endIso, rSchedules, turnaroundBufferMinutes)) {
      suggestions.push(r);
    }
  }
  return suggestions;
}

export function evaluateAssignment(
  flight: Flight,
  targetRunway: Runway,
  allRunways: Runway[],
  activeSchedules: FlightSchedule[],
  turnaroundBufferMinutes: number
): ConflictEvaluation {
  const schedulesByRunway = indexActiveSchedulesByRunway(activeSchedules);
  const suggestions = suggestAlternativeRunways(
    flight,
    targetRunway.id,
    allRunways,
    schedulesByRunway,
    turnaroundBufferMinutes
  );

  if (targetRunway.status === 'MAINTENANCE') {
    return {
      conflict: true,
      reason: `Runway ${targetRunway.runwayName} is currently under MAINTENANCE.`,
      suggestedRunways: suggestions,
    };
  }

  if (!isRunwayCompatible(targetRunway, flight)) {
    return {
      conflict: true,
      reason: `Runway ${targetRunway.runwayName} (${targetRunway.runwayType}) is incompatible with ${flight.flightNumber} (${flight.priority} ${flight.flightType}).`,
      suggestedRunways: suggestions,
    };
  }

  const duration = flight.estimatedDuration > 0 ? flight.estimatedDuration : 20;
  const startMs = new Date(flight.scheduledTime).getTime();
  const startIso = new Date(startMs).toISOString();
  const endIso = new Date(startMs + duration * 60_000).toISOString();

  const runwaySchedules = schedulesByRunway.get(targetRunway.id) ?? [];
  const overlapping = findConflictingSchedule(startIso, endIso, runwaySchedules, turnaroundBufferMinutes);

  if (overlapping) {
    const startFmt = new Date(overlapping.estimatedStartTime).toISOString().slice(11, 16);
    const bufEndFmt = new Date(new Date(overlapping.estimatedEndTime).getTime() + turnaroundBufferMinutes * 60_000)
      .toISOString()
      .slice(11, 16);
    return {
      conflict: true,
      reason: `Time conflict on ${targetRunway.runwayName}: ${overlapping.flight.flightNumber} occupies ${startFmt}–${bufEndFmt} (includes ${turnaroundBufferMinutes}-min turnaround buffer).`,
      conflictingSchedule: overlapping,
      suggestedRunways: suggestions,
    };
  }

  if (targetRunway.status === 'OCCUPIED') {
    return {
      conflict: true,
      reason: `Runway ${targetRunway.runwayName} is currently OCCUPIED by another active operation.`,
      suggestedRunways: suggestions,
    };
  }

  return {
    conflict: false,
    reason: `Runway ${targetRunway.runwayName} is clear and compatible for ${flight.flightNumber}.`,
    suggestedRunways: suggestions,
  };
}

export function scheduleNextEligibleFlight(
  waitingFlights: Flight[],
  runways: Runway[],
  activeSchedules: FlightSchedule[],
  turnaroundBufferMinutes: number
): {
  assigned: boolean;
  flight?: Flight;
  runway?: Runway;
  startTime?: string;
  endTime?: string;
  message: string;
} {
  const pq = new FlightPriorityQueue();
  for (const f of waitingFlights) {
    if (f.status === 'WAITING') pq.addFlight(f);
  }

  if (pq.isEmpty()) {
    return { assigned: false, message: 'No waiting flights are eligible for scheduling.' };
  }

  const schedulesByRunway = indexActiveSchedulesByRunway(activeSchedules);
  const topPriorityFlight = pq.peekNextFlight()!;

  while (!pq.isEmpty()) {
    const candidate = pq.getNextFlight()!;
    const duration = candidate.estimatedDuration > 0 ? candidate.estimatedDuration : 20;
    const startMs = new Date(candidate.scheduledTime).getTime();
    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(startMs + duration * 60_000).toISOString();

    let fallbackMixed: Runway | undefined;
    let specializedMatch: Runway | undefined;

    for (const r of runways) {
      if (r.status !== 'AVAILABLE') continue;
      if (!isRunwayCompatible(r, candidate)) continue;
      const rSchedules = schedulesByRunway.get(r.id) ?? [];
      if (hasTimeConflict(startIso, endIso, rSchedules, turnaroundBufferMinutes)) continue;

      if (r.runwayType === 'MIXED') {
        if (!fallbackMixed) fallbackMixed = r;
      } else {
        specializedMatch = r;
        break;
      }
    }

    const chosen = specializedMatch ?? fallbackMixed;
    if (chosen) {
      return {
        assigned: true,
        flight: candidate,
        runway: chosen,
        startTime: startIso,
        endTime: endIso,
        message: `Assigned ${candidate.flightNumber} (${candidate.priority} ${candidate.flightType}) to ${chosen.runwayName}`,
      };
    }
  }

  return {
    assigned: false,
    flight: topPriorityFlight,
    message: `No compatible available runway without conflict for waiting flights (highest priority: ${topPriorityFlight.flightNumber} - ${topPriorityFlight.priority} ${topPriorityFlight.flightType}). Flights remain safely in queue.`,
  };
}
