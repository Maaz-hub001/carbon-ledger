/**
 * ui.js
 * All DOM rendering lives here. Two rules followed throughout:
 *
 * 1. Security: every piece of user- or AI-derived text is inserted with
 *    `textContent` (or `el.appendChild(textNode)`), never `innerHTML`.
 *    This eliminates the main XSS vector for this app (a logged "detail"
 *    string or an AI response string could otherwise inject markup).
 * 2. Accessibility: dynamic regions that change after an action (totals,
 *    AI insight, lists) carry `aria-live` so screen reader users get the
 *    update; interactive elements are real <button>s with visible focus
 *    states defined in css/styles.css.
 */

import {
  CATEGORIES,
  QUANTITY_LABEL,
  FACTORS,
  DAILY_BUDGET_KG,
  BAR_MAX_KG,
  calculateEmission,
} from './emissionFactors.js';
import { isToday, dayKey, lastNDays } from './dateUtils.js';

/** Removes all children of an element. */
function clearElement(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Creates an element with optional text content and attributes, safely. */
function el(tag, { text, className, attrs } = {}) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  if (attrs) {
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  }
  return node;
}

export function renderTodayDate(targetEl) {
  const formatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  targetEl.textContent = formatted;
}

export function renderCategoryGrid(gridEl, selectedCategory, onSelect) {
  clearElement(gridEl);
  Object.entries(CATEGORIES).forEach(([key, cat]) => {
    const isSelected = key === selectedCategory;
    const btn = el('button', {
      className: `cat-btn${isSelected ? ' selected' : ''}`,
      attrs: {
        type: 'button',
        'aria-pressed': String(isSelected),
        'aria-label': cat.label,
      },
    });
    const icon = el('span', { className: 'icon', text: cat.icon, attrs: { 'aria-hidden': 'true' } });
    const label = document.createTextNode(cat.label);
    btn.appendChild(icon);
    btn.appendChild(label);
    btn.addEventListener('click', () => onSelect(key));
    gridEl.appendChild(btn);
  });
}

export function renderDynamicFields(containerEl, category, onChange) {
  clearElement(containerEl);

  const row = el('div', { className: 'field-row' });

  const selectLabel = el('label', { className: 'visually-hidden', text: 'Activity detail', attrs: { for: 'detailSelect' } });
  const select = el('select', { attrs: { id: 'detailSelect' } });
  Object.keys(FACTORS[category]).forEach((key) => {
    const option = el('option', { text: key, attrs: { value: key } });
    select.appendChild(option);
  });

  const qtyLabel = el('label', { className: 'visually-hidden', text: QUANTITY_LABEL[category], attrs: { for: 'qtyInput' } });
  const qtyInput = el('input', {
    attrs: {
      type: 'number',
      id: 'qtyInput',
      min: '0',
      step: '0.1',
      value: '1',
      placeholder: QUANTITY_LABEL[category],
      'aria-label': QUANTITY_LABEL[category],
    },
  });
  qtyInput.style.maxWidth = '160px';

  row.appendChild(selectLabel);
  row.appendChild(select);
  row.appendChild(qtyLabel);
  row.appendChild(qtyInput);
  containerEl.appendChild(row);

  select.addEventListener('change', onChange);
  qtyInput.addEventListener('input', onChange);

  return { select, qtyInput };
}

export function renderEstimatePreview(previewEl, category, detail, qty) {
  try {
    const co2 = calculateEmission(category, detail, qty || 0);
    const factor = FACTORS[category][detail];
    previewEl.textContent = `≈ ${co2.toFixed(2)} kg CO₂e  (${factor} kg × ${qty || 0})`;
  } catch {
    previewEl.textContent = 'Enter a valid quantity to see an estimate.';
  }
}

