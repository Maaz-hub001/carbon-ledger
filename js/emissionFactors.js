/**
 * emissionFactors.js
 * Static emission-factor reference data and pure calculation functions.
 *
 * Factors are simplified, illustrative kg-CO2e estimates for an India context.
 * They are NOT a verified emissions audit dataset — see docs/METHODOLOGY.md.
 *
 * This module has no DOM dependencies and no side effects, so it can be
 * unit tested in isolation (see tests/emissionFactors.test.js).
 */

export const CATEGORIES = Object.freeze({
  commute: { icon: '🚗', label: 'Commute' },
  food: { icon: '🍽️', label: 'Food' },
  energy: { icon: '⚡', label: 'Home energy' },
  purchase: { icon: '🛍️', label: 'Purchase' },
});

export const QUANTITY_LABEL = Object.freeze({
  commute: 'Distance (km)',
  food: 'Number of meals/items',
  energy: 'Number of uses',
  purchase: 'Number of items',
});

// kg CO2e per unit (per km, per meal, per use, per item — see QUANTITY_LABEL)
export const FACTORS = Object.freeze({
  commute: Object.freeze({
    'Two-wheeler (petrol)': 0.05,
    'Car (petrol, alone)': 0.17,
    'Car (petrol, shared x2)': 0.085,
    'Car (CNG)': 0.11,
    'Auto-rickshaw': 0.07,
    'Bus': 0.03,
    'Metro / local train': 0.015,
    'Walking / cycling': 0,
  }),
  food: Object.freeze({
    'Veg meal (home cooked)': 0.9,
    'Veg meal (restaurant/ordered)': 1.4,
    'Egg-based meal': 1.8,
    'Chicken meal': 2.9,
    'Mutton/red meat meal': 6.5,
    'Dairy item (milk/paneer/curd)': 0.8,
    'Packaged snack/processed food': 0.6,
  }),
  energy: Object.freeze({
    'AC usage (1 hr, 1.5 ton)': 1.0,
    'AC usage (per night, 8hrs)': 7.5,
    'Geyser / water heater (1 use)': 1.2,
    'Laundry (1 load, machine)': 0.6,
    'General electricity (per kWh)': 0.71,
  }),
  purchase: Object.freeze({
    'Clothing item (fast fashion)': 8,
    'Electronics (small, e.g. earbuds)': 15,
    'Electronics (large, e.g. phone)': 70,
    'Food delivery (packaging+transport)': 0.5,
    'Online shopping delivery (1 parcel)': 1.0,
    'Plastic bottled water (1L)': 0.2,
  }),
});

export const DAILY_BUDGET_KG = 11.6; // illustrative India daily-average reference
export const BAR_MAX_KG = 16;

/**
 * Returns true if category is a known category key.
 * @param {string} category
 * @returns {boolean}
 */
export function isValidCategory(category) {
  return Object.prototype.hasOwnProperty.call(FACTORS, category);
}

/**
 * Returns true if detail is a known option within category.
 * @param {string} category
 * @param {string} detail
 * @returns {boolean}
 */
export function isValidDetail(category, detail) {
  if (!isValidCategory(category)) return false;
  return Object.prototype.hasOwnProperty.call(FACTORS[category], detail);
}

/**
 * Calculates kg CO2e for a given category/detail/quantity.
 * Validates inputs defensively and throws on invalid input rather than
 * silently returning NaN or 0, so calling code must handle errors explicitly.
 *
 * @param {string} category - one of CATEGORIES keys
 * @param {string} detail - one of FACTORS[category] keys
 * @param {number} quantity - non-negative finite number
 * @returns {number} kg CO2e, rounded to 2 decimal places
 */
export function calculateEmission(category, detail, quantity) {
  if (!isValidCategory(category)) {
    throw new Error(`Unknown category: ${category}`);
  }
  if (!isValidDetail(category, detail)) {
    throw new Error(`Unknown detail "${detail}" for category "${category}"`);
  }
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0) {
    throw new Error(`Quantity must be a non-negative finite number, got: ${quantity}`);
  }

  const factor = FACTORS[category][detail];
  const result = factor * quantity;
  return Math.round(result * 100) / 100;
}

/**
 * Sums kg CO2e across a list of entries.
 * @param {Array<{co2: number}>} entries
 * @returns {number}
 */
export function sumEmissions(entries) {
  return entries.reduce((total, entry) => total + entry.co2, 0);
}
