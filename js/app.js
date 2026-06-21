/**
 * app.js
 * Application entry point: owns state, wires up event listeners, and
 * coordinates between storage.js, emissionFactors.js, ui.js, and aiInsight.js.
 */

import { calculateEmission, isValidCategory } from './emissionFactors.js';
import { loadEntries, saveEntries } from './storage.js';
import { generateDemoEntries } from './demoData.js';
import { isToday, filterLastNDays } from './dateUtils.js';
import { fetchInsight, InsightError, NotConfiguredError } from './aiInsight.js';
import { generateLocalInsight } from './localInsight.js';
import * as ui from './ui.js';

const state = {
  selectedCategory: 'commute',
  entries: [],
};

function initEntries() {
  const stored = loadEntries();
  state.entries = stored.length > 0 ? stored : generateDemoEntries();
  if (stored.length === 0) {
    saveEntries(state.entries);
  }
}

function persist() {
  saveEntries(state.entries);
}

/* ---------- DOM refs ---------- */
const dom = {
  todayDate: document.getElementById('todayDate'),
  categoryGrid: document.getElementById('categoryGrid'),
  dynamicFields: document.getElementById('dynamicFields'),
  estimatePreview: document.getElementById('estimatePreview'),
  addEntryBtn: document.getElementById('addEntryBtn'),
  logListToday: document.getElementById('logListToday'),
  logListAll: document.getElementById('logListAll'),
  weekChart: document.getElementById('weekChart'),
  categoryBreakdown: document.getElementById('categoryBreakdown'),
  generateInsightBtn: document.getElementById('generateInsightBtn'),
  insightContainer: document.getElementById('insightContainer'),
  todayTotal: document.getElementById('todayTotal'),
  ltDelta: document.getElementById('ltDelta'),
  ltContext: document.getElementById('lt-context-text'),
  ledgerBarFill: document.getElementById('ledgerBarFill'),
  tabs: document.querySelectorAll('.tab'),
  views: document.querySelectorAll('.view'),
};

let detailSelectEl = null;
let qtyInputEl = null;

/* ---------- Rendering orchestration ---------- */
function renderEntryForm() {
  ui.renderCategoryGrid(dom.categoryGrid, state.selectedCategory, (key) => {
    state.selectedCategory = key;
    renderEntryForm();
  });

  const { select, qtyInput } = ui.renderDynamicFields(
    dom.dynamicFields,
    state.selectedCategory,
    updatePreview
  );
  detailSelectEl = select;
  qtyInputEl = qtyInput;
  updatePreview();
}

function updatePreview() {
  const qty = parseFloat(qtyInputEl.value);
  ui.renderEstimatePreview(
    dom.estimatePreview,
    state.selectedCategory,
    detailSelectEl.value,
    Number.isFinite(qty) ? qty : 0
  );
}

function getYesterdayTotal() {
  const yestStart = new Date();
  yestStart.setDate(yestStart.getDate() - 1);
  yestStart.setHours(0, 0, 0, 0);
  const yestEnd = new Date(yestStart);
  yestEnd.setHours(23, 59, 59, 999);

  return state.entries
    .filter((e) => e.timestamp >= yestStart.getTime() && e.timestamp <= yestEnd.getTime())
    .reduce((sum, e) => sum + e.co2, 0);
}

function renderAll() {
  const todayEntries = state.entries.filter((e) => isToday(e.timestamp));
  const last7Days = filterLastNDays(state.entries, 7);

  ui.renderTotals(
    {
      totalEl: dom.todayTotal,
      deltaEl: dom.ltDelta,
      contextEl: dom.ltContext,
      barFillEl: dom.ledgerBarFill,
    },
    todayEntries,
    getYesterdayTotal()
  );

  ui.renderLogList(dom.logListToday, todayEntries, handleDelete);
  ui.renderLogList(dom.logListAll, state.entries, handleDelete);
  ui.renderWeekChart(dom.weekChart, state.entries);
  ui.renderCategoryBreakdown(dom.categoryBreakdown, last7Days);
}

/* ---------- Event handlers ---------- */
function handleAddEntry() {
  const category = state.selectedCategory;
  const detail = detailSelectEl.value;
  const qty = parseFloat(qtyInputEl.value);

  if (!Number.isFinite(qty) || qty <= 0) {
    dom.estimatePreview.textContent = 'Enter a quantity greater than 0 to add this entry.';
    return;
  }
  if (!isValidCategory(category)) return; // defensive; UI should never allow this

  let co2;
  try {
    co2 = calculateEmission(category, detail, qty);
  } catch (err) {
    console.error('Failed to calculate emission for entry', err);
    dom.estimatePreview.textContent = 'Could not calculate this entry. Try a different selection.';
    return;
  }

  state.entries.push({
    id: Date.now(),
    category,
    detail,
    qty,
    co2,
    timestamp: Date.now(),
  });

  persist();
  renderAll();
  qtyInputEl.value = '1';
  updatePreview();
}

function handleDelete(id) {
  state.entries = state.entries.filter((e) => e.id !== id);
  persist();
  renderAll();
}

function handleTabClick(tab) {
  dom.tabs.forEach((t) => {
    t.classList.remove('active');
    t.setAttribute('aria-selected', 'false');
  });
  dom.views.forEach((v) => {
    v.classList.remove('active');
    v.hidden = true;
  });

  tab.classList.add('active');
  tab.setAttribute('aria-selected', 'true');
  const targetView = document.getElementById(`view-${tab.dataset.view}`);
  targetView.classList.add('active');
  targetView.hidden = false;
}

async function handleGenerateInsight() {
  dom.generateInsightBtn.disabled = true;
  ui.renderInsightLoading(dom.insightContainer);

  const last7Days = filterLastNDays(state.entries, 7);

  if (last7Days.length === 0) {
    ui.renderInsightEmpty(dom.insightContainer);
    dom.generateInsightBtn.disabled = false;
    return;
  }

  try {
    const insight = await fetchInsight(last7Days);
    ui.renderInsightResult(dom.insightContainer, insight, { mode: 'ai' });
  } catch (err) {
    if (err instanceof NotConfiguredError) {
      // Expected on a free deployment with no ANTHROPIC_API_KEY set.
      // Fall back to the local rule-based engine rather than showing an
      // error — the feature should still feel complete to the user.
      const localInsight = generateLocalInsight(last7Days);
      ui.renderInsightResult(dom.insightContainer, localInsight, { mode: 'local' });
    } else {
      const message =
        err instanceof InsightError
          ? 'Something went wrong reaching the AI advisor. Try again in a moment.'
          : 'An unexpected error occurred. Try again in a moment.';
      ui.renderInsightError(dom.insightContainer, message);
      console.error(err);
    }
  } finally {
    dom.generateInsightBtn.disabled = false;
  }
}

/* ---------- Boot ---------- */
function init() {
  initEntries();
  ui.renderTodayDate(dom.todayDate);
  renderEntryForm();
  renderAll();

  dom.addEntryBtn.addEventListener('click', handleAddEntry);
  dom.generateInsightBtn.addEventListener('click', handleGenerateInsight);
  dom.tabs.forEach((tab) => tab.addEventListener('click', () => handleTabClick(tab)));
}

document.addEventListener('DOMContentLoaded', init);
