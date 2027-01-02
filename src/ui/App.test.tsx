import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

const EXAMPLE = '#t=2027-01-18T16:00&from=faisalabad-pk&to=new-york-us,tokyo-jp';

function open(hash = EXAMPLE) {
  window.history.replaceState(null, '', `/${hash}`);
  render(<App />);
  return userEvent.setup();
}
const answer = () => screen.getByRole('region', { name: 'Result' });
const day = (name: RegExp) => screen.getByRole('region', { name });
const yourTime = () => screen.queryByRole('region', { name: /^Your time/ });
function deviceIn(timeZone: string) {
  const options = new Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...options, timeZone });
}
const saved = () => JSON.parse(localStorage.getItem('which-day') ?? '{}') as { from: string; to: string[]; favourites: string[] };

beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

it('answers the example from the brief', () => {
  open();
  expect(answer()).toHaveTextContent('Monday, 18 January 2027');
  expect(answer()).toHaveTextContent('6:00 AM');
  expect(answer()).toHaveTextContent('Same day as Faisalabad');
  expect(answer()).toHaveTextContent('10 hours behind Faisalabad (EST, UTC−5)');
  expect(answer()).toHaveTextContent('From 14 March 2027: 9 hours behind');
});

it('updates as the time is typed, and moves to the previous day', async () => {
  const user = open();
  await user.click(screen.getByRole('button', { name: 'AM' }));
  await user.clear(screen.getByLabelText('Hour'));
  await user.type(screen.getByLabelText('Hour'), '9');
  expect(answer()).toHaveTextContent('Sunday, 17 January 2027');
  expect(answer()).toHaveTextContent('11:00 PM');
  expect(answer()).toHaveTextContent('Previous day compared with Faisalabad');
  expect(within(day(/Previous day/)).getByText('New York')).toBeInTheDocument();
  expect(within(day(/Same day/)).getByText('Tokyo')).toBeInTheDocument();
});

it('updates as the date changes', () => {
  open('#t=2027-03-01T08:00&from=faisalabad-pk&to=new-york-us');
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2028-03-01' } });
  expect(answer()).toHaveTextContent('Tuesday, 29 February 2028');
  expect(answer()).toHaveTextContent('still February');
});

it.each([['13', 'switch to the 24-hour clock'], ['0', 'must be 1 to 12'], ['99', 'must be 1 to 12']])(
  'hides the old result when the hour is %s', async (hour, message) => {
    const user = open();
    await user.clear(screen.getByLabelText('Hour'));
    await user.type(screen.getByLabelText('Hour'), hour);
    expect(screen.getByText(new RegExp(message))).toBeInTheDocument();
    expect(answer()).toHaveTextContent('Fix the date or time');
    expect(answer()).not.toHaveTextContent('January');
  },
);

it('rejects a missing or out-of-range date once the field is left', () => {
  open();
  const date = screen.getByLabelText('Date');
  for (const value of ['', '1750-01-01']) {
    fireEvent.change(date, { target: { value } });
    fireEvent.blur(date);
    expect(answer()).toHaveTextContent('Fix the date or time');
  }
  fireEvent.change(date, { target: { value: '2027-01-19' } });
  expect(answer()).toHaveTextContent('Tuesday, 19 January 2027');
});

it('switches between 12 and 24 hours everywhere', async () => {
  const user = open('#t=2027-01-18T09:00&from=faisalabad-pk&to=new-york-us');
  await user.click(screen.getByRole('button', { name: '24-hour' }));
  expect(answer()).toHaveTextContent('23:00');
  expect(screen.queryByRole('button', { name: 'PM' })).not.toBeInTheDocument();
  await user.clear(screen.getByLabelText('Hour'));
  await user.type(screen.getByLabelText('Hour'), '16');
  expect(answer()).toHaveTextContent('06:00');
});

