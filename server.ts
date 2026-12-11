import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  evaluateAssignment,
  type Flight,
  type FlightPriority,
  FlightPriorityQueue,
  FlightQueue,
  type FlightSchedule,
  type FlightStatus,
  type FlightType,
  indexActiveSchedulesByRunway,
  type Runway,
  type RunwayStatus,
  type RunwayType,
  type SchedulingHistoryEntry,
  scheduleNextEligibleFlight,
  sortFlights,
} from './src/dsa/schedulerEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TURNAROUND_BUFFER_MINUTES = 10;

let nextFlightId = 1;
let nextRunwayId = 1;
let nextScheduleId = 1;
let nextHistoryId = 1;
let insertionOrderSeq = 1;

const runways: Runway[] = [];
const flights: Flight[] = [];
const schedules: FlightSchedule[] = [];
const history: SchedulingHistoryEntry[] = [];

function seedData() {
  const now = new Date();
  now.setSeconds(0, 0);
  const offsetIso = (mins: number) => new Date(now.getTime() + mins * 60_000).toISOString();

  const initialRunways: Array<{ name: string; type: RunwayType; status: RunwayStatus }> = [
    { name: 'RWY-09L', type: 'MIXED', status: 'AVAILABLE' },
    { name: 'RWY-27R', type: 'ARRIVAL', status: 'AVAILABLE' },
    { name: 'RWY-14', type: 'DEPARTURE', status: 'OCCUPIED' },
    { name: 'RWY-32', type: 'EMERGENCY', status: 'AVAILABLE' },
    { name: 'RWY-18C', type: 'MIXED', status: 'MAINTENANCE' },
  ];

  for (const r of initialRunways) {
    runways.push({
      id: nextRunwayId++,
      runwayName: r.name,
      runwayType: r.type,
      status: r.status,
      createdAt: offsetIso(-30),
    });
  }

  const initialFlights: Array<{
    num: string;
    airline: string;
    src: string;
    dst: string;
    type: FlightType;
    priority: FlightPriority;
    mins: number;
    dur: number;
    status: FlightStatus;
    createdOffset: number;
  }> = [
    { num: 'AI-911', airline: 'Air India', src: 'BOM', dst: 'DEL', type: 'ARRIVAL', priority: 'EMERGENCY', mins: 5, dur: 25, status: 'WAITING', createdOffset: -12 },
    { num: '6E-777', airline: 'IndiGo', src: 'DEL', dst: 'BLR', type: 'DEPARTURE', priority: 'EMERGENCY', mins: 12, dur: 20, status: 'WAITING', createdOffset: -10 },
    { num: 'UK-802', airline: 'Vistara', src: 'HYD', dst: 'DEL', type: 'ARRIVAL', priority: 'HIGH', mins: 10, dur: 20, status: 'WAITING', createdOffset: -18 },
    { num: 'SG-404', airline: 'SpiceJet', src: 'DEL', dst: 'CCU', type: 'DEPARTURE', priority: 'HIGH', mins: 15, dur: 20, status: 'WAITING', createdOffset: -15 },
    { num: 'AI-101', airline: 'Air India', src: 'DEL', dst: 'JFK', type: 'DEPARTURE', priority: 'NORMAL', mins: -5, dur: 25, status: 'SCHEDULED', createdOffset: -20 },
    { num: '6E-204', airline: 'IndiGo', src: 'MAA', dst: 'DEL', type: 'ARRIVAL', priority: 'NORMAL', mins: 10, dur: 20, status: 'WAITING', createdOffset: -14 },
    { num: 'QP-318', airline: 'Akasa Air', src: 'DEL', dst: 'GOI', type: 'DEPARTURE', priority: 'NORMAL', mins: 20, dur: 20, status: 'WAITING', createdOffset: -11 },
    { num: 'EK-512', airline: 'Emirates', src: 'DXB', dst: 'DEL', type: 'ARRIVAL', priority: 'NORMAL', mins: 25, dur: 30, status: 'WAITING', createdOffset: -9 },
    { num: 'LH-760', airline: 'Lufthansa', src: 'FRA', dst: 'DEL', type: 'ARRIVAL', priority: 'NORMAL', mins: 40, dur: 25, status: 'WAITING', createdOffset: -8 },
    { num: 'AI-505', airline: 'Air India', src: 'DEL', dst: 'SIN', type: 'DEPARTURE', priority: 'NORMAL', mins: 45, dur: 20, status: 'WAITING', createdOffset: -6 },
    { num: 'UK-945', airline: 'Vistara', src: 'BOM', dst: 'DEL', type: 'ARRIVAL', priority: 'NORMAL', mins: 60, dur: 20, status: 'WAITING', createdOffset: -4 },
    { num: '6E-519', airline: 'IndiGo', src: 'DEL', dst: 'PNQ', type: 'DEPARTURE', priority: 'NORMAL', mins: 75, dur: 15, status: 'WAITING', createdOffset: -2 },
  ];

  for (const f of initialFlights) {
    flights.push({
      id: nextFlightId++,
      flightNumber: f.num,
      airline: f.airline,
      source: f.src,
      destination: f.dst,
      flightType: f.type,
      priority: f.priority,
      scheduledTime: offsetIso(f.mins),
      estimatedDuration: f.dur,
      status: f.status,
      insertionOrder: insertionOrderSeq++,
      createdAt: offsetIso(f.createdOffset),
    });
  }

  const ai101 = flights.find((f) => f.flightNumber === 'AI-101')!;
  const rwy14 = runways.find((r) => r.runwayName === 'RWY-14')!;
  schedules.push({
    id: nextScheduleId++,
    flight: ai101,
    runway: rwy14,
    assignedTime: offsetIso(-5),
    estimatedStartTime: ai101.scheduledTime,
    estimatedEndTime: offsetIso(20),
    schedulingStatus: 'ACTIVE',
  });

  history.unshift({
    id: nextHistoryId++,
    flightId: ai101.id,
    flightNumber: ai101.flightNumber,
    runwayId: rwy14.id,
    runwayName: rwy14.runwayName,
    action: 'FLIGHT_SCHEDULED',
    previousStatus: 'WAITING',
    newStatus: 'SCHEDULED',
    schedulingStatus: 'SCHEDULED',
    description: 'Initial active assignment: AI-101 (NORMAL DEPARTURE) assigned to RWY-14',
    timestamp: offsetIso(-5),
  });
}

