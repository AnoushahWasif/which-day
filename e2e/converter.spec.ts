import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PLACES = 'new-york-us,los-angeles-us,london-gb,toronto-ca,seoul-kr,tokyo-jp,sydney-au,dubai-ae';
const states = {
  'same day': `#t=2027-01-18T16:00&from=faisalabad-pk&to=${PLACES}`,
  'previous day': `#t=2027-01-18T09:00&from=faisalabad-pk&to=${PLACES}`,
  'next day': '#t=2027-12-31T21:30&from=faisalabad-pk&to=sydney-au,new-york-us',
  'repeated hour': '#t=2027-11-07T01:30&from=new-york-us&to=faisalabad-pk',
  'reader elsewhere': '#t=2027-01-17T20:00&from=new-york-us&to=london-gb',
  'two days apart': '#t=2027-01-20T00:30&from=kiritimati-ki&to=pago-pago-as,auckland-nz',
};

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
  page.on('console', (message) => { if (message.type() === 'error') throw new Error(message.text()); });
});

test('a first visit starts from the city of the device zone', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: 'From' })).toHaveValue('Karachi');
  await expect(page.getByRole('combobox', { name: 'To' })).toHaveValue('New York');
  await expect(page.getByRole('button', { name: 'Showing the time now' })).toBeVisible();
});

test('pick a country, a date and a time, then share the result', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'From' }).fill('faisal');
  await page.getByRole('option', { name: /Faisalabad/ }).click();
  await page.getByLabel('Date', { exact: true }).fill('2027-01-18');
  await page.getByLabel('Hour').fill('4');
  await page.getByLabel('Minute').fill('00');
  await page.getByRole('button', { name: 'PM', exact: true }).click();
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result).toContainText('Monday, 18 January 2027');
  await expect(result).toContainText('6:00 AM');
  await expect(result).toContainText('Same day as Faisalabad');

  await expect(page).toHaveURL(/#t=2027-01-18T16:00&from=faisalabad-pk&to=new-york-us/);
  await page.reload();
  await expect(result).toContainText('6:00 AM');
});

test('the answer does not depend on how old the browser data is', async ({ page }) => {
  // Cuba cancelled its November 2026 clock change days before it was due.
  await page.goto('/#t=2027-01-18T16:00&from=faisalabad-pk&to=havana-cu');
  await expect(page.getByRole('region', { name: 'Result' })).toContainText('7:00 AM');
});

test('two days apart gets its own wording', async ({ page }) => {
  await page.goto(`/${states['two days apart']}`);
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result).toContainText('Monday, 18 January 2027');
  await expect(result).toContainText('2 days earlier than Kiritimati');
});

test('a shared link also shows the reader’s own day', async ({ page }) => {
  await page.goto('/#t=2027-01-17T20:00&from=new-york-us&to=london-gb');
  const reader = page.getByRole('region', { name: 'Your time (Karachi)' });
  await expect(reader).toContainText('Monday, 18 January 2027, 6:00 AM');
  await expect(reader).toContainText('Next day compared with New York');
});

for (const [name, hash] of Object.entries(states)) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${name}, ${colorScheme}: accessible and fits the screen`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto(`/${hash}`);
      await expect(page.getByRole('region', { name: 'Result' })).toContainText('20');
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      for (const width of [320, 768]) {
        await page.setViewportSize({ width, height: 800 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      }
    });
  }
}

test('the open city list is accessible', async ({ page }) => {
  await page.goto(`/${states['previous day']}`);
  await page.getByRole('combobox', { name: 'To' }).fill('united states');
  await expect(page.getByText(/more than one time zone/)).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
