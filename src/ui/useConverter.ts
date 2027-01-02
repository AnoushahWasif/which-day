import { useEffect, useMemo, useReducer } from 'react';
import { findPlace, placeForZone, type Place } from '../places/places';
import { fromHash, MAX_PLACES, toHash, type Conversion } from '../state/link';
import { deviceZone, loadSaved, save, type Saved } from '../state/saved';
import { compare, momentAt, resolve, typedFor, type Comparison, type LocalTime, type Moment } from '../time/convert';
import { isKnownZone } from '../time/zoneTable';
import { useNow } from './useNow';

interface State {
  saved: Saved;
  from: Place;
  to: Place[];
  /** Null while following the current time. */
  typed: { local: LocalTime; pick: 'earlier' | 'later' } | null;
  notice: string;
  /** False while showing someone else's link, so opening it doesn't replace your own places. */
  mine: boolean;
  /** A shared link was opened, so the reader may be somewhere else. */
  opened: boolean;
}

type Action =
  | { type: 'from' | 'main' | 'add'; place: Place }
  | { type: 'remove' | 'favourite'; place: Place }
  | { type: 'time'; local: LocalTime; pick?: 'earlier' | 'later' }
  | { type: 'swap'; destination: Moment }
  | { type: 'now' }
  | { type: 'clock'; hour12: boolean }
  | { type: 'link'; hash: string };

const places = (ids: string[]) => ids.flatMap((id) => findPlace(id) ?? []);
const without = (list: Place[], place: Place) => list.filter((p) => p.id !== place.id);

function openLink(state: State, hash: string): State {
  const link = fromHash(hash);
  if (link.kind === 'none') return state;
  if (link.kind === 'broken') {
    return { ...state, typed: null, opened: false, notice: 'That link is damaged or incomplete, so this is the current time instead.' };
  }
  const { from, to, local, pick } = link.conversion;
  const notice = link.missing > 0 ? 'Some places in that link are not in the city list and were left out.' : '';
  return { ...state, from, to, typed: { local, pick }, notice, mine: false, opened: true };
}

function start(hash: string): State {
  const saved = loadSaved();
  const from = findPlace(saved.from);
  if (!from) throw new Error(`Default place ${saved.from} is missing from the city list`);
  return openLink({ saved, from, to: places(saved.to), typed: null, notice: '', mine: true, opened: false }, hash);
}

function used(saved: Saved, place: Place): Saved {
  return { ...saved, uses: { ...saved.uses, [place.id]: (saved.uses[place.id] ?? 0) + 1 } };
}

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'from': {
      const typed = state.typed && { local: state.typed.local, pick: 'earlier' as const };
      return { ...state, from: action.place, typed, saved: used(state.saved, action.place), mine: true };
    }
    case 'main':
      return {
        ...state,
        to: [action.place, ...without(state.to, action.place)].slice(0, MAX_PLACES),
        saved: used(state.saved, action.place),
        mine: true,
      };
    case 'add':
      if (state.to.length >= MAX_PLACES || state.to.some((p) => p.id === action.place.id)) return state;
      return { ...state, to: [...state.to, action.place], saved: used(state.saved, action.place), mine: true };
    case 'remove':
      return state.to.length > 1 ? { ...state, to: without(state.to, action.place), mine: true } : state;
    case 'favourite': {
      const { favourites } = state.saved;
      const { id } = action.place;
      const next = favourites.includes(id) ? favourites.filter((f) => f !== id) : [...favourites, id];
      return { ...state, saved: { ...state.saved, favourites: next } };
    }
    case 'time':
      return { ...state, typed: { local: action.local, pick: action.pick ?? 'earlier' }, notice: '' };
    case 'swap': {
      const [main, ...rest] = state.to;
      if (!main) return state;
      // The same moment seen from the other side.
      return {
        ...state,
        from: main,
        to: [state.from, ...without(rest, state.from)],
        typed: state.typed && typedFor(action.destination),
        mine: true,
      };
    }
    case 'now':
      return { ...state, typed: null, notice: '', opened: false };
    case 'clock':
      return { ...state, saved: { ...state.saved, hour12: action.hour12 } };
    case 'link':
      return openLink(state, action.hash);
  }
}

export interface Result extends Comparison {
  place: Place;
  moment: Moment;
}

export interface ReaderTime extends Comparison {
  /** Empty when no listed city is in the reader's zone. */
  city: string;
  moment: Moment;
}

/** The reader's own time, unless one of the two main places already shows it. */
function readerTime(source: Moment, main: Moment | undefined): ReaderTime | null {
  const zone = deviceZone();
  if (!isKnownZone(zone)) return null;
  const moment = momentAt(zone, source.epochSeconds);
  if ([source, main].some((m) => m?.state.offset === moment.state.offset)) return null;
  return { city: placeForZone(zone)?.name ?? '', moment, ...compare(source, moment) };
}

export function useConverter() {
  const [state, dispatch] = useReducer(reduce, window.location.hash, start);
  const { from, to, typed, saved, mine, opened } = state;
  const now = useNow(typed === null);

  const resolution = useMemo(
    () => (typed ? resolve(from.zone, typed.local, typed.pick) : { kind: 'once' as const, moment: momentAt(from.zone, now) }),
    [from, typed, now],
  );
  const source = resolution.moment;
  const results = useMemo<Result[]>(
    () =>
      to.map((place) => {
        const moment = momentAt(place.zone, source.epochSeconds);
        return { place, moment, ...compare(source, moment) };
      }),
    [to, source],
  );
  const reader = useMemo(() => (opened ? readerTime(source, results[0]?.moment) : null), [opened, source, results]);

  useEffect(() => {
    save(mine ? { ...saved, from: from.id, to: to.map((p) => p.id) } : saved);
  }, [saved, from, to, mine]);

  const conversion: Conversion = { from, to, local: typed?.local ?? source.local, pick: typed?.pick ?? 'earlier' };
  const hash = typed ? toHash(conversion) : '';
  useEffect(() => {
    // Dragging the slider changes the time many times a second, and Safari limits how often
    // a page may change its address.
    const timer = window.setTimeout(() => {
      if (window.location.hash !== hash) {
        window.history.replaceState(null, '', hash || window.location.pathname + window.location.search);
      }
    }, 300);
    return () => { window.clearTimeout(timer); };
  }, [hash]);

  useEffect(() => {
    const open = () => { dispatch({ type: 'link', hash: window.location.hash }); };
    window.addEventListener('hashchange', open);
    return () => { window.removeEventListener('hashchange', open); };
  }, []);

  return { state, dispatch, resolution, source, results, reader, shareHash: toHash(conversion), live: typed === null };
}
