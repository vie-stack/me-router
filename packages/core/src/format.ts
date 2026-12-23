// Distances and times as the wrist shows them: short, rounded to what can be told apart at a glance.

/** A distance as a number and its unit key (`units.m`, `units.km`): 40 m, 350 m, 1.2 km, 12 km. */
export function formatDistance(metres: number): { value: string; unit: 'm' | 'km' } {
  const m = Math.max(0, metres);
  if (m < 100) return { value: String(Math.round(m / 5) * 5), unit: 'm' };
  if (m < 995) return { value: String(Math.round(m / 10) * 10), unit: 'm' };
  if (m < 9950) return { value: (Math.round(m / 100) / 10).toFixed(1), unit: 'km' };
  return { value: String(Math.round(m / 1000)), unit: 'km' };
}

/** A time left in whole minutes, at least 1 while there is any; hours and minutes from 60. */
export function formatDuration(seconds: number): { hours: number; minutes: number } {
  const total = seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0;
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** The clock time of arrival, `HH:MM`, from now and the seconds left. */
export function arrivalClock(now: Date, seconds: number): string {
  const at = new Date(now.getTime() + Math.max(0, seconds) * 1000);
  const pad = (n: number) => (n < 10 ? '0' : '') + n;
  return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
}
