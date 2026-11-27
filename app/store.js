// HearthBudget state: loads the household's data from localStorage, seeds it
// from data.js on first run, and saves every change back. Nothing leaves the
// browser; there is no server and no account.

import { CATEGORIES, buildSampleState } from './data.js';

const STORAGE_KEY = 'hearthbudget-v1';

let state = null;

export function loadState() {
  if (state) return state;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.transactions) && parsed.budgets && Array.isArray(parsed.goals)) {
        state = parsed;
        return state;
      }
    }
  } catch (err) {
    // A damaged stored copy falls back to the sample data below.
    console.warn('Stored budget data could not be read; using sample data.', err);
  }
  state = buildSampleState();
  saveState();
  return state;
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Budget data could not be saved.', err);
  }
}

export function resetState() {
  state = buildSampleState();
  saveState();
  return state;
}

export function getState() {
  return loadState();
}

export function categoryById(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES.find((c) => c.id === 'other');
}

export function monthKeyOf(dateString) {
  return dateString.slice(0, 7); // '2026-11'
}

export function monthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function shortMonthLabel(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'short' });
}

export function listMonths() {
  const months = new Set(state.transactions.map((t) => monthKeyOf(t.date)));
  return [...months].sort().reverse();
}

export function previousMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const d = new Date(year, month - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function sumTransactions(list, type) {
  return list.filter((t) => t.type === type).reduce((sum, t) => sum + t.amount, 0);
}

export function transactionsForMonth(monthKey) {
  return state.transactions.filter((t) => monthKeyOf(t.date) === monthKey);
}

export function spendingByCategory(monthKey) {
  const totals = new Map();
  for (const t of transactionsForMonth(monthKey)) {
    if (t.type !== 'expense') continue;
    totals.set(t.category, (totals.get(t.category) || 0) + t.amount);
  }
  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money0(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}
