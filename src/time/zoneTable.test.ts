import { IANA_RELEASE, isKnownZone, stateAt } from './zoneTable';
import cities from '../data/cities.json';

const seconds = (iso: string) => Date.parse(iso) / 1000;

describe('zone table', () => {
  it('has data for every zone the city list uses', () => {
    expect(cities.zones.filter((zone) => !isKnownZone(zone))).toEqual([]);
  });

  it('refuses unknown names, including ones every object has', () => {
    expect(isKnownZone('Mars/Olympus')).toBe(false);
    expect(isKnownZone('constructor')).toBe(false);
    expect(() => stateAt('Mars/Olympus', 0)).toThrow(RangeError);
  });

  it('follows renamed zones', () => {
    expect(stateAt('Asia/Calcutta', 0)).toEqual(stateAt('Asia/Kolkata', 0));
  });

  it('changes at the exact second', () => {
    const change = seconds('2027-03-14T07:00:00Z');
    expect(stateAt('America/New_York', change - 1)).toEqual({ offset: -18_000, name: 'EST' });
    expect(stateAt('America/New_York', change)).toEqual({ offset: -14_400, name: 'EDT' });
  });

  it('has the 2026 law changes', () => {
    const january = seconds('2027-01-18T11:00:00Z');
    expect(IANA_RELEASE >= '2026f').toBe(true);
    expect(stateAt('America/Havana', january).offset).toBe(-4 * 3600);
    expect(stateAt('America/Vancouver', january).offset).toBe(-7 * 3600);
    expect(stateAt('America/Edmonton', january).offset).toBe(-6 * 3600);
  });

  it('keeps applying daylight saving rules to the end of the range', () => {
    expect(stateAt('Europe/London', seconds('2100-07-01T00:00:00Z')).offset).toBe(3600);
    expect(stateAt('Europe/London', seconds('2100-12-01T00:00:00Z')).offset).toBe(0);
  });
});
