import { Temporal } from 'temporal-polyfill';
import { compare, dayBounds, daySpans, momentAt, nextDifferenceChange, resolve, typedFor } from './convert';

const at = (text: string) => Temporal.PlainDateTime.from(text);

/** "2027-01-18T06:00 Mon -5 day+0": everything a user reads off a result. */
function convert(from: string, local: string, to: string, pick?: 'earlier' | 'later'): string {
  const source = resolve(from, at(local), pick).moment;
  const destination = momentAt(to, source.epochSeconds);
  const { dayShift } = compare(source, destination);
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][destination.local.dayOfWeek - 1] ?? '?';
  const sign = dayShift >= 0 ? '+' : '';
  return `${destination.local.toString({ smallestUnit: 'minute' })} ${weekday} day${sign}${String(dayShift)}`;
}

const KARACHI = 'Asia/Karachi';
const NEW_YORK = 'America/New_York';

describe('the example from the brief: Pakistan, 18 January 2027, 4:00 PM', () => {
  // Checked by hand against timeanddate.com on 2 January 2027.
  it.each([
    [NEW_YORK, '2027-01-18T06:00 Mon day+0'],
    ['America/Los_Angeles', '2027-01-18T03:00 Mon day+0'],
    ['Asia/Tokyo', '2027-01-18T20:00 Mon day+0'],
    ['Australia/Sydney', '2027-01-18T22:00 Mon day+0'],
    ['America/Havana', '2027-01-18T07:00 Mon day+0'],
    ['America/Vancouver', '2027-01-18T04:00 Mon day+0'],
  ])('%s', (zone, expected) => {
    expect(convert(KARACHI, '2027-01-18T16:00', zone)).toBe(expected);
  });
});

describe('the calendar day', () => {
  it.each([
    ['previous day', KARACHI, '2027-01-18T09:00', NEW_YORK, '2027-01-17T23:00 Sun day-1'],
    ['next day', NEW_YORK, '2027-01-18T20:00', 'Asia/Seoul', '2027-01-19T10:00 Tue day+1'],
    ['exactly midnight is the new day', KARACHI, '2027-01-18T10:00', NEW_YORK, '2027-01-18T00:00 Mon day+0'],
    ['one minute before midnight is not', KARACHI, '2027-01-18T09:59', NEW_YORK, '2027-01-17T23:59 Sun day-1'],
    ['previous month', KARACHI, '2027-03-01T08:00', NEW_YORK, '2027-02-28T22:00 Sun day-1'],
    ['next month', NEW_YORK, '2027-04-30T22:00', 'Asia/Tokyo', '2027-05-01T11:00 Sat day+1'],
    ['midnight on New Year\'s Day', KARACHI, '2027-01-01T05:00', 'Europe/London', '2027-01-01T00:00 Fri day+0'],
    ['previous year', KARACHI, '2027-01-01T05:00', NEW_YORK, '2026-12-31T19:00 Thu day-1'],
    ['next year', 'America/Los_Angeles', '2027-12-31T18:00', 'Australia/Sydney', '2028-01-01T13:00 Sat day+1'],
    ['half-hour offset', 'Europe/London', '2027-01-18T18:45', 'Asia/Kolkata', '2027-01-19T00:15 Tue day+1'],
    ['45-minute offset', 'Europe/London', '2027-01-18T18:14', 'Asia/Kathmandu', '2027-01-18T23:59 Mon day+0'],
    ['two days back', 'Pacific/Kiritimati', '2027-01-20T00:30', 'Pacific/Pago_Pago', '2027-01-18T23:30 Mon day-2'],
    ['two days on', 'Pacific/Pago_Pago', '2027-01-18T23:30', 'Pacific/Kiritimati', '2027-01-20T00:30 Wed day+2'],
  ])('%s', (_name, from, local, to, expected) => {
    expect(convert(from, local, to)).toBe(expected);
  });
});

describe('leap years', () => {
  it.each([
    ['into 29 February', NEW_YORK, '2028-02-28T20:00', KARACHI, '2028-02-29T06:00 Tue day+1'],
    ['back to 29 February', KARACHI, '2028-03-01T06:00', NEW_YORK, '2028-02-29T20:00 Tue day-1'],
    ['no 29 February in 2027', KARACHI, '2027-03-01T06:00', NEW_YORK, '2027-02-28T20:00 Sun day-1'],
    ['2000 was a leap year', KARACHI, '2000-03-01T06:00', NEW_YORK, '2000-02-29T20:00 Tue day-1'],
    ['2100 is not', KARACHI, '2100-03-01T06:00', NEW_YORK, '2100-02-28T20:00 Sun day-1'],
  ])('%s', (_name, from, local, to, expected) => {
    expect(convert(from, local, to)).toBe(expected);
  });
});

