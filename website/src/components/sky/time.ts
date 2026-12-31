/**
 * Civil-day boundaries in an arbitrary IANA zone.
 *
 * The page always renders times local to the *place* being shown, not to the
 * browser — a sunrise labelled 05:42 has to mean dawn there. That means the
 * scrubber's "day" is a day in `place.tz`, which the Date API cannot express
 * directly.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

function dayFormatter(timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function calendarDay(format: Intl.DateTimeFormat, at: number) {
  const fields: Record<string, number> = {};
  for (const { type, value } of format.formatToParts(at)) {
    if (type !== "literal") fields[type] = Number(value);
  }
  return Date.UTC(fields.year!, fields.month! - 1, fields.day!);
}

// The UTC timestamp encodes just the selected year, month and day. Find the
// first instant of that local date, even when the clocks skip midnight.
export function startOfCivilDate(tz: string, midnightAsUtc: number): Date {
  const format = dayFormatter(tz);
  let lo = midnightAsUtc - DAY_MS,
    hi = midnightAsUtc + DAY_MS;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (calendarDay(format, mid) < midnightAsUtc) lo = mid;
    else hi = mid;
  }
  return new Date(hi);
}

export function startOfZonedDay(tz: string, at: Date): Date {
  return startOfCivilDate(tz, calendarDay(dayFormatter(tz), at.getTime()));
}

export function zonedDayKey(tz: string, at: Date): string {
  return new Date(calendarDay(dayFormatter(tz), at.getTime()))
    .toISOString()
    .slice(0, 10);
}
