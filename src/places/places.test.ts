import { findPlace, placeContext, placeForZone, searchPlaces } from './places';

const ids = (query: string) => searchPlaces(query).places.map((p) => p.id);

it('has every city named in the brief', () => {
  for (const id of ['faisalabad-pk', 'new-york-us', 'los-angeles-us', 'london-gb', 'toronto-ca', 'seoul-kr', 'tokyo-jp', 'sydney-au', 'dubai-ae']) {
    expect(findPlace(id)?.zone).toBeTruthy();
  }
});

it.each([
  ['faisal', 'faisalabad-pk'],
  ['NEW YORK', 'new-york-us'],
  ['  new   york ', 'new-york-us'],
  ['nyc', 'new-york-us'],
  ['sao paulo', 'sao-paulo-br'],
  ['bombay', 'mumbai-in'],
  ['saigon', 'ho-chi-minh-city-vn'],
  ['par', 'paris-fr'],
  ['london', 'london-gb'],
  ['london canada', 'london-ca'],
  ['portland maine', 'portland-maine-us'],
  ['galapagos', 'puerto-ayora-ec'],
  ['utc', 'utc'],
])('finds %s', (query, id) => {
  expect(ids(query)[0]).toBe(id);
});

it('offers the capital first for a country with one zone', () => {
  const result = searchPlaces('Pakistan');
  expect(result.places[0]?.id).toBe('islamabad-pk');
  expect(result.note).toBe('');
});

it.each(['usa', 'us', 'united states', 'canada', 'australia', 'brazil'])('asks for a city in %s', (query) => {
  const result = searchPlaces(query);
  expect(result.note).toContain('more than one time zone');
  expect(new Set(result.places.map((p) => p.zone)).size).toBeGreaterThan(2);
});

it('covers the different US clocks in the first results', () => {
  const zones = searchPlaces('usa').places.map((p) => p.zone);
  for (const zone of ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu']) {
    expect(zones).toContain(zone);
  }
});

it('returns nothing for blank or unknown text', () => {
  expect(ids('')).toEqual([]);
  expect(ids('   ')).toEqual([]);
  expect(ids('zzzzqq')).toEqual([]);
  expect(ids('.*(')).toEqual([]);
});

it('tells cities with the same name apart', () => {
  const portlands = searchPlaces('portland').places.map(placeContext);
  expect(new Set(portlands).size).toBe(portlands.length);
  expect(portlands).toContain('Oregon, United States');
});

it('guesses a place from the device zone', () => {
  expect(placeForZone('Asia/Karachi')?.id).toBe('karachi-pk');
  expect(placeForZone('Nowhere/Here')).toBeUndefined();
});

it.each([
  ['Asia/Calcutta', 'kolkata-in'],
  ['Asia/Saigon', 'ho-chi-minh-city-vn'],
  ['Asia/Katmandu', 'kathmandu-np'],
  ['Asia/Rangoon', 'yangon-mm'],
  ['Europe/Kiev', 'kyiv-ua'],
  ['America/Buenos_Aires', 'buenos-aires-ar'],
  ['US/Eastern', 'new-york-us'],
  ['UTC', 'utc'],
])('finds a city for the old zone name %s', (zone, id) => {
  expect(placeForZone(zone)?.id).toBe(id);
});
