import { defaults, loadSaved, parseSaved, save, suggestions } from './saved';

const fallback = defaults('Asia/Karachi');

it('starts from the device zone and leaves that city out of the destinations', () => {
  expect(defaults('Asia/Karachi').from).toBe('karachi-pk');
  expect(defaults('Asia/Tokyo').to).not.toContain('tokyo-jp');
  expect(defaults('Etc/Unknown').from).toBe('karachi-pk');
});

it.each([null, '', '{', 'null', '7', '[]', '"text"'])('falls back on %s', (text) => {
  expect(parseSaved(text, fallback)).toEqual(fallback);
});

it('keeps good fields when others are damaged', () => {
  const text = JSON.stringify({ from: 'atlantis-xx', to: ['tokyo-jp', 5, 'nope'], hour12: false, favourites: 'x', uses: { 'tokyo-jp': 3, 'seoul-kr': 'many' } });
  expect(parseSaved(text, fallback)).toEqual({ from: 'karachi-pk', to: ['tokyo-jp'], hour12: false, favourites: [], uses: { 'tokyo-jp': 3 } });
});

it('works when the browser blocks storage', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  expect(loadSaved().to.length).toBeGreaterThan(0);
  expect(() => { save(fallback); }).not.toThrow();
});

it('suggests favourites first, then the most used, without repeats', () => {
  const list = suggestions({ ...fallback, favourites: ['london-gb'], uses: { 'seoul-kr': 1, 'tokyo-jp': 4, 'london-gb': 9 } });
  expect(list.map((s) => `${s.place.id} ${s.reason}`)).toEqual(['london-gb Favourite', 'tokyo-jp Used often', 'seoul-kr Used often']);
});
