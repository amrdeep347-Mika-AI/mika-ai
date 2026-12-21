/**
 * Timezone-aware student calendar utilities.
 * Defaults to Asia/Kolkata (IST) for Indian CBSE learners while allowing
 * explicit UTC or student-selected IANA timezones.
 */

export const DEFAULT_STUDENT_TIMEZONE = "Asia/Kolkata";

export const SUPPORTED_STUDENT_TIMEZONES = [
  { value: "Asia/Kolkata", label: "India Standard Time (IST, UTC+5:30)" },
  { value: "Asia/Dubai", label: "Gulf Standard Time (GST, UTC+4:00)" },
  { value: "Asia/Singapore", label: "Singapore Time (SGT, UTC+8:00)" },
  { value: "Europe/London", label: "UK Time (GMT/BST)" },
  { value: "America/New_York", label: "US Eastern Time (ET)" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)" },
] as const;

const dateKeyFormatters = new Map<string, Intl.DateTimeFormat>();
const weekdayFormatters = new Map<string, Intl.DateTimeFormat>();
const monthDayFormatters = new Map<string, Intl.DateTimeFormat>();

export function normalizeStudentTimeZone(
  timeZone?: string | null,
  fallback: string = DEFAULT_STUDENT_TIMEZONE
): string {
  const candidate = (timeZone ?? "").trim();
  if (!candidate) return fallback;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date(0));
    return candidate;
  } catch {
    return fallback;
  }
}

function getDateKeyFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = dateKeyFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dateKeyFormatters.set(timeZone, fmt);
  }
  return fmt;
}

/**
 * Converts an ISO timestamp or Date into a YYYY-MM-DD calendar date key in the
 * specified IANA timezone.
 */
export function toStudentDateKey(
  input: Date | string | null | undefined,
  timeZone: string = DEFAULT_STUDENT_TIMEZONE
): string | null {
  if (!input) return null;
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;

  const tz = normalizeStudentTimeZone(timeZone, "UTC");
  if (tz === "UTC") {
    return date.toISOString().slice(0, 10);
  }

  const parts = getDateKeyFormatter(tz).formatToParts(date);
  let y = "";
  let m = "";
  let d = "";
  for (const part of parts) {
    if (part.type === "year") y = part.value;
    else if (part.type === "month") m = part.value;
    else if (part.type === "day") d = part.value;
  }
  if (!y || !m || !d) return date.toISOString().slice(0, 10);
  return `${y}-${m}-${d}`;
}

export function getStudentTodayKey(
  referenceDate: Date = new Date(),
  timeZone: string = DEFAULT_STUDENT_TIMEZONE
): string {
  return (
    toStudentDateKey(referenceDate, timeZone) ??
    referenceDate.toISOString().slice(0, 10)
  );
}

/**
 * Shifts a YYYY-MM-DD calendar date key by `deltaDays` without DST drift.
 */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return utc.toISOString().slice(0, 10);
}

/**
 * Computes exact whole calendar days between two YYYY-MM-DD keys (endKey - startKey).
 */
export function diffDateKeys(startKey: string, endKey: string): number {
  const startMs = Date.parse(`${startKey}T00:00:00Z`);
  const endMs = Date.parse(`${endKey}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0;
  return Math.round((endMs - startMs) / 86_400_000);
}

export function getRecentDateKeys(
  days: number,
  referenceDate: Date = new Date(),
  timeZone: string = DEFAULT_STUDENT_TIMEZONE
): string[] {
  const safeDays = Math.max(1, Math.min(365, Math.round(days)));
  const todayKey = getStudentTodayKey(referenceDate, timeZone);
  const out: string[] = [];
  for (let offset = safeDays - 1; offset >= 0; offset--) {
    out.push(addDaysToDateKey(todayKey, -offset));
  }
  return out;
}

export function formatDateKeyWeekday(dateKey: string): string {
  const ts = Date.parse(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(ts)) return dateKey;
  let fmt = weekdayFormatters.get("en-US");
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      timeZone: "UTC",
    });
    weekdayFormatters.set("en-US", fmt);
  }
  return fmt.format(new Date(ts));
}

export function formatDateKeyMonthDay(dateKey: string): string {
  const ts = Date.parse(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(ts)) return dateKey;
  let fmt = monthDayFormatters.get("en-US");
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    monthDayFormatters.set("en-US", fmt);
  }
  return fmt.format(new Date(ts));
}

/**
 * Returns the YYYY-MM-DD date keys for the student's current Monday-to-Sunday week.
 */
export function getCurrentWeekDateKeys(
  referenceDate: Date = new Date(),
  timeZone: string = DEFAULT_STUDENT_TIMEZONE
): string[] {
  const todayKey = getStudentTodayKey(referenceDate, timeZone);
  const ts = Date.parse(`${todayKey}T12:00:00Z`);
  const dayOfWeek = new Date(ts).getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const offsetFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const mondayKey = addDaysToDateKey(todayKey, -offsetFromMonday);
  return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(mondayKey, i));
}

function toValidDate(input: Date | string | null | undefined): Date | null {
  if (!input) return null;
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Deterministic, hydration-safe full date label (e.g. "Monday, 21 Dec 2026").
 * Uses Intl.DateTimeFormat.formatToParts with explicit timeZone (Asia/Kolkata
 * default) so Node SSR and browser environments always emit identical text
 * regardless of server or OS timezone and ICU spacing quirks.
 */
export function formatStudentFullDate(
  input: Date | string | null | undefined,
  timeZone: string = DEFAULT_STUDENT_TIMEZONE
): string {
  const date = toValidDate(input);
  if (!date) return "";
  const tz = normalizeStudentTimeZone(timeZone, DEFAULT_STUDENT_TIMEZONE);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  return `${map.weekday}, ${map.day} ${map.month} ${map.year}`;
}

/**
 * Deterministic, hydration-safe date + 12h time label (e.g. "21 Dec, 07:04 pm").
 */
export function formatStudentDateTime(
  input: Date | string | null | undefined,
  timeZone: string = DEFAULT_STUDENT_TIMEZONE
): string {
  const date = toValidDate(input);
  if (!date) return "";
  const tz = normalizeStudentTimeZone(timeZone, DEFAULT_STUDENT_TIMEZONE);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  const period = (map.dayPeriod ?? "").trim().toLowerCase();
  return `${map.day} ${map.month}, ${map.hour}:${map.minute}${period ? ` ${period}` : ""}`;
}

/**
 * Deterministic, hydration-safe day + short month (e.g. "21 Dec").
 */
export function formatStudentShortDayMonth(
  input: Date | string | null | undefined,
  timeZone: string = DEFAULT_STUDENT_TIMEZONE
): string {
  const date = toValidDate(input);
  if (!date) return "";
  const tz = normalizeStudentTimeZone(timeZone, DEFAULT_STUDENT_TIMEZONE);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    day: "numeric",
    month: "short",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  return `${map.day} ${map.month}`;
}

/**
 * Deterministic, hydration-safe day + short month + year (e.g. "21 Dec 2026").
 */
export function formatStudentDayMonthYear(
  input: Date | string | null | undefined,
  timeZone: string = DEFAULT_STUDENT_TIMEZONE
): string {
  const date = toValidDate(input);
  if (!date) return "";
  const tz = normalizeStudentTimeZone(timeZone, DEFAULT_STUDENT_TIMEZONE);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  return `${map.day} ${map.month} ${map.year}`;
}
