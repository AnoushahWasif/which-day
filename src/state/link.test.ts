import { fromHash, MAX_PLACES, parseLocal, toHash } from './link';

const good = '#t=2027-01-18T16:00&from=faisalabad-pk&to=new-york-us,tokyo-jp';

it('round-trips a conversion', () => {
  const parsed = fromHash(good);
  expect(parsed.kind).toBe('ok');
  if (parsed.kind === 'ok') expect(toHash(parsed.conversion)).toBe(good);
});

it('keeps the second reading of a repeated time', () => {
  const hash = '#t=2027-11-07T01:30&from=new-york-us&to=london-gb&second=1';
  const parsed = fromHash(hash);
  expect(parsed.kind === 'ok' && parsed.conversion.pick).toBe('later');
  if (parsed.kind === 'ok') expect(toHash(parsed.conversion)).toBe(hash);
});

it('survives a chat app encoding the link', () => {
  expect(fromHash('#t=2027-01-18T16%3A00&from=faisalabad-pk&to=new-york-us%2Ctokyo-jp').kind).toBe('ok');
});

it('drops places it does not know and counts them', () => {
  const parsed = fromHash('#t=2027-01-18T16:00&from=faisalabad-pk&to=new-york-us,atlantis-xx');
  expect(parsed.kind === 'ok' && [parsed.conversion.to.length, parsed.missing]).toEqual([1, 1]);
});

it('ignores repeats and limits how many places a link can add', () => {
  const many = Array.from({ length: 50 }, (_, i) => `x${String(i)}`).join(',');
  const parsed = fromHash(`#t=2027-01-18T16:00&from=faisalabad-pk&to=new-york-us,new-york-us,${many}`);
  expect(parsed.kind === 'ok' && parsed.conversion.to.length + parsed.missing).toBe(MAX_PLACES);
});

it.each([
  '#t=2027-02-30T16:00&from=faisalabad-pk&to=new-york-us',
  '#t=2027-01-18T25:00&from=faisalabad-pk&to=new-york-us',
  '#t=1750-01-18T16:00&from=faisalabad-pk&to=new-york-us',
  '#t=2027-01-18T16:00&from=nowhere&to=new-york-us',
  '#t=2027-01-18T16:00&from=__proto__&to=constructor',
  '#t=2027-01-18T16:00&from=faisalabad-pk',
  '#<img src=x onerror=alert(1)>',
  '#%E0%A4%A',
])('calls %s broken', (hash) => {
  expect(fromHash(hash)).toEqual({ kind: 'broken' });
});

it('treats no hash as no link', () => {
  expect(fromHash('')).toEqual({ kind: 'none' });
});

it.each([
  ['2028-02-29T00:00', true],
  ['2027-02-29T00:00', false],
  ['2100-02-29T00:00', false],
  ['2100-12-31T23:59', true],
  ['2101-01-01T00:00', false],
  ['1900-01-01T00:00', true],
  ['1899-12-31T23:59', false],
  ['2027-1-8T4:00', false],
  ['', false],
])('accepts %s: %s', (text, valid) => {
  expect(parseLocal(text) !== null).toBe(valid);
});