export function renderTotals({ totalEl, deltaEl, contextEl, barFillEl }, todayEntries, yesterdayTotal) {
  const todayTotal = todayEntries.reduce((sum, e) => sum + e.co2, 0);

  totalEl.textContent = todayTotal.toFixed(1);

  const pct = Math.min(100, (todayTotal / BAR_MAX_KG) * 100);
  barFillEl.style.width = `${pct}%`;
  barFillEl.classList.toggle('over', todayTotal > DAILY_BUDGET_KG);
  barFillEl.setAttribute('aria-valuenow', todayTotal.toFixed(1));

  if (yesterdayTotal > 0) {
    const diff = todayTotal - yesterdayTotal;
    const pctDiff = Math.abs(Math.round((diff / yesterdayTotal) * 100));
    if (diff <= 0) {
      deltaEl.className = 'lt-delta down';
      deltaEl.textContent = `↓ ${pctDiff}% vs. yesterday`;
    } else {
      deltaEl.className = 'lt-delta up';
      deltaEl.textContent = `↑ ${pctDiff}% vs. yesterday`;
    }
  } else {
    deltaEl.className = 'lt-delta down';
    deltaEl.textContent = todayEntries.length ? 'first entry today' : '— vs. yesterday';
  }

  if (todayEntries.length === 0) {
    contextEl.textContent = 'No entries logged yet today.';
  } else if (todayTotal <= DAILY_BUDGET_KG) {
    contextEl.textContent = `${(DAILY_BUDGET_KG - todayTotal).toFixed(1)} kg under today's budget. Good pace.`;
  } else {
    contextEl.textContent = `${(todayTotal - DAILY_BUDGET_KG).toFixed(1)} kg over today's budget.`;
  }
}

