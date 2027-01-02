import data from '../data/cities.json';
import { sharedName, stateAt } from '../time/zoneTable';

export interface Place {
  /** Used in shared links, for example "faisalabad-pk". */
  id: string;
  name: string;
  /** State or province, where people normally say it or two cities share a name. */
  region: string;
  country: string;
  zone: string;
}

interface Entry extends Place {
  code: string;
  capital: boolean;
  rank: number;
  /** Lower case without accents. */
  nameKey: string;
  words: string[];
}

// Names and abbreviations people type that the city list doesn't have.
const ALSO_CALLED: Record<string, string[]> = {
  'new-york-us': ['nyc', 'new york city', 'est', 'edt', 'et', 'eastern time'],
  'los-angeles-us': ['la', 'pst', 'pdt', 'pt', 'pacific time', 'hollywood'],
  'chicago-us': ['cst', 'cdt', 'ct', 'central time'],
  'denver-us': ['mst', 'mdt', 'mt', 'mountain time'],
  'san-francisco-us': ['sf', 'silicon valley'],
  'washington-d-c-us': ['dc', 'washington dc'],
  'london-gb': ['gmt', 'bst', 'england'],
  'karachi-pk': ['pkt'],
  'faisalabad-pk': ['lyallpur'],
  'berlin-de': ['cet', 'cest'],
  'tokyo-jp': ['jst'],
  'seoul-kr': ['kst'],
  'sydney-au': ['aest', 'aedt'],
  'mumbai-in': ['bombay'],
  'kolkata-in': ['calcutta'],
  'chennai-in': ['madras'],
  'bengaluru-in': ['bangalore'],
  'delhi-in': ['ist'],
  'beijing-cn': ['peking'],
  'guangzhou-cn': ['canton'],
  'kyiv-ua': ['kiev'],
  'ho-chi-minh-city-vn': ['saigon', 'hcmc'],
  'yangon-mm': ['rangoon'],
  'istanbul-tr': ['constantinople'],
  'utc': ['z', 'zulu', 'coordinated universal time'],
};

const COUNTRY_ALSO_CALLED: Record<string, string[]> = {
  US: ['usa', 'america'],
  GB: ['uk', 'great britain', 'britain'],
  AE: ['uae', 'emirates'],
  KR: ['korea'],
  TR: ['turkiye'],
  CZ: ['czech republic'],
  NL: ['holland'],
  MM: ['burma'],
};

// Accents are dropped, and the few letters that don't decompose are spelled out.
export function searchKey(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/đ/g, 'd')
    .replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const countries = data.countries as Record<string, string>;
const countryKeys = new Map(
  Object.entries(countries).map(([code, name]) => [code, [searchKey(name), ...(COUNTRY_ALSO_CALLED[code] ?? [])]]),
);

function entry(id: string, name: string, region: string, code: string, zone: string, capital: boolean, rank: number): Entry {
  const nameKey = searchKey(name);
  return {
    id, name, region, code, zone, capital, rank, nameKey,
    country: countries[code] ?? '',
    words: [nameKey, ...(ALSO_CALLED[id] ?? [])],
  };
}

const entries: Entry[] = (data.cities as [string, string, string, string, number, number][]).map(
  ([id, name, region, code, zone, capital], rank) => entry(id, name, region, code, data.zones[zone] ?? '', capital === 1, rank),
);
entries.push(entry('utc', 'UTC', '', '', 'Etc/UTC', false, entries.length));

const byId = new Map(entries.map((e) => [e.id, e]));

export function findPlace(id: string): Place | undefined {
  return byId.get(id);
}

/** "New York, United States", or "Portland, Oregon, United States" */
export function placeContext(place: Place): string {
  return [place.region, place.country].filter(Boolean).join(', ');
}

