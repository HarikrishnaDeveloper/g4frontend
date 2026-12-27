// Days are "2026-12-27" in the phone's own time zone, so a day ends at the student's midnight.

export type DayLog = { /** Time spent in stages and tests. */ seconds: number; /** A stage or test was finished, which is what keeps a streak. */ done: boolean };
export type Days = Record<string, DayLog>;

export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function addDays(day: string, count: number) {
  const [year, month, date] = day.split('-').map(Number);
  return dayKey(new Date(year, month - 1, date + count));
}

/** Days in a row up to today. Until today is over, yesterday's streak still stands. */
export function currentStreak(days: Days, today: string) {
  let day = days[today]?.done ? today : addDays(today, -1);
  let count = 0;
  while (days[day]?.done) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

export function bestStreak(days: Days) {
  let best = 0;
  let run = 0;
  let previous = '';
  for (const day of Object.keys(days).filter((d) => days[d].done).sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

export type WeekDay = { day: string; status: 'done' | 'today' | 'missed' | 'ahead' };

/** The current week, Monday to Sunday. */
export function thisWeek(days: Days, today: string): WeekDay[] {
  const [year, month, date] = today.split('-').map(Number);
  const sinceMonday = (new Date(year, month - 1, date).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - sinceMonday);
    const status = days[day]?.done ? 'done' : day === today ? 'today' : day < today ? 'missed' : 'ahead';
    return { day, status };
  });
}
