import { Temporal } from 'temporal-polyfill';
import { calendarNote, clock, dayShiftLabel, difference, fullDate, utcOffset, zoneLabel } from './format';

const at = (text: string) => Temporal.PlainDateTime.from(text);

it('writes the date in full', () => {
  expect(fullDate(at('2027-01-17T23:00'))).toBe('Sunday, 17 January 2027');
});

it.each([
  ['00:00', '12:00 AM', '00:00'],
  ['00:05', '12:05 AM', '00:05'],
  ['11:59', '11:59 AM', '11:59'],
  ['12:00', '12:00 PM', '12:00'],
  ['23:09', '11:09 PM', '23:09'],
])('shows %s as %s and %s', (time, twelve, twentyFour) => {
  expect(clock(at(`2027-01-18T${time}`), true)).toBe(twelve);
  expect(clock(at(`2027-01-18T${time}`), false)).toBe(twentyFour);
});

it('describes the difference in words', () => {
  expect(difference(-36_000, 'Faisalabad')).toBe('10 hours behind Faisalabad');
  expect(difference(3600, 'Faisalabad')).toBe('1 hour ahead of Faisalabad');
  expect(difference(2700, 'Faisalabad')).toBe('45 minutes ahead of Faisalabad');
  expect(difference(0, 'Karachi')).toBe('Same time as Karachi');
});

it('writes offsets, including the odd ones', () => {
  expect(utcOffset(0)).toBe('UTC');
  expect(utcOffset(-18_000)).toBe('UTC−5');
  expect(utcOffset(20_700)).toBe('UTC+5:45');
  expect(utcOffset(16_092)).toBe('UTC+4:28:12');
});

it('leaves out abbreviations that are only numbers', () => {
  expect(zoneLabel({ offset: -18_000, name: 'EST' })).toBe('EST, UTC−5');
  expect(zoneLabel({ offset: 14_400, name: '+04' })).toBe('UTC+4');
  expect(zoneLabel({ offset: 0, name: 'UTC' })).toBe('UTC');
});

it('names the day, including two days apart', () => {
  expect([-2, -1, 0, 1, 2].map(dayShiftLabel)).toEqual(['2 days earlier', 'Previous day', 'Same day', 'Next day', '2 days later']);
});

it('mentions a different month or year', () => {
  expect(calendarNote(at('2027-01-01T05:00'), at('2026-12-31T19:00'))).toBe('still 2026');
  expect(calendarNote(at('2027-12-31T18:00'), at('2028-01-01T13:00'))).toBe('already 2028');
  expect(calendarNote(at('2028-03-01T06:00'), at('2028-02-29T20:00'))).toBe('still February');
  expect(calendarNote(at('2027-01-18T16:00'), at('2027-01-18T06:00'))).toBe('');
});
