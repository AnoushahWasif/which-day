import table from '../data/zones.json';

export interface ZoneState {
  /** Seconds east of UTC. */
  offset: number;
  /** "PKT", "EDT", or a bare offset such as "+05" where no abbreviation is in use. */
  name: string;
}

export interface Transition {
  at: number;
  before: ZoneState;
  after: ZoneState;
}

interface Zone {
  first: ZoneState;
  transitions: Transition[];
}

interface PackedZone {
  types: [number, string][];
  order: string;
  steps: string;
}

const packed = table.zones as unknown as Record<string, PackedZone>;
const aliases = table.aliases as Record<string, string>;
const unpacked = new Map<string, Zone>();

export const IANA_RELEASE = table.release;

function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

/** One name for all zones with identical clocks, such as Asia/Calcutta and Asia/Kolkata. */
export const sharedName = (id: string): string => own(aliases, id) ?? id;

export function isKnownZone(id: string): boolean {
  return own(packed, sharedName(id)) !== undefined;
}

function load(id: string): Zone {
  const name = sharedName(id);
  const ready = unpacked.get(name);
  if (ready) return ready;

  const source = own(packed, name);
  if (!source) throw new RangeError(`Unknown time zone: ${id}`);

  const states = [...source.order].map((digit) => {
    const type = source.types[parseInt(digit, 36)];
    if (!type) throw new Error(`Damaged data for ${name}`);
    return { offset: type[0], name: type[1] };
  });
  const first = states[0];
  if (!first) throw new Error(`Damaged data for ${name}`);

  let at = table.start;
  let before = first;
  const transitions: Transition[] = [];
  const steps = source.steps === '' ? [] : source.steps.split(' ');
  steps.forEach((step, index) => {
    const after = states[index + 1];
    if (!after) throw new Error(`Damaged data for ${name}`);
    at += parseInt(step, 36);
    transitions.push({ at, before, after });
    before = after;
  });

  const zone = { first, transitions };
  unpacked.set(name, zone);
  return zone;
}

/** How many transitions have happened by this moment. */
function countUntil(transitions: Transition[], epochSeconds: number): number {
  let low = 0;
  let high = transitions.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((transitions[middle] as Transition).at <= epochSeconds) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function stateAt(id: string, epochSeconds: number): ZoneState {
  const { first, transitions } = load(id);
  return transitions[countUntil(transitions, epochSeconds) - 1]?.after ?? first;
}

/** Transitions after `from`, up to and including `to`. */
export function transitionsBetween(id: string, from: number, to: number): Transition[] {
  const { transitions } = load(id);
  return transitions.slice(countUntil(transitions, from), countUntil(transitions, to));
}