describe('daylight saving', () => {
  it('moves the result when only one side changes its clocks', () => {
    expect(convert(KARACHI, '2027-01-18T16:00', NEW_YORK)).toBe('2027-01-18T06:00 Mon day+0');
    expect(convert(KARACHI, '2027-07-18T16:00', NEW_YORK)).toBe('2027-07-18T07:00 Sun day+0');
  });

  it('handles the weeks when London and New York are out of step', () => {
    expect(convert('Europe/London', '2027-03-10T12:00', NEW_YORK)).toContain('T07:00');
    expect(convert('Europe/London', '2027-03-20T12:00', NEW_YORK)).toContain('T08:00');
    expect(convert('Europe/London', '2027-04-10T12:00', NEW_YORK)).toContain('T07:00');
  });

  it('handles opposite seasons in the two hemispheres', () => {
    expect(convert('Europe/London', '2027-01-18T12:00', 'Australia/Sydney')).toContain('T23:00');
    expect(convert('Europe/London', '2027-07-18T12:00', 'Australia/Sydney')).toContain('T21:00');
  });

  it('recognises a time the clocks skip, and moves it forward', () => {
    const result = resolve(NEW_YORK, at('2027-03-14T02:30'));
    expect(result.kind).toBe('skipped');
    expect(result.moment.local.toString()).toBe('2027-03-14T03:30:00');
    if (result.kind !== 'skipped') return;
    expect(result.clocksStoppedAt.toString()).toBe('2027-03-14T02:00:00');
    expect(result.clocksResumedAt.toString()).toBe('2027-03-14T03:00:00');
  });

  it('treats the edges of the skipped hour as normal times', () => {
    expect(resolve(NEW_YORK, at('2027-03-14T01:59')).kind).toBe('once');
    expect(resolve(NEW_YORK, at('2027-03-14T02:00')).kind).toBe('skipped');
    expect(resolve(NEW_YORK, at('2027-03-14T03:00')).kind).toBe('once');
  });

  it('offers both readings of a repeated time', () => {
    const local = '2027-11-07T01:30';
    const result = resolve(NEW_YORK, at(local));
    expect(result.kind).toBe('twice');
    if (result.kind !== 'twice') return;
    expect([result.earlier.state.name, result.later.state.name]).toEqual(['EDT', 'EST']);
    expect(convert(NEW_YORK, local, KARACHI, 'earlier')).toContain('T10:30');
    expect(convert(NEW_YORK, local, KARACHI, 'later')).toContain('T11:30');
  });

  it('treats the edges of the repeated hour as normal times', () => {
    expect(resolve(NEW_YORK, at('2027-11-07T00:59')).kind).toBe('once');
    expect(resolve(NEW_YORK, at('2027-11-07T01:00')).kind).toBe('twice');
    expect(resolve(NEW_YORK, at('2027-11-07T02:00')).kind).toBe('once');
  });

  it('handles a half-hour change', () => {
    const result = resolve('Australia/Lord_Howe', at('2027-10-03T02:15'));
    expect(result.kind).toBe('skipped');
    expect(result.moment.local.toString()).toBe('2027-10-03T02:45:00');
  });

  it('handles the day Samoa skipped', () => {
    const result = resolve('Pacific/Apia', at('2011-12-30T12:00'));
    expect(result.kind).toBe('skipped');
    expect(result.moment.local.toString()).toBe('2011-12-31T12:00:00');
  });

  it('can change which day the destination is on', () => {
    // 4:30 AM in London: 11:30 PM in New York in winter, 12:30 AM while the US is ahead on DST.
    expect(convert('Europe/London', '2027-03-10T04:30', NEW_YORK)).toContain('day-1');
    expect(convert('Europe/London', '2027-03-20T04:30', NEW_YORK)).toContain('day+0');
  });
});

describe('countries with several zones', () => {
  it.each([
    ['America/New_York', '2027-07-01T00:00 Thu day+0'],
    ['America/Chicago', '2027-06-30T23:00 Wed day-1'],
    ['America/Denver', '2027-06-30T22:00 Wed day-1'],
    ['America/Phoenix', '2027-06-30T21:00 Wed day-1'],
    ['America/Anchorage', '2027-06-30T20:00 Wed day-1'],
    ['Pacific/Honolulu', '2027-06-30T18:00 Wed day-1'],
  ])('USA: %s', (zone, expected) => {
    expect(convert(KARACHI, '2027-07-01T09:00', zone)).toBe(expected);
  });

  it.each([
    ['America/St_Johns', 'T07:30'],
    ['America/Toronto', 'T06:00'],
    ['America/Vancouver', 'T04:00'],
    ['Australia/Perth', 'T19:00'],
    ['Australia/Adelaide', 'T21:30'],
    ['Australia/Brisbane', 'T21:00'],
    ['Australia/Sydney', 'T22:00'],
  ])('Canada and Australia: %s', (zone, expected) => {
    expect(convert(KARACHI, '2027-01-18T16:00', zone)).toContain(expected);
  });
});