seedData();

const app = express();
app.use(express.json());

// --- FLIGHTS API ---
app.get('/api/flights', (_req, res) => {
  res.json(sortFlights(flights));
});

app.get('/api/flights/:id', (req, res) => {
  const id = Number(req.params.id);
  const flight = flights.find((f) => f.id === id);
  if (!flight) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Flight not found with ID: ${id}` });
  }
  return res.json(flight);
});

app.post('/api/flights', (req, res) => {
  const { flightNumber, airline, source, destination, flightType, priority, scheduledTime, estimatedDuration } = req.body;
  if (!flightNumber?.trim() || !airline?.trim() || !source?.trim() || !destination?.trim() || !flightType || !priority || !scheduledTime) {
    return res.status(400).json({ status: 400, error: 'Validation Failed', message: 'All flight fields are required.' });
  }
  const normalizedNum = String(flightNumber).trim().toUpperCase();
  const normalizedSrc = String(source).trim().toUpperCase();
  const normalizedDst = String(destination).trim().toUpperCase();

  if (normalizedSrc === normalizedDst) {
    return res.status(400).json({ status: 400, error: 'Invalid Request', message: 'Source and destination airport codes must be different.' });
  }
  if (flights.some((f) => f.flightNumber.toUpperCase() === normalizedNum)) {
    return res.status(409).json({ status: 409, error: 'Duplicate Resource', message: `Flight number already exists: ${normalizedNum}` });
  }
  const parsedDate = new Date(scheduledTime);
  if (Number.isNaN(parsedDate.getTime())) {
    return res.status(400).json({ status: 400, error: 'Invalid Request', message: 'Invalid scheduled date/time.' });
  }

  const created: Flight = {
    id: nextFlightId++,
    flightNumber: normalizedNum,
    airline: String(airline).trim(),
    source: normalizedSrc,
    destination: normalizedDst,
    flightType,
    priority,
    scheduledTime: parsedDate.toISOString(),
    estimatedDuration: Number(estimatedDuration) >= 5 ? Number(estimatedDuration) : 20,
    status: 'WAITING',
    insertionOrder: insertionOrderSeq++,
    createdAt: new Date().toISOString(),
  };
  flights.push(created);

  history.unshift({
    id: nextHistoryId++,
    flightId: created.id,
    flightNumber: created.flightNumber,
    runwayId: null,
    runwayName: null,
    action: 'FLIGHT_REGISTERED',
    previousStatus: 'NEW',
    newStatus: 'WAITING',
    schedulingStatus: 'WAITING',
    description: `Registered ${created.flightType} flight ${created.flightNumber} (${created.source} -> ${created.destination}) with ${created.priority} priority`,
    timestamp: new Date().toISOString(),
  });

  return res.status(201).json(created);
});

app.put('/api/flights/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = flights.find((f) => f.id === id);
  if (!existing) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Flight not found with ID: ${id}` });
  }
  const { flightNumber, airline, source, destination, flightType, priority, scheduledTime, estimatedDuration, status } = req.body;
  const normalizedNum = String(flightNumber ?? existing.flightNumber).trim().toUpperCase();
  if (flights.some((f) => f.id !== id && f.flightNumber.toUpperCase() === normalizedNum)) {
    return res.status(409).json({ status: 409, error: 'Duplicate Resource', message: `Flight number already exists: ${normalizedNum}` });
  }
  const normalizedSrc = String(source ?? existing.source).trim().toUpperCase();
  const normalizedDst = String(destination ?? existing.destination).trim().toUpperCase();
  if (normalizedSrc === normalizedDst) {
    return res.status(400).json({ status: 400, error: 'Invalid Request', message: 'Source and destination must be different.' });
  }

  const prevStatus = existing.status;
  existing.flightNumber = normalizedNum;
  existing.airline = String(airline ?? existing.airline).trim();
  existing.source = normalizedSrc;
  existing.destination = normalizedDst;
  existing.flightType = flightType ?? existing.flightType;
  existing.priority = priority ?? existing.priority;
  if (scheduledTime) existing.scheduledTime = new Date(scheduledTime).toISOString();
  if (estimatedDuration) existing.estimatedDuration = Math.max(5, Number(estimatedDuration));
  if (status) existing.status = status;

  history.unshift({
    id: nextHistoryId++,
    flightId: existing.id,
    flightNumber: existing.flightNumber,
    runwayId: null,
    runwayName: null,
    action: 'FLIGHT_UPDATED',
    previousStatus: prevStatus,
    newStatus: existing.status,
    schedulingStatus: existing.status,
    description: `Updated flight details for ${existing.flightNumber}`,
    timestamp: new Date().toISOString(),
  });

  return res.json(existing);
});