export function renderLogList(listEl, entries, onDelete) {
  clearElement(listEl);

  if (entries.length === 0) {
    listEl.appendChild(
      el('div', { className: 'empty-state', text: 'Nothing logged yet. Add your first entry above.' })
    );
    return;
  }

  const header = el('div', { className: 'log-list-header' });
  header.appendChild(el('span', { text: 'Entry' }));
  header.appendChild(el('span', { text: 'kg CO₂e' }));
  listEl.appendChild(header);

  const sorted = [...entries].sort((a, b) => b.timestamp - a.timestamp);

  sorted.forEach((entry) => {
    const row = el('div', { className: 'log-entry' });

    const left = el('div', { className: 'log-entry-left' });
    const icon = el('div', { className: 'log-icon', text: CATEGORIES[entry.category].icon, attrs: { 'aria-hidden': 'true' } });
    const textWrap = el('div');
    const title = el('div', { className: 'log-entry-title', text: entry.detail });
    const meta = el('div', {
      className: 'log-entry-meta',
      text: `${entry.qty} · ${new Date(entry.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
    });
    textWrap.appendChild(title);
    textWrap.appendChild(meta);
    left.appendChild(icon);
    left.appendChild(textWrap);

    const right = el('div', { className: 'log-entry-right' });
    const value = el('div', { className: 'log-entry-value', text: entry.co2.toFixed(2) });
    const delBtn = el('button', {
      className: 'log-entry-del',
      text: '✕',
      attrs: { type: 'button', 'aria-label': `Delete entry: ${entry.detail}` },
    });
    delBtn.addEventListener('click', () => onDelete(entry.id));
    right.appendChild(value);
    right.appendChild(delBtn);

    row.appendChild(left);
    row.appendChild(right);
    listEl.appendChild(row);
  });
}

export function renderWeekChart(chartEl, entries, now = new Date()) {
  clearElement(chartEl);

  const days = lastNDays(7, now);
  const totals = days.map((d) => {
    const key = dayKey(d.getTime());
    return entries.filter((e) => dayKey(e.timestamp) === key).reduce((sum, e) => sum + e.co2, 0);
  });
  const max = Math.max(...totals, DAILY_BUDGET_KG, 1);

  const barsRow = el('div', { className: 'chart-bars-row' });
  totals.forEach((total) => {
    const col = el('div', { className: 'chart-bar-col' });
    const valueLabel = el('div', { className: 'chart-bar-value', text: total.toFixed(1) });
    const barTrack = el('div', { className: 'chart-bar-track' });
    const height = Math.max(2, (total / max) * 130);
    const bar = el('div', { className: `chart-bar${total > DAILY_BUDGET_KG ? ' over' : ''}` });
    bar.style.height = `${height}px`;
    barTrack.appendChild(bar);
    col.appendChild(valueLabel);
    col.appendChild(barTrack);
    barsRow.appendChild(col);
  });
  chartEl.appendChild(barsRow);

  const labelsRow = el('div', { className: 'chart-labels-row' });
  days.forEach((d) => {
    labelsRow.appendChild(
      el('div', { className: 'chart-label', text: d.toLocaleDateString('en-IN', { weekday: 'short' }) })
    );
  });
  chartEl.appendChild(labelsRow);
}

export function renderCategoryBreakdown(breakdownEl, entries) {
  clearElement(breakdownEl);

  const totals = {};
  Object.keys(CATEGORIES).forEach((c) => {
    totals[c] = 0;
  });
  entries.forEach((e) => {
    totals[e.category] += e.co2;
  });
  const max = Math.max(...Object.values(totals), 1);

  Object.entries(totals).forEach(([cat, val]) => {
    const row = el('div', { className: 'breakdown-row' });
    const label = el('div', { className: 'breakdown-label' });
    label.appendChild(el('span', { text: CATEGORIES[cat].icon, attrs: { 'aria-hidden': 'true' } }));
    label.appendChild(document.createTextNode(` ${CATEGORIES[cat].label}`));

    const track = el('div', { className: 'breakdown-track' });
    const fill = el('div', { className: 'breakdown-fill' });
    fill.style.width = `${(val / max) * 100}%`;
    track.appendChild(fill);

    const valueEl = el('div', { className: 'breakdown-val', text: `${val.toFixed(1)} kg` });

    row.appendChild(label);
    row.appendChild(track);
    row.appendChild(valueEl);
    breakdownEl.appendChild(row);
  });
}

export function renderInsightLoading(containerEl) {
  clearElement(containerEl);
  const card = el('div', { className: 'insight-card loading' });
  const label = el('div', { className: 'insight-label' });
  const spinner = el('span', { className: 'spinner', attrs: { 'aria-hidden': 'true' } });
  label.appendChild(spinner);
  label.appendChild(document.createTextNode(' reading your week'));
  const text = el('div', { className: 'insight-text', text: 'Looking at your last 7 days of entries…' });
  card.appendChild(label);
  card.appendChild(text);
  containerEl.appendChild(card);
}

export function renderInsightEmpty(containerEl) {
  clearElement(containerEl);
  const card = el('div', { className: 'insight-card' });
  card.appendChild(el('div', { className: 'insight-label', text: 'no data yet' }));
  card.appendChild(
    el('div', {
      className: 'insight-text',
      text: "Log a few entries first — once there's a week of data, the insight gets specific.",
    })
  );
  containerEl.appendChild(card);
}

export function renderInsightError(containerEl, message) {
  clearElement(containerEl);
  const card = el('div', { className: 'insight-card error' });
  card.appendChild(el('div', { className: 'insight-label', text: "couldn't generate insight" }));
  card.appendChild(el('div', { className: 'insight-text small', text: message }));
  containerEl.appendChild(card);
}

export function renderInsightResult(containerEl, insight, { mode = 'ai' } = {}) {
  clearElement(containerEl);

  const patternCard = el('div', { className: 'insight-card' });
  const patternLabel = el('div', { className: 'insight-label' });
  patternLabel.appendChild(document.createTextNode("this week's pattern"));
  if (mode === 'local') {
    patternLabel.appendChild(
      el('span', { className: 'mode-badge', text: 'on-device analysis', attrs: { title: 'Generated locally from your data — no AI API configured on this deployment.' } })
    );
  }
  patternCard.appendChild(patternLabel);
  patternCard.appendChild(el('div', { className: 'insight-text', text: insight.headline }));
  patternCard.appendChild(el('div', { className: 'insight-text small', text: insight.detail }));

  const actionCard = el('div', { className: 'insight-card action' });
  actionCard.appendChild(el('div', { className: 'insight-label action', text: 'try this' }));
  actionCard.appendChild(el('div', { className: 'insight-text', text: insight.action }));
  const chip = el('span', {
    className: 'action-chip',
    text: `saves ≈ ${insight.estimated_savings_kg_per_week} kg CO₂e / week`,
  });
  actionCard.appendChild(chip);

  containerEl.appendChild(patternCard);
  containerEl.appendChild(actionCard);
}
