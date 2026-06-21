/**
 * dateUtils.js
 * Small pure date helpers used across the app. Kept dependency-free and
 * side-effect-free so they're trivial to unit test.
 */

/**
 * Returns true if the given timestamp falls on the same calendar day as now.
 * @param {number} timestamp - epoch ms
 * @param {Date} [now] - injectable for testing; defaults to current time
 * @returns {boolean}
 */
export function isToday(timestamp, now = new Date()) {
  const d = new Date(timestamp);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/**
 * Returns a YYYY-MM-DD key for grouping entries by calendar day (local time).
 * @param {number} timestamp - epoch ms
 * @returns {string}
 */
export function dayKey(timestamp) {
  const d = new Date(timestamp);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Returns an array of Date objects for the last `count` days, oldest first,
 * including today.
 * @param {number} count
 * @param {Date} [now]
 * @returns {Date[]}
 */
export function lastNDays(count, now = new Date()) {
  const days = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    days.push(d);
  }
  return days;
}

/**
 * Filters entries to those within the last `days` days (inclusive of today).
 * @param {Array<{timestamp:number}>} entries
 * @param {number} days
 * @param {Date} [now]
 * @returns {Array<object>}
 */
export function filterLastNDays(entries, days, now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  cutoff.setHours(0, 0, 0, 0);
  return entries.filter((e) => e.timestamp >= cutoff.getTime());
}
