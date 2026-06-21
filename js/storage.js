/**
 * storage.js
 * Wraps localStorage access for ledger entries.
 *
 * Why this exists as its own module:
 * - Isolates the one I/O boundary that can fail (storage disabled, quota
 *   exceeded, corrupted/foreign JSON) so failures are handled in one place.
 * - Validates every record read back from storage before it re-enters the
 *   app. Treat anything from localStorage as untrusted input — a browser
 *   extension, a prior bug, or manual tampering via devtools could have
 *   written something unexpected.
 */

import { isValidCategory, isValidDetail } from './emissionFactors.js';

const STORAGE_KEY = 'carbonLedger.entries.v1';

/**
 * Type-guards a single entry loaded from storage.
 * @param {*} entry
 * @returns {boolean}
 */
function isValidEntry(entry) {
  if (typeof entry !== 'object' || entry === null) return false;
  const { id, category, detail, qty, co2, timestamp } = entry;
  if (typeof id !== 'number') return false;
  if (typeof category !== 'string' || !isValidCategory(category)) return false;
  if (typeof detail !== 'string' || !isValidDetail(category, detail)) return false;
  if (typeof qty !== 'number' || !Number.isFinite(qty) || qty < 0) return false;
  if (typeof co2 !== 'number' || !Number.isFinite(co2) || co2 < 0) return false;
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return false;
  return true;
}

/**
 * Loads entries from localStorage. Returns an empty array if storage is
 * empty, unavailable, or contains malformed data — never throws.
 * @returns {Array<object>}
 */
export function loadEntries() {
  let raw;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch (err) {
    console.warn('Carbon Ledger: localStorage unavailable, starting empty.', err);
    return [];
  }
  if (!raw) return [];

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.warn('Carbon Ledger: stored data was not valid JSON, ignoring.', err);
    return [];
  }

  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isValidEntry);
}

/**
 * Persists entries to localStorage. Fails silently with a console warning
 * (e.g. quota exceeded, private-browsing restrictions) rather than throwing
 * into UI code — losing a save should not crash the page.
 * @param {Array<object>} entries
 * @returns {boolean} whether the save succeeded
 */
export function saveEntries(entries) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch (err) {
    console.warn('Carbon Ledger: failed to save entries.', err);
    return false;
  }
}

export { STORAGE_KEY };