app.post('/api/flights/:id/cancel', (req, res) => {
  const id = Number(req.params.id);
  const existing = flights.find((f) => f.id === id);
  if (!existing) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Flight not found with ID: ${id}` });
  }
  if (existing.status === 'COMPLETED') {
    return res.status(400).json({ status: 400, error: 'Invalid Request', message: `Completed flight ${existing.flightNumber} cannot be cancelled.` });
  }
  if (existing.status === 'CANCELLED') {
    return res.status(400).json({ status: 400, error: 'Invalid Request', message: `Flight ${existing.flightNumber} is already cancelled.` });
  }
  if (existing.status === 'SCHEDULED' || schedules.some((s) => s.flight.id === id && s.schedulingStatus === 'ACTIVE')) {
    return res.status(400).json({
      status: 400,
      error: 'Invalid Request',
      message: `Cannot cancel flight ${existing.flightNumber} while actively assigned to a runway. Release the runway assignment first.`,
    });
  }

  const prevStatus = existing.status;
  existing.status = 'CANCELLED';

  history.unshift({
    id: nextHistoryId++,
    flightId: existing.id,
    flightNumber: existing.flightNumber,
    runwayId: null,
    runwayName: null,
    action: 'FLIGHT_CANCELLED',
    previousStatus: prevStatus,
    newStatus: 'CANCELLED',
    schedulingStatus: 'CANCELLED',
    description: `Cancelled waiting flight ${existing.flightNumber} and removed from scheduling queue`,
    timestamp: new Date().toISOString(),
  });

  return res.json(existing);
});

app.post('/api/flights/:id/reschedule', (req, res) => {
  const id = Number(req.params.id);
  const existing = flights.find((f) => f.id === id);
  if (!existing) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Flight not found with ID: ${id}` });
  }
  if (existing.status === 'COMPLETED') {
    return res.status(400).json({ status: 400, error: 'Invalid Request', message: `Completed flight ${existing.flightNumber} cannot be rescheduled.` });
  }
  if (schedules.some((s) => s.flight.id === id && s.schedulingStatus === 'ACTIVE')) {
    return res.status(400).json({
      status: 400,
      error: 'Invalid Request',
      message: `Flight ${existing.flightNumber} already has an active runway assignment. Complete or release it before rescheduling.`,
    });
  }

  const { scheduledTime, priority, estimatedDuration } = req.body;
  const parsedDate = new Date(scheduledTime);
  if (!scheduledTime || Number.isNaN(parsedDate.getTime())) {
    return res.status(400).json({ status: 400, error: 'Validation Failed', message: 'Valid scheduled date/time is required.' });
  }

  const prevStatus = existing.status;
  existing.scheduledTime = parsedDate.toISOString();
  if (priority) existing.priority = priority;
  if (estimatedDuration && Number(estimatedDuration) >= 5) {
    existing.estimatedDuration = Number(estimatedDuration);
  }
  existing.status = 'WAITING';

  history.unshift({
    id: nextHistoryId++,
    flightId: existing.id,
    flightNumber: existing.flightNumber,
    runwayId: null,
    runwayName: null,
    action: 'FLIGHT_RESCHEDULED',
    previousStatus: prevStatus,
    newStatus: 'WAITING',
    schedulingStatus: 'WAITING',
    description: `Rescheduled ${existing.flightNumber} to ${existing.scheduledTime.slice(0, 16).replace('T', ' ')} (${existing.priority} priority) and re-indexed in PriorityQueue`,
    timestamp: new Date().toISOString(),
  });

  return res.json(existing);
});