describe('past and future', () => {
  it.each([
    ['Pakistan had summer time in 2008', KARACHI, '2008-07-01T12:00', 'Europe/London', '2008-07-01T07:00 Tue day+0'],
    ['and does not now', KARACHI, '2027-07-01T12:00', 'Europe/London', '2027-07-01T08:00 Thu day+0'],
    ['Britain at UTC+1 all winter in 1970', 'Europe/London', '1970-01-01T12:00', 'Etc/UTC', '1970-01-01T11:00 Thu day+0'],
    ['Samoa east of the date line', 'Pacific/Apia', '2010-06-15T12:00', 'Pacific/Auckland', '2010-06-16T11:00 Wed day+1'],
    ['Samoa west of it', 'Pacific/Apia', '2020-06-15T12:00', 'Pacific/Auckland', '2020-06-15T11:00 Mon day+0'],
    ['1900, before standard time in Karachi', KARACHI, '1900-01-01T12:00', 'Europe/London', '1900-01-01T07:31 Mon day+0'],
    ['2060', 'Europe/London', '2060-07-01T12:00', NEW_YORK, '2060-07-01T07:00 Thu day+0'],
    ['the last day in range', NEW_YORK, '2100-12-31T23:59', 'Asia/Tokyo', '2101-01-01T13:59 Sat day+1'],
  ])('%s', (_name, from, local, to, expected) => {
    expect(convert(from, local, to)).toBe(expected);
  });
});

describe('every time has a reading', () => {
  it('reads back what it was given, or reports a skip', () => {
    for (const zone of [NEW_YORK, 'Australia/Lord_Howe', 'Africa/Casablanca', 'Asia/Tehran', 'America/Havana']) {
      for (let local = at('2020-01-01T00:15'); local.year < 2023; local = local.add({ hours: 1 })) {
        const result = resolve(zone, local);
        if (result.kind !== 'skipped') expect(result.moment.local.equals(local)).toBe(true);
        else expect(Temporal.PlainDateTime.compare(result.moment.local, local)).toBe(1);
      }
    }
  });
});

describe('the time difference', () => {
  const january = resolve(KARACHI, at('2027-01-18T16:00')).moment;

  it('is signed from the source', () => {
    expect(compare(january, momentAt(NEW_YORK, january.epochSeconds)).ahead).toBe(-10 * 3600);
    expect(compare(january, momentAt('Asia/Kathmandu', january.epochSeconds)).ahead).toBe(45 * 60);
  });

  it('knows when it next changes', () => {
    const change = nextDifferenceChange(january, momentAt(NEW_YORK, january.epochSeconds));
    expect(change?.ahead).toBe(-9 * 3600);
    expect(change?.at.local.toString()).toBe('2027-03-14T12:00:00');
  });

  it('is fixed between places that never change', () => {
    expect(nextDifferenceChange(january, momentAt('Asia/Tokyo', january.epochSeconds))).toBeNull();
  });

  it('ignores changes both places make together', () => {
    const berlin = resolve('Europe/Berlin', at('2027-01-18T16:00')).moment;
    expect(nextDifferenceChange(berlin, momentAt('Europe/Paris', berlin.epochSeconds))).toBeNull();
  });
});

describe('a day on the timeline', () => {
  const hours = (zone: string, local: string) => {
    const { start, end } = dayBounds(resolve(zone, at(local)).moment);
    return (end - start) / 3600;
  };

  it('is 23 or 25 hours long when the clocks change', () => {
    expect(hours(NEW_YORK, '2027-01-18T16:00')).toBe(24);
    expect(hours(NEW_YORK, '2027-03-14T16:00')).toBe(23);
    expect(hours(NEW_YORK, '2027-11-07T16:00')).toBe(25);
  });

  it('splits where the other place passes midnight', () => {
    const { start, end } = dayBounds(resolve(KARACHI, at('2027-01-18T16:00')).moment);
    const spans = daySpans(NEW_YORK, start, end);
    expect(spans.map((s) => s.local.toPlainDate().toString())).toEqual(['2027-01-17', '2027-01-18']);
    expect(momentAt(KARACHI, spans[1]?.start ?? 0).local.toString()).toBe('2027-01-18T10:00:00');
  });

  it('steps over the day Samoa skipped', () => {
    const { start, end } = dayBounds(resolve('Europe/London', at('2011-12-30T12:00')).moment);
    const days = daySpans('Pacific/Apia', start, end).map((s) => s.local.toPlainDate().toString());
    expect(days).toEqual(['2011-12-29', '2011-12-31']);
  });
});

it('gets back to either reading of a repeated time', () => {
  for (const pick of ['earlier', 'later'] as const) {
    const { moment } = resolve(NEW_YORK, at('2027-11-07T01:30'), pick);
    expect(typedFor(moment).pick).toBe(pick);
  }
});
