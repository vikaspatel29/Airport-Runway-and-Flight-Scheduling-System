export type FlightType = 'ARRIVAL' | 'DEPARTURE';
export type FlightPriority = 'EMERGENCY' | 'HIGH' | 'NORMAL';
export type FlightStatus = 'WAITING' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
export type RunwayType = 'ARRIVAL' | 'DEPARTURE' | 'MIXED' | 'EMERGENCY';
export type RunwayStatus = 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE';
export type SchedulingStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type UserRole = 'ADMIN' | 'ATC';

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

export interface FlightPayload {
  flightNumber: string;
  airline: string;
  source: string;
  destination: string;
  flightType: FlightType;
  priority: FlightPriority;
  scheduledTime: string;
  estimatedDuration: number;
}

export interface ReschedulePayload {
  scheduledTime: string;
  priority?: FlightPriority;
  estimatedDuration?: number;
}

export interface Runway {
  id: number;
  runwayName: string;
  runwayType: RunwayType;
  status: RunwayStatus;
  createdAt: string;
}

export interface RunwayPayload {
  runwayName: string;
  runwayType: RunwayType;
  status: RunwayStatus;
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

export interface ConflictCheckResponse {
  conflict: boolean;
  message: string;
  suggestedRunways: Runway[];
}

export interface TimelineEntry {
  flightId: number;
  flightNumber: string;
  airline: string;
  source: string;
  destination: string;
  flightType: FlightType;
  priority: FlightPriority;
  runwayId: number | null;
  runwayName: string;
  startTime: string;
  endTime: string;
  status: 'WAITING' | 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
}

export interface QueueOverview {
  priorityQueue: Flight[];
  emergencyQueue: Flight[];
  normalFifoQueue: Flight[];
  availableRunways: Runway[];
}

export interface SchedulingHistoryItem {
  id: number;
  flightId: number | null;
  flightNumber: string | null;
  runwayId: number | null;
  runwayName: string | null;
  action: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  schedulingStatus: string;
  description: string;
  timestamp: string;
}

export interface DashboardStats {
  totalFlights: number;
  scheduledFlights: number;
  waitingFlights: number;
  completedFlights: number;
  emergencyFlights: number;
  highPriorityFlights: number;
  normalFlights: number;
  availableRunways: number;
  occupiedRunways: number;
  maintenanceRunways: number;
  turnaroundBufferMinutes: number;
}

export interface RunwayUtilizationItem {
  runwayName: string;
  runwayType: string;
  status: string;
  assignedCount: number;
  activeCount?: number;
  totalMinutes: number;
}

export interface DailyActivityItem {
  date: string;
  flightCount: number;
  avgWaitMinutes: number;
}

export interface AnalyticsData {
  totalFlights: number;
  waitingFlights: number;
  scheduledFlights: number;
  completedFlights: number;
  cancelledFlights: number;
  emergencyFlights: number;
  highPriorityFlights: number;
  normalFlights: number;
  arrivalFlights: number;
  departureFlights: number;
  schedulingConflictsCount: number;
  averageWaitingTimeMinutes: number;
  runwayUtilizationPercent: number;
  availableRunways: number;
  occupiedRunways: number;
  maintenanceRunways: number;
  runwayBreakdown: RunwayUtilizationItem[];
  dailyActivity: DailyActivityItem[];
}

export interface SystemHealth {
  status: string;
  database: string;
  scheduler: string;
  timestamp: string;
}

export interface JavaSourceFile {
  path: string;
  content: string;
}
