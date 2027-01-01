import { dayShiftLabel } from '../time/format';

export type Shift = 'before' | 'same' | 'after';

export const shiftOf = (dayShift: number): Shift => (dayShift < 0 ? 'before' : dayShift > 0 ? 'after' : 'same');

const ARROWS: Record<Shift, string> = { before: '←', same: '=', after: '→' };

export const shiftArrow = (dayShift: number) => ARROWS[shiftOf(dayShift)];

export function shiftSentence(dayShift: number, from: string): string {
  const label = dayShiftLabel(dayShift);
  if (Math.abs(dayShift) > 1) return `${label} than ${from}`;
  return dayShift === 0 ? `${label} as ${from}` : `${label} compared with ${from}`;
}
