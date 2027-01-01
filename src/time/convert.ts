import { Temporal } from 'temporal-polyfill';
import { stateAt, transitionsBetween, type ZoneState } from './zoneTable';

export type LocalTime = Temporal.PlainDateTime;

/** A point in time as a place's clocks and calendar show it. */
export interface Moment {
  zone: string;
  epochSeconds: number;
  local: LocalTime;
  state: ZoneState;
}

/**
 * What a typed clock time means in a zone. Usually it happens once. When clocks go forward it
 * may not happen at all, and when they go back it happens twice.
 */
export type Resolution =
  | { kind: 'once'; moment: Moment }
  | { kind: 'twice'; moment: Moment; earlier: Moment; later: Moment }
  | { kind: 'skipped'; moment: Moment; clocksStoppedAt: LocalTime; clocksResumedAt: LocalTime };

export const FIRST_YEAR = 1900;
export const LAST_YEAR = 2100;

const DAY = 86_400;
// Wider than any offset or clock change on record, so nothing near the typed time is missed.
const SEARCH_WINDOW = 2 * DAY;
const EPOCH = Temporal.PlainDateTime.from('1970-01-01T00:00');

function asIfUtc(local: LocalTime): number {
  return local.since(EPOCH, { largestUnit: 'second' }).seconds;
}

function wallClock(epochSeconds: number, offset: number): LocalTime {
  return EPOCH.add({ seconds: epochSeconds + offset });
}

export function momentAt(zone: string, epochSeconds: number): Moment {
  const state = stateAt(zone, epochSeconds);
  return { zone, epochSeconds, state, local: wallClock(epochSeconds, state.offset) };
}

export function resolve(zone: string, local: LocalTime, pick: 'earlier' | 'later' = 'earlier'): Resolution {
  const typed = asIfUtc(local);
  const nearby = transitionsBetween(zone, typed - SEARCH_WINDOW, typed + SEARCH_WINDOW);

  const offsets = new Set([stateAt(zone, typed - SEARCH_WINDOW).offset, ...nearby.map((t) => t.after.offset)]);
  const matches = [...offsets]
    .map((offset) => typed - offset)
    .filter((epoch) => epoch + stateAt(zone, epoch).offset === typed)
    .sort((a, b) => a - b)
    .map((epoch) => momentAt(zone, epoch));

  const [first, second] = matches;
  if (first && second) {
    return { kind: 'twice', earlier: first, later: second, moment: pick === 'later' ? second : first };
  }
  if (first) return { kind: 'once', moment: first };

  const gap = nearby.find((t) => typed >= t.at + t.before.offset && typed < t.at + t.after.offset);
  if (!gap) throw new Error(`No reading of ${local.toString()} in ${zone}`);
  return {
    kind: 'skipped',
    // Reading the time with the offset from before the change moves it forward by the length
    // of the gap, as calendar apps do.
    moment: momentAt(zone, typed - gap.before.offset),
    clocksStoppedAt: wallClock(gap.at, gap.before.offset),
    clocksResumedAt: wallClock(gap.at, gap.after.offset),
  };
}

/** What to type, and which reading to choose, to get back to this moment. */
export function typedFor({ zone, local, epochSeconds }: Moment): { local: LocalTime; pick: 'earlier' | 'later' } {
  return { local, pick: resolve(zone, local).moment.epochSeconds === epochSeconds ? 'earlier' : 'later' };
}

export interface DaySpan {
  start: number;
  end: number;
  local: LocalTime;
}

/** The calendar days a zone goes through between two moments. */
export function daySpans(zone: string, start: number, end: number): DaySpan[] {
  const spans: DaySpan[] = [];
  let at = start;
  while (at < end) {
    const { local } = momentAt(zone, at);
    const midnight = local.toPlainDate().add({ days: 1 }).toPlainDateTime();
    const next = Math.min(resolve(zone, midnight).moment.epochSeconds, end);
    spans.push({ start: at, end: next, local });
    at = next;
  }
  return spans;
}

/** The first moment of a place's current calendar day, and of the next one. */
export function dayBounds({ zone, local }: Moment): { start: number; end: number } {
  const midnight = local.toPlainDate().toPlainDateTime();
  return {
    start: resolve(zone, midnight).moment.epochSeconds,
    end: resolve(zone, midnight.add({ days: 1 })).moment.epochSeconds,
  };
}

export interface Comparison {
  /** Calendar days from the source date to the destination date. Can reach 2 either way. */
  dayShift: number;
  /** Seconds the destination's clocks are ahead. Negative when behind. */
  ahead: number;
}

export function compare(source: Moment, destination: Moment): Comparison {
  return {
    dayShift: source.local.toPlainDate().until(destination.local.toPlainDate(), { largestUnit: 'day' }).days,
    ahead: destination.state.offset - source.state.offset,
  };
}

export interface DifferenceChange {
  at: Moment;
  ahead: number;
}

/** The next time within a year that the gap between two places changes. */
export function nextDifferenceChange(source: Moment, destination: Moment): DifferenceChange | null {
  const from = source.epochSeconds;
  const until = from + 366 * DAY;
  const current = compare(source, destination).ahead;
  const times = [source.zone, destination.zone]
    .flatMap((zone) => transitionsBetween(zone, from, until))
    .map((t) => t.at)
    .sort((a, b) => a - b);
  for (const time of times) {
    const ahead = stateAt(destination.zone, time).offset - stateAt(source.zone, time).offset;
    if (ahead !== current) return { at: momentAt(source.zone, time), ahead };
  }
  return null;
}