app.delete('/api/flights/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = flights.findIndex((f) => f.id === id);
  if (idx === -1) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Flight not found with ID: ${id}` });
  }
  if (schedules.some((s) => s.flight.id === id && s.schedulingStatus === 'ACTIVE')) {
    return res.status(400).json({
      status: 400,
      error: 'Invalid Request',
      message: `Cannot delete flight ${flights[idx].flightNumber} while it holds an active runway assignment.`,
    });
  }
  const [removed] = flights.splice(idx, 1);
  history.unshift({
    id: nextHistoryId++,
    flightId: removed.id,
    flightNumber: removed.flightNumber,
    runwayId: null,
    runwayName: null,
    action: 'FLIGHT_DELETED',
    previousStatus: removed.status,
    newStatus: 'DELETED',
    schedulingStatus: 'CANCELLED',
    description: `Deleted flight ${removed.flightNumber} from registry`,
    timestamp: new Date().toISOString(),
  });
  return res.status(204).send();
});

// --- RUNWAYS API ---
app.get('/api/runways', (_req, res) => {
  res.json(runways);
});

app.get('/api/runways/:id', (req, res) => {
  const id = Number(req.params.id);
  const runway = runways.find((r) => r.id === id);
  if (!runway) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Runway not found with ID: ${id}` });
  }
  return res.json(runway);
});

app.post('/api/runways', (req, res) => {
  const { runwayName, runwayType, status } = req.body;
  if (!runwayName?.trim() || !runwayType) {
    return res.status(400).json({ status: 400, error: 'Validation Failed', message: 'Runway name and type are required.' });
  }
  const normalizedName = String(runwayName).trim().toUpperCase();
  if (runways.some((r) => r.runwayName.toUpperCase() === normalizedName)) {
    return res.status(409).json({ status: 409, error: 'Duplicate Resource', message: `Runway name already exists: ${normalizedName}` });
  }
  const created: Runway = {
    id: nextRunwayId++,
    runwayName: normalizedName,
    runwayType,
    status: status ?? 'AVAILABLE',
    createdAt: new Date().toISOString(),
  };
  runways.push(created);

  history.unshift({
    id: nextHistoryId++,
    flightId: null,
    flightNumber: null,
    runwayId: created.id,
    runwayName: created.runwayName,
    action: 'RUNWAY_CREATED',
    previousStatus: 'NEW',
    newStatus: created.status,
    schedulingStatus: created.status,
    description: `Added runway ${created.runwayName} (${created.runwayType})`,
    timestamp: new Date().toISOString(),
  });

  return res.status(201).json(created);
});