/** Guesses where the visitor is: the city the zone is named after, or else its largest. */
export function placeForZone(zone: string): Place | undefined {
  const exact = entries.filter((e) => e.zone === zone);
  // Browsers still report some zones by their old names, such as Asia/Calcutta.
  const inZone = exact.length > 0 ? exact : entries.filter((e) => sharedName(e.zone) === sharedName(zone));
  const named = searchKey(zone.split('/').at(-1) ?? '');
  return inZone.find((e) => e.words.includes(named)) ?? inZone[0];
}

/** Lower is better. Null means no match. */
function score(e: Entry, query: string): number | null {
  if (e.words.includes(query)) return 0;
  if (e.words.some((word) => word.startsWith(query))) return 1;
  if (e.words.some((word) => word.includes(` ${query}`))) return 2;
  return null;
}

/** "portland oregon", "london canada": a name followed by the start of its region or country. */
function scoreWithContext(e: Entry, query: string): number | null {
  if (!query.startsWith(`${e.nameKey} `)) return null;
  const rest = query.slice(e.nameKey.length + 1);
  const context = [searchKey(e.region), ...(countryKeys.get(e.code) ?? []), e.code.toLowerCase()];
  return context.some((c) => c !== '' && c.startsWith(rest)) ? 0 : null;
}

export interface SearchResult {
  places: Place[];
  /** Set when a country with several zones was typed, because its name alone isn't a time. */
  note: string;
}

const LIMIT = 8;

function searchCountry(query: string): { code: string; exact: boolean } | null {
  if (query.length < 3 && query !== 'us' && query !== 'uk') return null;
  const exact = [...countryKeys].find(([code, keys]) => keys.includes(query) || (query === 'us' && code === 'US'));
  if (exact) return { code: exact[0], exact: true };
  const partial = [...countryKeys].filter(([, keys]) => keys.some((key) => key.startsWith(query)));
  return partial.length === 1 && partial[0] ? { code: partial[0][0], exact: false } : null;
}

/** Zones whose clocks agree in both halves of this year are one choice to a user. */
function clocksKey(zone: string): string {
  const year = new Date().getUTCFullYear();
  return [0, 6].map((month) => stateAt(zone, Date.UTC(year, month, 1) / 1000).offset).join();
}

/** One city for each different clock, largest first, then the remaining large cities. */
function countryPlaces(code: string): { places: Entry[]; clocks: number } {
  const inCountry = entries.filter((e) => e.code === code);
  const firsts = new Map<string, Entry>();
  for (const e of inCountry) {
    const key = clocksKey(e.zone);
    if (!firsts.has(key)) firsts.set(key, e);
  }
  const leading = firsts.size > 1 ? [...firsts.values()] : inCountry.filter((e) => e.capital);
  return { places: [...new Set([...leading, ...inCountry])], clocks: firsts.size };
}

export function searchPlaces(text: string): SearchResult {
  const query = searchKey(text);
  if (query === '') return { places: [], note: '' };

  const scored = entries
    .flatMap((e) => {
      const points = scoreWithContext(e, query) ?? score(e, query);
      return points === null ? [] : [{ e, points }];
    })
    .sort((a, b) => a.points - b.points || a.e.rank - b.e.rank)
    .map(({ e }) => e);

  const country = searchCountry(query);
  if (country) {
    const { places, clocks } = countryPlaces(country.code);
    // "par" is on its way to Paris more often than to Paraguay.
    const ordered = country.exact ? [...places.slice(0, LIMIT), ...scored] : [...scored, ...places];
    const note = clocks > 1 && (country.exact || scored.length === 0)
      ? `${countries[country.code] ?? ''} has more than one time zone. Pick a city.`
      : '';
    return { places: [...new Set(ordered)].slice(0, LIMIT), note };
  }
  if (scored.length > 0) return { places: scored.slice(0, LIMIT), note: '' };

  // Last resort: part of a zone name, such as "galapagos" or "america/nome".
  return { places: entries.filter((e) => searchKey(e.zone).includes(query)).slice(0, LIMIT), note: '' };
}
