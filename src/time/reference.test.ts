// @vitest-environment node
import table from '../data/zones.json';
import { stateAt, transitionsBetween } from './zoneTable';

/*
 * Compares the shipped table with the time zone data inside Node, which comes from the ICU
 * project and shares no code with scripts/build_zones.py.
 */

const DAY = 86_400;
const START = Date.UTC(1900, 0, 1) / 1000;
const END = Date.UTC(2101, 0, 1) / 1000;

function referenceOffsets(zone: string): (epoch: number) => number {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  return (epoch) => {
    const parts = new Map(format.formatToParts(epoch * 1000).map((p) => [p.type, Number(p.value)]));
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? NaN;
    return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) / 1000 - epoch;
  };
}

/** Where 2026f differs from 2026e, from its release notes. */
function changedIn2026f(zone: string, epoch: number): boolean {
  const year = new Date(epoch * 1000).getUTCFullYear();
  if (zone === 'America/Havana') return year === 2026 || year === 2027;
  return zone.startsWith('America/') && (year === 1965 || year === 1966);
}

describe('against the time zone data in Node', () => {
  it('runs on a Node whose data version is understood', () => {
    // A different version needs its own list of expected differences, like the one above.
    expect(['2026e', '2026f']).toContain(process.versions.tz);
  });

  it('agrees around every clock change and between them', { timeout: 120_000 }, () => {
    let checks = 0;
    const unexpected: string[] = [];
    const explained = new Set<string>();

    for (const zone of Object.keys(table.zones)) {
      // A placeholder for "not set up yet", which ICU leaves out.
      if (zone === 'Factory') continue;
      const reference = referenceOffsets(zone);
      const moments = transitionsBetween(zone, START, END).flatMap((t) => [t.at - 1, t.at]);
      for (let at = START; at < END; at += 61 * DAY) moments.push(at);

      for (const at of moments) {
        checks += 1;
        const ours = stateAt(zone, at).offset;
        const theirs = reference(at);
        if (ours === theirs) continue;
        if (process.versions.tz === '2026e' && changedIn2026f(zone, at)) explained.add(zone);
        else unexpected.push(`${zone} ${new Date(at * 1000).toISOString()}: ${String(ours)}, Node has ${String(theirs)}`);
      }
    }

    console.info(`${checks.toLocaleString('en')} checks against Node ${process.versions.tz ?? ''}; known 2026f differences in ${String(explained.size)} zones`);
    expect(unexpected).toEqual([]);
    expect(checks).toBeGreaterThan(400_000);
    if (process.versions.tz === '2026e') expect(explained).toContain('America/Havana');
  });
});
