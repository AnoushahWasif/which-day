import { Temporal } from 'temporal-polyfill';
import type { LocalTime } from './convert';

const TRUSTED_DAYS = 90;

/** The day the published data was last confirmed to be the newest release. Null in a local build. */
export function lastChecked(text = import.meta.env.VITE_ZONES_CHECKED as string | undefined): Temporal.PlainDate | null {
  try {
    return text ? Temporal.PlainDate.from(text) : null;
  } catch {
    return null;
  }
}

/** Whether a country may have changed its clocks since the check, in time to affect this date. */
export function mayBeOutdated(shown: LocalTime, checked: Temporal.PlainDate | null, now = Date.now()): boolean {
  if (!checked) return false;
  const today = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO('UTC').toPlainDate();
  return checked.until(today).days > TRUSTED_DAYS && Temporal.PlainDate.compare(shown.toPlainDate(), checked) > 0;
}