app.put('/api/runways/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = runways.find((r) => r.id === id);
  if (!existing) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Runway not found with ID: ${id}` });
  }
  const { runwayName, runwayType, status } = req.body;
  const normalizedName = String(runwayName ?? existing.runwayName).trim().toUpperCase();
  if (runways.some((r) => r.id !== id && r.runwayName.toUpperCase() === normalizedName)) {
    return res.status(409).json({ status: 409, error: 'Duplicate Resource', message: `Runway name already exists: ${normalizedName}` });
  }
  if (status === 'MAINTENANCE' && schedules.some((s) => s.runway.id === id && s.schedulingStatus === 'ACTIVE')) {
    return res.status(400).json({
      status: 400,
      error: 'Invalid Request',
      message: `Cannot move ${existing.runwayName} to MAINTENANCE while an active flight is assigned.`,
    });
  }

  const prevStatus = existing.status;
  existing.runwayName = normalizedName;
  existing.runwayType = runwayType ?? existing.runwayType;
  if (status) existing.status = status;

  history.unshift({
    id: nextHistoryId++,
    flightId: null,
    flightNumber: null,
    runwayId: existing.id,
    runwayName: existing.runwayName,
    action: 'RUNWAY_UPDATED',
    previousStatus: prevStatus,
    newStatus: existing.status,
    schedulingStatus: existing.status,
    description: `Updated runway ${existing.runwayName} status to ${existing.status}`,
    timestamp: new Date().toISOString(),
  });

  return res.json(existing);
});

app.delete('/api/runways/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = runways.findIndex((r) => r.id === id);
  if (idx === -1) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Runway not found with ID: ${id}` });
  }
  if (schedules.some((s) => s.runway.id === id && s.schedulingStatus === 'ACTIVE')) {
    return res.status(400).json({ status: 400, error: 'Invalid Request', message: 'Cannot delete runway with active scheduled flights.' });
  }
  runways.splice(idx, 1);
  return res.status(204).send();
});

// --- SCHEDULING API ---
app.post('/api/scheduling/assign', (_req, res) => {
  const waitingFlights = flights.filter((f) => f.status === 'WAITING');
  if (waitingFlights.length === 0) {
    return res.status(409).json({
      status: 409,
      error: 'Scheduling Conflict',
      message: 'Scheduling queue is empty. There are no WAITING flights.',
    });
  }

  const activeSchedules = schedules.filter((s) => s.schedulingStatus === 'ACTIVE');
  const decision = scheduleNextEligibleFlight(waitingFlights, runways, activeSchedules, TURNAROUND_BUFFER_MINUTES);

  if (!decision.assigned || !decision.flight || !decision.runway) {
    history.unshift({
      id: nextHistoryId++,
      flightId: decision.flight?.id ?? null,
      flightNumber: decision.flight?.flightNumber ?? null,
      runwayId: null,
      runwayName: null,
      action: 'ASSIGNMENT_DEFERRED',
      previousStatus: 'WAITING',
      newStatus: 'WAITING',
      schedulingStatus: 'WAITING',
      description: decision.message,
      timestamp: new Date().toISOString(),
    });
    return res.status(409).json({
      status: 409,
      error: 'Scheduling Conflict',
      message: decision.message,
    });
  }

  decision.flight.status = 'SCHEDULED';
  decision.runway.status = 'OCCUPIED';

  const newSchedule: FlightSchedule = {
    id: nextScheduleId++,
    flight: decision.flight,
    runway: decision.runway,
    assignedTime: new Date().toISOString(),
    estimatedStartTime: decision.startTime!,
    estimatedEndTime: decision.endTime!,
    schedulingStatus: 'ACTIVE',
  };
  schedules.push(newSchedule);

  history.unshift({
    id: nextHistoryId++,
    flightId: decision.flight.id,
    flightNumber: decision.flight.flightNumber,
    runwayId: decision.runway.id,
    runwayName: decision.runway.runwayName,
    action: 'FLIGHT_SCHEDULED',
    previousStatus: 'WAITING',
    newStatus: 'SCHEDULED',
    schedulingStatus: 'SCHEDULED',
    description: decision.message,
    timestamp: new Date().toISOString(),
  });

  return res.json({
    success: true,
    message: decision.message,
    assignment: newSchedule,
  });
});

app.post('/api/scheduling/check-conflict', (req, res) => {
  const flightId = Number(req.body.flightId);
  const runwayId = Number(req.body.runwayId);
  const flight = flights.find((f) => f.id === flightId);
  const runway = runways.find((r) => r.id === runwayId);
  if (!flight || !runway) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: 'Flight or Runway not found.' });
  }
  const activeSchedules = schedules.filter((s) => s.schedulingStatus === 'ACTIVE');
  const evaluation = evaluateAssignment(flight, runway, runways, activeSchedules, TURNAROUND_BUFFER_MINUTES);
  return res.json({
    conflict: evaluation.conflict,
    message: evaluation.reason,
    suggestedRunways: evaluation.suggestedRunways,
  });
});

