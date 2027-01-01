import { Temporal } from 'temporal-polyfill';
import { findPlace, type Place } from '../places/places';
import { FIRST_YEAR, LAST_YEAR, type LocalTime } from '../time/convert';

export const MAX_PLACES = 20;

export interface Conversion {
  from: Place;
  /** The first one is the large result. */
  to: Place[];
  local: LocalTime;
  /** Which one is meant when the clocks show this time twice. */
  pick: 'earlier' | 'later';
}

export function parseLocal(text: string): LocalTime | null {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(text)) return null;
  try {
    const local = Temporal.PlainDateTime.from(text, { overflow: 'reject' });
    return local.year >= FIRST_YEAR && local.year <= LAST_YEAR ? local : null;
  } catch {
    return null;
  }
}

export function toHash({ from, to, local, pick }: Conversion): string {
  const time = local.toString({ smallestUnit: 'minute' });
  const again = pick === 'later' ? '&second=1' : '';
  return `#t=${time}&from=${from.id}&to=${to.map((p) => p.id).join(',')}${again}`;
}

export type ParsedLink =
  | { kind: 'none' }
  | { kind: 'broken' }
  | { kind: 'ok'; conversion: Conversion; missing: number };

/** Links can be edited or cut short by chat apps, so nothing in them is trusted. */
export function fromHash(hash: string): ParsedLink {
  if (hash === '' || hash === '#') return { kind: 'none' };
  const params = new URLSearchParams(hash.slice(1));
  const local = parseLocal(params.get('t') ?? '');
  const from = findPlace(params.get('from') ?? '');
  const ids = [...new Set((params.get('to') ?? '').split(',').filter(Boolean))].slice(0, MAX_PLACES);
  const to = ids.flatMap((id) => findPlace(id) ?? []);
  if (!local || !from || to.length === 0) return { kind: 'broken' };
  const pick = params.get('second') === '1' ? 'later' : 'earlier';
  return { kind: 'ok', conversion: { from, to, local, pick }, missing: ids.length - to.length };
}
