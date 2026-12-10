import { FlightPriority, FlightStatus, RunwayStatus } from '../types/airport';

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatTimeOnly(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatDateOnly(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toLocalInputDateTime(iso?: string): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 15 * 60_000);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toLocalDateAndTime(iso?: string): { date: string; time: string } {
  const d = iso ? new Date(iso) : new Date(Date.now() + 15 * 60_000);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

export function priorityTextClass(priority: FlightPriority): string {
  switch (priority) {
    case 'EMERGENCY':
      return 'text-[#EF4444]';
    case 'HIGH':
      return 'text-[#F59E0B]';
    case 'NORMAL':
      return 'text-[#3B82F6]';
  }
}

export function priorityChipClass(priority: FlightPriority): string {
  switch (priority) {
    case 'EMERGENCY':
      return 'border border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]';
    case 'HIGH':
      return 'border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FCD34D]';
    case 'NORMAL':
      return 'border border-[#3B82F6]/35 bg-[#3B82F6]/15 text-[#93C5FD]';
  }
}

export function statusTextClass(status: FlightStatus | string): string {
  switch (status) {
    case 'SCHEDULED':
    case 'ACTIVE':
      return 'text-[#22D3EE]';
    case 'WAITING':
      return 'text-[#F59E0B]';
    case 'COMPLETED':
      return 'text-[#10B981]';
    case 'CANCELLED':
      return 'text-[#94A3B8]';
    default:
      return 'text-[#94A3B8]';
  }
}

export function statusChipClass(status: FlightStatus | string): string {
  switch (status) {
    case 'SCHEDULED':
    case 'ACTIVE':
      return 'border border-[#22D3EE]/35 bg-[#22D3EE]/12 text-[#67E8F9]';
    case 'WAITING':
      return 'border border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FCD34D]';
    case 'COMPLETED':
      return 'border border-[#10B981]/35 bg-[#10B981]/12 text-[#6EE7B7]';
    case 'CANCELLED':
    case 'DELETED':
      return 'border border-slate-600/50 bg-slate-800/70 text-[#94A3B8]';
    default:
      return 'border border-slate-600/50 bg-slate-800/70 text-[#94A3B8]';
  }
}

export function runwayStatusTextClass(status: RunwayStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'text-[#10B981]';
    case 'OCCUPIED':
      return 'text-[#3B82F6]';
    case 'MAINTENANCE':
      return 'text-[#F59E0B]';
  }
}

export function runwayStatusChipClass(status: RunwayStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'border border-[#10B981]/35 bg-[#10B981]/12 text-[#6EE7B7]';
    case 'OCCUPIED':
      return 'border border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#93C5FD]';
    case 'MAINTENANCE':
      return 'border border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#FCD34D]';
  }
}