app.post('/api/scheduling/assign-manual', (req, res) => {
  const flightId = Number(req.body.flightId);
  const runwayId = Number(req.body.runwayId);
  const flight = flights.find((f) => f.id === flightId);
  const runway = runways.find((r) => r.id === runwayId);
  if (!flight) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Flight not found with ID: ${flightId}` });
  }
  if (!runway) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Runway not found with ID: ${runwayId}` });
  }
  if (flight.status !== 'WAITING') {
    return res.status(400).json({
      status: 400,
      error: 'Invalid Request',
      message: `Only WAITING flights can be assigned. Current status: ${flight.status}`,
    });
  }
  if (schedules.some((s) => s.flight.id === flight.id && s.schedulingStatus === 'ACTIVE')) {
    return res.status(409).json({
      status: 409,
      error: 'Scheduling Conflict',
      message: `Flight ${flight.flightNumber} already has an active assignment.`,
    });
  }

  const activeSchedules = schedules.filter((s) => s.schedulingStatus === 'ACTIVE');
  const evaluation = evaluateAssignment(flight, runway, runways, activeSchedules, TURNAROUND_BUFFER_MINUTES);

  if (evaluation.conflict) {
    history.unshift({
      id: nextHistoryId++,
      flightId: flight.id,
      flightNumber: flight.flightNumber,
      runwayId: runway.id,
      runwayName: runway.runwayName,
      action: 'ASSIGNMENT_CONFLICT',
      previousStatus: 'WAITING',
      newStatus: 'WAITING',
      schedulingStatus: 'WAITING',
      description: evaluation.reason,
      timestamp: new Date().toISOString(),
    });
    return res.status(409).json({
      status: 409,
      error: 'Scheduling Conflict',
      message: evaluation.reason,
      suggestedRunways: evaluation.suggestedRunways,
    });
  }

  const duration = flight.estimatedDuration > 0 ? flight.estimatedDuration : 20;
  const startIso = new Date(flight.scheduledTime).toISOString();
  const endIso = new Date(new Date(flight.scheduledTime).getTime() + duration * 60_000).toISOString();
  const msg = `Manually assigned ${flight.flightNumber} (${flight.priority} ${flight.flightType}) to ${runway.runwayName}`;

  flight.status = 'SCHEDULED';
  runway.status = 'OCCUPIED';

  const newSchedule: FlightSchedule = {
    id: nextScheduleId++,
    flight,
    runway,
    assignedTime: new Date().toISOString(),
    estimatedStartTime: startIso,
    estimatedEndTime: endIso,
    schedulingStatus: 'ACTIVE',
  };
  schedules.push(newSchedule);

  history.unshift({
    id: nextHistoryId++,
    flightId: flight.id,
    flightNumber: flight.flightNumber,
    runwayId: runway.id,
    runwayName: runway.runwayName,
    action: 'FLIGHT_SCHEDULED',
    previousStatus: 'WAITING',
    newStatus: 'SCHEDULED',
    schedulingStatus: 'SCHEDULED',
    description: msg,
    timestamp: new Date().toISOString(),
  });

  return res.json({ success: true, message: msg, assignment: newSchedule });
});

app.post('/api/scheduling/release/:scheduleId', (req, res) => {
  const scheduleId = Number(req.params.scheduleId);
  const schedule = schedules.find((s) => s.id === scheduleId);
  if (!schedule) {
    return res.status(404).json({ status: 404, error: 'Not Found', message: `Schedule record not found with ID: ${scheduleId}` });
  }
  if (schedule.schedulingStatus !== 'ACTIVE') {
    return res.status(400).json({ status: 400, error: 'Invalid Request', message: `Schedule is already ${schedule.schedulingStatus}` });
  }

  schedule.schedulingStatus = 'COMPLETED';
  schedule.flight.status = 'COMPLETED';
  schedule.runway.status = 'AVAILABLE';

  history.unshift({
    id: nextHistoryId++,
    flightId: schedule.flight.id,
    flightNumber: schedule.flight.flightNumber,
    runwayId: schedule.runway.id,
    runwayName: schedule.runway.runwayName,
    action: 'SCHEDULE_COMPLETED',
    previousStatus: 'SCHEDULED',
    newStatus: 'COMPLETED',
    schedulingStatus: 'COMPLETED',
    description: `Cleared ${schedule.runway.runwayName} after ${schedule.flight.flightNumber} completed runway operation`,
    timestamp: new Date().toISOString(),
  });

  return res.json(schedule);
});

