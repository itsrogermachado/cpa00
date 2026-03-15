/**
 * Parse a date-only string (YYYY-MM-DD) into a Date object at local midnight.
 * This avoids the UTC interpretation that causes off-by-one day bugs.
 */
export function parseDateOnly(ymd: string): Date {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Returns timezone-aware ISO strings for filtering `timestamptz` columns
 * so that a local date "2026-03-13" maps correctly regardless of UTC offset.
 *
 * Example for UTC-3 (Brazil):
 *   localDayStart("2026-03-13") → "2026-03-13T00:00:00-03:00"
 *   localDayEnd("2026-03-13")   → "2026-03-13T23:59:59-03:00"
 */
function tzOffsetString(): string {
  const offset = new Date().getTimezoneOffset(); // minutes, positive = behind UTC
  const sign = offset <= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

export function localDayStart(dateStr: string): string {
  return `${dateStr}T00:00:00${tzOffsetString()}`;
}

export function localDayEnd(dateStr: string): string {
  return `${dateStr}T23:59:59${tzOffsetString()}`;
}