it('swaps the places and keeps the moment', async () => {
  const user = open('#t=2027-01-18T09:00&from=faisalabad-pk&to=new-york-us');
  await user.click(screen.getByRole('button', { name: /Swap/ }));
  expect(screen.getByRole('combobox', { name: 'From' })).toHaveValue('New York');
  expect(screen.getByLabelText('Hour')).toHaveValue('11');
  expect(answer()).toHaveTextContent('Monday, 18 January 2027');
  expect(answer()).toHaveTextContent('Next day compared with New York');
});

it('explains a skipped time', () => {
  open('#t=2027-03-14T02:30&from=new-york-us&to=faisalabad-pk');
  expect(screen.getByText(/didn’t happen in New York/)).toBeInTheDocument();
  expect(answer()).toHaveTextContent('12:30 PM');
});

it('lets you choose which repeated time you meant', async () => {
  const user = open('#t=2027-11-07T01:30&from=new-york-us&to=faisalabad-pk');
  expect(answer()).toHaveTextContent('10:30 AM');
  await user.click(screen.getByRole('button', { name: /^Second/ }));
  expect(answer()).toHaveTextContent('11:30 AM');
});

it('finds, adds, stars and removes places by keyboard and mouse', async () => {
  const user = open();
  await user.type(screen.getByRole('combobox', { name: 'Add a place' }), 'kirit{Enter}');
  expect(within(day(/Next day/)).getByText('Kiritimati')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Favourite Kiritimati' }));
  expect(saved().favourites).toEqual(['kiritimati-ki']);
  await user.click(screen.getByRole('button', { name: 'Remove Kiritimati' }));
  expect(screen.queryByRole('button', { name: 'Remove Kiritimati' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('combobox', { name: 'To' }));
  expect(screen.getByRole('option', { name: /Kiritimati.*favourite/ })).toBeInTheDocument();
});

it('asks for a city when a country has several zones', async () => {
  const user = open();
  await user.type(screen.getByRole('combobox', { name: 'To' }), 'australia');
  expect(screen.getByText(/more than one time zone/)).toBeInTheDocument();
  await user.click(screen.getByRole('option', { name: /Perth/ }));
  expect(answer()).toHaveTextContent('7:00 PM');
});

it('says so when no city matches, and keeps the old one', async () => {
  const user = open();
  await user.type(screen.getByRole('combobox', { name: 'To' }), 'zzzz{Enter}');
  expect(screen.getByText(/No city found/)).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.getByRole('combobox', { name: 'To' })).toHaveValue('New York');
});

it('does not replace saved places when someone else’s link is opened', async () => {
  localStorage.setItem('which-day', JSON.stringify({ from: 'karachi-pk', to: ['dubai-ae'], hour12: true, favourites: [], uses: {} }));
  const user = open();
  await user.click(screen.getByRole('button', { name: '24-hour' }));
  expect(saved()).toMatchObject({ from: 'karachi-pk', to: ['dubai-ae'], hour12: false });
});

it('opens with the current time and says why when a link is damaged', () => {
  open('#t=2027-02-30T16:00&from=faisalabad-pk&to=new-york-us');
  expect(screen.getByRole('alert')).toHaveTextContent('damaged');
  expect(screen.getByRole('button', { name: 'Showing the time now' })).toHaveAttribute('aria-pressed', 'true');
});

it('follows the clock across midnight until something is edited', () => {
  vi.useFakeTimers({ now: new Date('2027-01-18T04:59:30Z') });
  localStorage.setItem('which-day', JSON.stringify({ from: 'faisalabad-pk', to: ['new-york-us'] }));
  open('');
  expect(answer()).toHaveTextContent('Sunday, 17 January 2027');
  act(() => { vi.advanceTimersByTime(31_000); });
  expect(answer()).toHaveTextContent('Monday, 18 January 2027');
  expect(answer()).toHaveTextContent('12:00 AM');
  fireEvent.click(screen.getByRole('button', { name: 'PM' }));
  act(() => { vi.advanceTimersByTime(600_000); });
  expect(screen.getByLabelText('Minute')).toHaveValue('00');
});

it('copies a link and readable text', async () => {
  const user = open('#t=2027-01-18T09:00&from=faisalabad-pk&to=new-york-us');
  await user.click(screen.getByRole('button', { name: 'Copy link' }));
  expect(await navigator.clipboard.readText()).toContain('#t=2027-01-18T09:00&from=faisalabad-pk&to=new-york-us');
  await user.click(screen.getByRole('button', { name: 'Copy as text' }));
  expect(await navigator.clipboard.readText()).toBe(
    'Monday, 18 January 2027, 9:00 AM in Faisalabad is:\nSunday, 17 January 2027, 11:00 PM in New York (previous day)',
  );
});

it('shows the text to copy by hand when the clipboard is blocked', async () => {
  const user = open();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('blocked'));
  await user.click(screen.getByRole('button', { name: 'Copy as text' }));
  expect((await screen.findByLabelText<HTMLTextAreaElement>('Text to copy')).value).toContain('New York');
});

it('moves everything with the slider', () => {
  open();
  const slider = screen.getByRole('slider');
  fireEvent.change(slider, { target: { value: String(Date.UTC(2027, 0, 18, 4) / 1000) } });
  expect(screen.getByLabelText('Hour')).toHaveValue('9');
  expect(answer()).toHaveTextContent('Sunday, 17 January 2027');

  fireEvent.change(slider, { target: { value: slider.getAttribute('max') } });
  expect(screen.getByLabelText('Hour')).toHaveValue('11');
  expect(screen.getByText('Monday, 18 January 2027', { selector: '.field-help' })).toBeInTheDocument();
});

it('warns when the clock rules have not been checked for months', () => {
  vi.stubEnv('VITE_ZONES_CHECKED', '2027-01-02');
  vi.useFakeTimers({ now: new Date('2027-06-01T00:00:00Z'), toFake: ['Date'] });
  open('#t=2027-06-10T09:00&from=faisalabad-pk&to=new-york-us');
  expect(answer()).toHaveTextContent('Clock rules last checked on 2 January 2027');
  expect(screen.getByRole('contentinfo')).toHaveTextContent('checked 2 January 2027');
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-06-10' } });
  expect(answer()).not.toHaveTextContent('last checked');
});

it('shows a shared link in the reader’s own time, and keeps it up to date', async () => {
  deviceIn('Asia/Calcutta');
  const user = open('#t=2027-01-31T20:00&from=new-york-us&to=london-gb');
  expect(yourTime()).toHaveAccessibleName('Your time (Kolkata)');
  expect(yourTime()).toHaveTextContent('Monday, 1 February 2027, 6:30 AM');
  expect(yourTime()).toHaveTextContent('Next day compared with New York, already February');
  await user.click(screen.getByRole('button', { name: 'AM' }));
  expect(yourTime()).toHaveTextContent('Sunday, 31 January 2027, 6:30 PM');
  await user.clear(screen.getByLabelText('Hour'));
  expect(yourTime()).not.toBeInTheDocument();
});

it.each([
  ['the first place', 'Asia/Karachi', EXAMPLE],
  ['a place with the same clocks as the result', 'America/Toronto', EXAMPLE],
  ['a zone we have no data for', 'Mars/Olympus', EXAMPLE],
  ['anywhere, without a link', 'Asia/Tokyo', ''],
  ['anywhere, with a damaged link', 'Europe/Paris', '#t=2027-02-30T16:00&from=faisalabad-pk&to=new-york-us'],
])('does not add the reader’s time for %s', (_, zone, hash) => {
  deviceIn(zone);
  open(hash);
  expect(yourTime()).not.toBeInTheDocument();
});

it('shows the reader’s time without a city when none is listed in the zone', () => {
  deviceIn('Antarctica/Troll');
  open();
  expect(yourTime()).toHaveAccessibleName('Your time');
  expect(yourTime()).toHaveTextContent('11:00 AM');
});

it('drops the reader’s time when they switch to the time now', async () => {
  deviceIn('Europe/Paris');
  const user = open();
  expect(yourTime()).toHaveTextContent('Monday, 18 January 2027, 12:00 PM');
  await user.click(screen.getByRole('button', { name: 'Use the time now' }));
  expect(yourTime()).not.toBeInTheDocument();
});
