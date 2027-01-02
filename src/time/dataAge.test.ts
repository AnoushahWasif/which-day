import { Temporal } from 'temporal-polyfill';
import { lastChecked, mayBeOutdated } from './dataAge';

const checked = Temporal.PlainDate.from('2027-01-02');
const local = (text: string) => Temporal.PlainDateTime.from(text);

it.each([
  ['90 days after the check', '2027-04-02T12:00:00Z', '2027-04-02T09:00', false],
  ['91 days after the check', '2027-04-03T12:00:00Z', '2027-04-03T09:00', true],
  ['a date before the check', '2028-01-01T00:00:00Z', '2026-12-31T09:00', false],
  ['a device clock set in the past', '2020-01-01T00:00:00Z', '2027-06-01T09:00', false],
])('%s', (_, now, shown, expected) => {
  expect(mayBeOutdated(local(shown), checked, Date.parse(now))).toBe(expected);
});

it('says nothing when the date of the check is missing or damaged', () => {
  expect(lastChecked('2027-01-02')?.equals(checked)).toBe(true);
  for (const text of ['', 'soon', '2027-02-30x']) expect(lastChecked(text)).toBeNull();
  expect(mayBeOutdated(local('2030-01-01T00:00'), null, Date.parse('2030-01-01T00:00:00Z'))).toBe(false);
});