app.get('/api/scheduling/queue', (_req, res) => {
  const waiting = flights
    .filter((f) => f.status === 'WAITING')
    .sort((a, b) => a.insertionOrder - b.insertionOrder);

  const pq = new FlightPriorityQueue();
  const normalFifo = new FlightQueue();
  const emergencyQueue: Flight[] = [];

  for (const f of waiting) {
    pq.addFlight(f);
    if (f.priority === 'EMERGENCY') emergencyQueue.push(f);
    if (f.priority === 'NORMAL') normalFifo.enqueue(f);
  }

  const availableRunways = runways.filter((r) => r.status === 'AVAILABLE');

  res.json({
    priorityQueue: pq.displayQueue(),
    emergencyQueue,
    normalFifoQueue: normalFifo.displayQueue(),
    availableRunways,
  });
});

app.get('/api/scheduling/timeline', (_req, res) => {
  const scheduleByFlightId = new Map<number, FlightSchedule>();
  for (const s of schedules) {
    scheduleByFlightId.set(s.flight.id, s);
  }

  const sortedByTime = [...flights].sort(
    (a, b) => new Date(a.scheduledTime).getTime() - new Date(b.scheduledTime).getTime() || a.insertionOrder - b.insertionOrder
  );

  const timeline = sortedByTime.map((f) => {
    const s = scheduleByFlightId.get(f.id);
    const dur = f.estimatedDuration > 0 ? f.estimatedDuration : 20;
    const defaultEnd = new Date(new Date(f.scheduledTime).getTime() + dur * 60_000).toISOString();
    return {
      flightId: f.id,
      flightNumber: f.flightNumber,
      airline: f.airline,
      source: f.source,
      destination: f.destination,
      flightType: f.flightType,
      priority: f.priority,
      runwayId: s ? s.runway.id : null,
      runwayName: s ? s.runway.runwayName : 'Unassigned Queue',
      startTime: s ? s.estimatedStartTime : f.scheduledTime,
      endTime: s ? s.estimatedEndTime : defaultEnd,
      status: s ? (s.schedulingStatus === 'ACTIVE' ? 'ACTIVE' : f.status) : f.status,
    };
  });

  res.json(timeline);
});

app.get('/api/scheduling/assignments', (_req, res) => {
  res.json(schedules);
});

app.get('/api/scheduling/history', (_req, res) => {
  res.json(history);
});

// --- DASHBOARD & ANALYTICS API ---
app.get('/api/dashboard/stats', (_req, res) => {
  res.json({
    totalFlights: flights.length,
    scheduledFlights: flights.filter((f) => f.status === 'SCHEDULED').length,
    waitingFlights: flights.filter((f) => f.status === 'WAITING').length,
    completedFlights: flights.filter((f) => f.status === 'COMPLETED').length,
    emergencyFlights: flights.filter((f) => f.priority === 'EMERGENCY').length,
    highPriorityFlights: flights.filter((f) => f.priority === 'HIGH').length,
    normalFlights: flights.filter((f) => f.priority === 'NORMAL').length,
    availableRunways: runways.filter((r) => r.status === 'AVAILABLE').length,
    occupiedRunways: runways.filter((r) => r.status === 'OCCUPIED').length,
    maintenanceRunways: runways.filter((r) => r.status === 'MAINTENANCE').length,
    turnaroundBufferMinutes: TURNAROUND_BUFFER_MINUTES,
  });
});

