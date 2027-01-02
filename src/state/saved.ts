import { findPlace, placeForZone, type Place } from '../places/places';
import { MAX_PLACES } from './link';

/** What stays in this browser. Nothing is sent anywhere. */
export interface Saved {
  from: string;
  to: string[];
  hour12: boolean;
  favourites: string[];
  /** How often each place was picked. */
  uses: Record<string, number>;
}

const KEY = 'which-day';
const STARTING_PLACES = [
  'new-york-us', 'los-angeles-us', 'london-gb', 'toronto-ca', 'dubai-ae', 'seoul-kr', 'tokyo-jp', 'sydney-au',
];

export function deviceZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function defaults(zone = deviceZone()): Saved {
  const from = placeForZone(zone)?.id ?? 'karachi-pk';
  return { from, to: STARTING_PLACES.filter((id) => id !== from), hour12: true, favourites: [], uses: {} };
}

const knownIds = (value: unknown): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === 'string' && findPlace(id) !== undefined))].slice(0, MAX_PLACES)
    : [];

/** Each field falls back on its own, so one damaged value doesn't lose the rest. */
export function parseSaved(text: string | null, fallback: Saved): Saved {
  let raw: unknown;
  try {
    raw = JSON.parse(text ?? 'null');
  } catch {
    return fallback;
  }
  if (typeof raw !== 'object' || raw === null) return fallback;
  const value = raw as Partial<Record<keyof Saved, unknown>>;
  const to = knownIds(value.to);
  const uses = typeof value.uses === 'object' && value.uses !== null ? Object.entries(value.uses) : [];
  return {
    from: typeof value.from === 'string' && findPlace(value.from) ? value.from : fallback.from,
    to: to.length > 0 ? to : fallback.to,
    hour12: typeof value.hour12 === 'boolean' ? value.hour12 : fallback.hour12,
    favourites: knownIds(value.favourites),
    uses: Object.fromEntries(
      uses.filter((pair): pair is [string, number] => Number.isSafeInteger(pair[1]) && findPlace(pair[0]) !== undefined),
    ),
  };
}

export function loadSaved(): Saved {
  const fallback = defaults();
  try {
    return parseSaved(localStorage.getItem(KEY), fallback);
  } catch {
    return fallback;
  }
}

export function save(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Storage is off or full. The app still works, it just won't remember.
  }
}

export interface Suggestion {
  place: Place;
  reason: 'Favourite' | 'Used often';
}

export function suggestions({ favourites, uses }: Saved): Suggestion[] {
  const often = Object.entries(uses)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
    .filter((id) => !favourites.includes(id))
    .slice(0, 5);
  const named = (ids: string[], reason: Suggestion['reason']) =>
    ids.flatMap((id) => {
      const place = findPlace(id);
      return place ? [{ place, reason }] : [];
    });
  return [...named(favourites, 'Favourite'), ...named(often, 'Used often')];
}
