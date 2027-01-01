import type { LocalTime } from './convert';
import type { ZoneState } from './zoneTable';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type CalendarDate = Pick<LocalTime, 'year' | 'month' | 'day' | 'dayOfWeek'>;

const two = (n: number) => String(n).padStart(2, '0');
const count = (n: number, unit: string) => `${String(n)} ${unit}${n === 1 ? '' : 's'}`;

export const weekday = (date: CalendarDate) => WEEKDAYS[date.dayOfWeek - 1] ?? '';
export const monthName = (date: CalendarDate) => MONTHS[date.month - 1] ?? '';

/** "18 January 2027" */
export const dayMonthYear = (date: CalendarDate) => `${String(date.day)} ${monthName(date)} ${String(date.year)}`;

/** "Monday, 18 January 2027" */
export const fullDate = (date: CalendarDate) => `${weekday(date)}, ${dayMonthYear(date)}`;

/** "4:00 PM" or "16:00" */
export function clock(time: Pick<LocalTime, 'hour' | 'minute'>, hour12: boolean): string {
  if (!hour12) return `${two(time.hour)}:${two(time.minute)}`;
  return `${String(time.hour % 12 || 12)}:${two(time.minute)} ${time.hour < 12 ? 'AM' : 'PM'}`;
}

/** "10 hours", "5 hours 45 minutes". Seconds only appear before standard time existed. */
export function duration(seconds: number): string {
  const total = Math.abs(seconds);
  const parts = [
    [Math.floor(total / 3600), 'hour'],
    [Math.floor(total / 60) % 60, 'minute'],
    [total % 60, 'second'],
  ] as const;
  return parts.filter(([n]) => n > 0).map(([n, unit]) => count(n, unit)).join(' ') || '0 hours';
}

/** "UTC-5", "UTC+5:45" */
export function utcOffset(offset: number): string {
  if (offset === 0) return 'UTC';
  const total = Math.abs(offset);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = total % 60;
  const rest = (minutes || seconds ? `:${two(minutes)}` : '') + (seconds ? `:${two(seconds)}` : '');
  return `UTC${offset < 0 ? '−' : '+'}${String(Math.floor(total / 3600))}${rest}`;
}

/** "EST, UTC-5". Zones without an abbreviation only have the offset. */
export function zoneLabel(state: ZoneState): string {
  const offset = utcOffset(state.offset);
  return /^[A-Z]{3,}$/.test(state.name) && state.name !== offset ? `${state.name}, ${offset}` : offset;
}

export function dayShiftLabel(dayShift: number): string {
  if (dayShift === 0) return 'Same day';
  if (dayShift === 1) return 'Next day';
  if (dayShift === -1) return 'Previous day';
  return dayShift > 0 ? `${String(dayShift)} days later` : `${String(-dayShift)} days earlier`;
}

/** Worth saying when crossing midnight also crosses into another month or year. */
export function calendarNote(source: CalendarDate, destination: CalendarDate): string {
  const later = destination.year * 12 + destination.month > source.year * 12 + source.month;
  const word = later ? 'already' : 'still';
  if (source.year !== destination.year) return `${word} ${String(destination.year)}`;
  if (source.month !== destination.month) return `${word} ${monthName(destination)}`;
  return '';
}

/** "10 hours behind Faisalabad" */
export function difference(ahead: number, from: string): string {
  if (ahead === 0) return `Same time as ${from}`;
  return `${duration(ahead)} ${ahead > 0 ? 'ahead of' : 'behind'} ${from}`;
}