app.get('/api/dashboard/health', (_req, res) => {
  res.json({
    status: 'OPERATIONAL',
    database: 'PostgreSQL / Synced',
    scheduler: 'READY',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/dashboard/analytics', (_req, res) => {
  const scheduleByFlightId = new Map<number, FlightSchedule>();
  for (const s of schedules) {
    scheduleByFlightId.set(s.flight.id, s);
  }

  const nowMs = Date.now();
  let totalWaitMins = 0;
  let waitCount = 0;
  const countByDate = new Map<string, number>();
  const waitByDate = new Map<string, number[]>();

  for (const f of flights) {
    const dateKey = f.scheduledTime.slice(0, 10);
    countByDate.set(dateKey, (countByDate.get(dateKey) ?? 0) + 1);

    if (f.status === 'CANCELLED') continue;
    const s = scheduleByFlightId.get(f.id);
    let mins: number | null = null;
    if (s) {
      mins = Math.max(0, (new Date(s.assignedTime).getTime() - new Date(f.createdAt).getTime()) / 60_000);
    } else if (f.status === 'WAITING') {
      mins = Math.max(0, (nowMs - new Date(f.createdAt).getTime()) / 60_000);
    }
    if (mins !== null) {
      totalWaitMins += mins;
      waitCount++;
      const arr = waitByDate.get(dateKey) ?? [];
      arr.push(mins);
      waitByDate.set(dateKey, arr);
    }
  }

  const avail = runways.filter((r) => r.status === 'AVAILABLE').length;
  const occ = runways.filter((r) => r.status === 'OCCUPIED').length;
  const maint = runways.filter((r) => r.status === 'MAINTENANCE').length;
  const operational = avail + occ;
  const utilization = operational > 0 ? Math.round((occ / operational) * 1000) / 10 : 0;

  const schedulesByRunway = indexActiveSchedulesByRunway(schedules);
  const allByRunway = new Map<number, FlightSchedule[]>();
  for (const s of schedules) {
    const arr = allByRunway.get(s.runway.id) ?? [];
    arr.push(s);
    allByRunway.set(s.runway.id, arr);
  }

  const runwayBreakdown = runways.map((r) => {
    const rList = allByRunway.get(r.id) ?? [];
    const totalMinutes = rList.reduce(
      (sum, s) => sum + Math.max(0, Math.round((new Date(s.estimatedEndTime).getTime() - new Date(s.estimatedStartTime).getTime()) / 60_000)),
      0
    );
    return {
      runwayName: r.runwayName,
      runwayType: r.runwayType,
      status: r.status,
      assignedCount: rList.length,
      activeCount: (schedulesByRunway.get(r.id) ?? []).length,
      totalMinutes,
    };
  });

  const dailyActivity = [...countByDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, flightCount]) => {
      const waits = waitByDate.get(date) ?? [];
      const avgWaitMinutes = waits.length > 0
        ? Math.round((waits.reduce((s, v) => s + v, 0) / waits.length) * 10) / 10
        : 0;
      return { date, flightCount, avgWaitMinutes };
    });

  res.json({
    totalFlights: flights.length,
    waitingFlights: flights.filter((f) => f.status === 'WAITING').length,
    scheduledFlights: flights.filter((f) => f.status === 'SCHEDULED').length,
    completedFlights: flights.filter((f) => f.status === 'COMPLETED').length,
    cancelledFlights: flights.filter((f) => f.status === 'CANCELLED').length,
    emergencyFlights: flights.filter((f) => f.priority === 'EMERGENCY').length,
    highPriorityFlights: flights.filter((f) => f.priority === 'HIGH').length,
    normalFlights: flights.filter((f) => f.priority === 'NORMAL').length,
    arrivalFlights: flights.filter((f) => f.flightType === 'ARRIVAL').length,
    departureFlights: flights.filter((f) => f.flightType === 'DEPARTURE').length,
    schedulingConflictsCount: history.filter((h) => h.action === 'ASSIGNMENT_CONFLICT' || h.action === 'ASSIGNMENT_DEFERRED').length,
    averageWaitingTimeMinutes: waitCount > 0 ? Math.round((totalWaitMins / waitCount) * 10) / 10 : 0,
    runwayUtilizationPercent: utilization,
    availableRunways: avail,
    occupiedRunways: occ,
    maintenanceRunways: maint,
    runwayBreakdown,
    dailyActivity,
  });
});

// --- JAVA SOURCE EXPLORER ENDPOINT ---
app.get('/api/java-blueprint', (_req, res) => {
  const baseDir = path.join(__dirname, 'spring-boot-project');
  const results: Array<{ path: string; content: string }> = [];

  function walk(dir: string) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (/\.(java|xml|sql|properties|md)$/.test(entry.name)) {
        const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
        results.push({ path: rel, content: fs.readFileSync(fullPath, 'utf-8') });
      }
    }
  }

  walk(baseDir);
  results.sort((a, b) => a.path.localeCompare(b.path));
  res.json(results);
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true as const },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AeroSchedule ATC server listening on http://localhost:${PORT}`);
  });
}

startServer();
