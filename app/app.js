// HearthBudget app: hash routing between the five sections, rendering from
// store.js, and every control wired to a real action. No framework.

import { CATEGORIES } from './data.js';
import {
  loadState, getState, saveState, resetState, categoryById, monthKeyOf, monthLabel,
  shortMonthLabel, listMonths, previousMonth, sumTransactions,
  transactionsForMonth, spendingByCategory, money, money0, formatDate,
  todayIso, uid,
} from './store.js';
import { donutChart, trendChart, budgetBarRow, miniBar } from './charts.js';

const $ = (id) => document.getElementById(id);
const VIEWS = ['dashboard', 'transactions', 'budgets', 'goals', 'reports'];

// The month each section shows; the dashboard's month is the household's
// "current" month and the others follow it unless changed on their own page.
const shownMonth = { dashboard: '2026-11', budgets: '2026-11', reports: '2026-11' };
let txFilter = { month: '2026-11', category: 'all', type: 'all', search: '' };

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------- routing ----------

function currentView() {
  const hash = location.hash.replace(/^#\/?/, '');
  return VIEWS.includes(hash) ? hash : 'dashboard';
}

function showView(name) {
  for (const view of VIEWS) {
    $(`view-${view}`).hidden = view !== name;
    document.querySelector(`[data-nav="${view}"]`).classList.toggle('active', view === name);
  }
  window.scrollTo(0, 0);
  if (name === 'dashboard') renderDashboard();
  if (name === 'transactions') renderTransactions();
  if (name === 'budgets') renderBudgets();
  if (name === 'goals') renderGoals();
  if (name === 'reports') renderReports();
}

window.addEventListener('hashchange', () => showView(currentView()));

// ---------- shared bits ----------

function monthOptions(select, selected) {
  const months = listMonths();
  if (!months.includes(selected)) months.unshift(selected);
  select.innerHTML = months
    .map((m) => `<option value="${m}"${m === selected ? ' selected' : ''}>${monthLabel(m)}</option>`)
    .join('');
}

function txRow(t) {
  const cat = categoryById(t.category);
  const sign = t.type === 'income' ? '+' : '−';
  return `<li>
    <span class="tx-dot" style="background:${cat.color}" aria-hidden="true"></span>
    <div class="tx-main">
      <div class="tx-desc">${escapeHtml(t.description)}</div>
      <div class="tx-meta">${formatDate(t.date)} · ${escapeHtml(cat.name)}${t.note ? ` · ${escapeHtml(t.note)}` : ''}</div>
    </div>
    <span class="tx-amount ${t.type}">${sign}${money.format(t.amount)}</span>
    <button class="tx-delete" type="button" data-delete-tx="${t.id}" aria-label="Delete ${escapeHtml(t.description)}" title="Delete">×</button>
  </li>`;
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-delete-tx]');
  if (!button) return;
  const state = getState();
  const tx = state.transactions.find((t) => t.id === button.dataset.deleteTx);
  if (!tx) return;
  if (!window.confirm(`Delete “${tx.description}” (${money.format(tx.amount)})?`)) return;
  state.transactions = state.transactions.filter((t) => t.id !== tx.id);
  saveState();
  renderAll();
});

// ---------- dashboard ----------

function renderDashboard() {
  const state = getState();
  const month = shownMonth.dashboard;
  monthOptions($('dash-month'), month);
  const txs = transactionsForMonth(month);
  const income = sumTransactions(txs, 'income');
  const spending = sumTransactions(txs, 'expense');
  const left = income - spending;
  const rate = income > 0 ? Math.round((left / income) * 100) : 0;

  $('summary-cards').innerHTML = `
    <div class="card"><div class="label">Income</div><div class="value">${money0(income)}</div><p class="note">${txs.filter((t) => t.type === 'income').length} payments in ${monthLabel(month)}</p></div>
    <div class="card"><div class="label">Spending</div><div class="value">${money0(spending)}</div><p class="note">${txs.filter((t) => t.type === 'expense').length} expenses</p></div>
    <div class="card ${left >= 0 ? 'good' : 'warn'}"><div class="label">Left to save</div><div class="value">${money0(left)}</div><p class="note">${rate}% of income saved this month</p></div>
    <div class="card"><div class="label">Biggest category</div><div class="value">${biggestCategoryName(month)}</div><p class="note">${biggestCategoryNote(month)}</p></div>`;

  const byCat = spendingByCategory(month);
  $('donut-sub').textContent = byCat.length
    ? `${monthLabel(month)} · ${byCat.length} categories`
    : `No spending recorded in ${monthLabel(month)} yet.`;
  $('donut-chart').innerHTML = donutChart(
    byCat.map((row) => ({ name: categoryById(row.category).name, amount: row.amount, color: categoryById(row.category).color })),
  );
  const total = byCat.reduce((sum, r) => sum + r.amount, 0);
  $('donut-legend').innerHTML = byCat
    .map((row) => {
      const cat = categoryById(row.category);
      const pct = total > 0 ? Math.round((row.amount / total) * 100) : 0;
      return `<li><span class="swatch" style="background:${cat.color}"></span><span class="lg-name">${escapeHtml(cat.name)}</span><span class="lg-amt">${money0(row.amount)}</span><span class="lg-pct">${pct}%</span></li>`;
    })
    .join('') || '<li>No spending yet — add a transaction to see the breakdown.</li>';

  $('budget-bars').innerHTML = byCat
    .slice(0, 5)
    .map((row) => budgetBarRow(categoryById(row.category).name, row.amount, state.budgets[row.category] || 0, money0(row.amount)))
    .join('') || '<p class="empty-note">No spending this month yet.</p>';

  $('dash-goals').innerHTML = state.goals
    .map((goal) => {
      const pct = Math.min(Math.round((goal.saved / goal.target) * 100), 100);
      return `<div class="budget-bar-row">
        <div class="bb-head"><span class="bb-name">${escapeHtml(goal.name)}</span><span class="bb-figures"><strong>${money0(goal.saved)}</strong> of ${money0(goal.target)}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <p class="bb-status">${pct}% saved${goal.deadline ? ` · target ${formatDate(goal.deadline)}` : ''}</p>
      </div>`;
    })
    .join('');

  const recent = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  $('recent-tx').innerHTML = recent.map(txRow).join('');
}

function biggestCategoryName(month) {
  const byCat = spendingByCategory(month);
  return byCat.length ? categoryById(byCat[0].category).name : '—';
}

function biggestCategoryNote(month) {
  const byCat = spendingByCategory(month);
  if (!byCat.length) return 'Nothing spent yet';
  const total = byCat.reduce((sum, r) => sum + r.amount, 0);
  return `${money0(byCat[0].amount)} · ${Math.round((byCat[0].amount / total) * 100)}% of spending`;
}

// ---------- transactions ----------

function renderTransactions() {
  const state = getState();
  monthOptions($('filter-month'), txFilter.month);
  const catSelect = $('filter-category');
  catSelect.innerHTML = `<option value="all">All categories</option>` + CATEGORIES.filter((c) => c.id !== 'income')
    .map((c) => `<option value="${c.id}"${txFilter.category === c.id ? ' selected' : ''}>${escapeHtml(c.name)}</option>`)
    .join('');
  $('filter-type').value = txFilter.type;
  $('filter-search').value = txFilter.search;

  const txCat = $('tx-category');
  txCat.innerHTML = CATEGORIES.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  txCat.value = 'groceries';
  $('tx-date').value = todayIso();

  let list = state.transactions.filter((t) => monthKeyOf(t.date) === txFilter.month);
  if (txFilter.category !== 'all') list = list.filter((t) => t.category === txFilter.category);
  if (txFilter.type !== 'all') list = list.filter((t) => t.type === txFilter.type);
  if (txFilter.search.trim()) {
    const q = txFilter.search.trim().toLowerCase();
    list = list.filter((t) => t.description.toLowerCase().includes(q) || (t.note || '').toLowerCase().includes(q));
  }
  list = [...list].sort((a, b) => b.date.localeCompare(a.date));

  const income = sumTransactions(list, 'income');
  const spending = sumTransactions(list, 'expense');
  $('filter-totals').innerHTML = `<strong>${list.length}</strong> transactions · in <strong>${money.format(income)}</strong> · out <strong>${money.format(spending)}</strong>`;
  $('tx-list').innerHTML = list.map(txRow).join('');
  $('tx-empty').hidden = list.length > 0;
}

// Keep the category list honest: income always files under Income, so when
// the type flips to Income the category locks to it; flipping back to
// Expense restores the last expense category instead of leaving a stale one.
let lastExpenseCategory = 'groceries';
document.querySelectorAll('input[name="tx-type"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    const catSelect = $('tx-category');
    if (radio.value === 'income' && radio.checked) {
      lastExpenseCategory = catSelect.value === 'income' ? lastExpenseCategory : catSelect.value;
      catSelect.value = 'income';
      catSelect.disabled = true;
    } else if (radio.checked) {
      catSelect.disabled = false;
      catSelect.value = lastExpenseCategory;
    }
  });
});

$('tx-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const error = $('tx-error');
  const desc = $('tx-desc').value.trim();
  const amount = Number($('tx-amount').value);
  const date = $('tx-date').value;
  const type = document.querySelector('input[name="tx-type"]:checked').value;
  const category = $('tx-category').value;
  if (!desc || !Number.isFinite(amount) || amount <= 0 || !date) {
    error.textContent = 'Please fill in a description, an amount above $0, and a date.';
    error.hidden = false;
    return;
  }
  if (type === 'income' && category !== 'income') {
    // Income always files under Income so the reports stay honest.
    $('tx-category').value = 'income';
  }
  const state = getState();
  state.transactions.push({
    id: uid('tx'),
    date,
    type,
    description: desc,
    amount: Math.round(amount * 100) / 100,
    category: type === 'income' ? 'income' : category,
    note: $('tx-note').value.trim(),
  });
  saveState();
  error.hidden = true;
  event.target.reset();
  document.querySelector('input[name="tx-type"][value="expense"]').checked = true;
  $('tx-category').disabled = false;
  $('tx-category').value = 'groceries';
  $('tx-date').value = todayIso();
  txFilter.month = monthKeyOf(date);
  renderAll();
  location.hash = '#/transactions';
  $('tx-desc').focus();
});

// ---------- budgets ----------

function renderBudgets() {
  const state = getState();
  const month = shownMonth.budgets;
  monthOptions($('budget-month'), month);
  const byCat = spendingByCategory(month);
  const spentMap = new Map(byCat.map((r) => [r.category, r.amount]));
  const totalBudget = Object.values(state.budgets).reduce((s, v) => s + v, 0);
  const totalSpent = byCat.reduce((s, r) => s + r.amount, 0);
  const overCount = CATEGORIES.filter((c) => c.id !== 'income' && (spentMap.get(c.id) || 0) > (state.budgets[c.id] || 0)).length;

  $('budget-summary').innerHTML = `
    <div class="card"><div class="label">Total budget</div><div class="value">${money0(totalBudget)}</div><p class="note">Planned for ${monthLabel(month)}</p></div>
    <div class="card"><div class="label">Spent so far</div><div class="value">${money0(totalSpent)}</div><p class="note">${Math.round((totalSpent / totalBudget) * 100)}% of the plan</p></div>
    <div class="card ${totalBudget - totalSpent >= 0 ? 'good' : 'warn'}"><div class="label">Remaining</div><div class="value">${money0(totalBudget - totalSpent)}</div><p class="note">${totalBudget - totalSpent >= 0 ? 'Within the plan' : 'Over the plan'}</p></div>
    <div class="card ${overCount ? 'warn' : ''}"><div class="label">Categories over</div><div class="value">${overCount}</div><p class="note">${overCount ? 'Need attention below' : 'All categories on track'}</p></div>`;

  $('budget-editor').innerHTML = CATEGORIES.filter((c) => c.id !== 'income')
    .map((c) => {
      const spent = spentMap.get(c.id) || 0;
      const limit = state.budgets[c.id] || 0;
      return `<div class="budget-row">
        <div><div class="b-name">${escapeHtml(c.name)}</div><div class="b-spent">${money.format(spent)} spent in ${monthLabel(month)}</div></div>
        <input type="number" min="0" step="1" value="${limit}" data-budget-for="${c.id}" aria-label="Monthly budget for ${escapeHtml(c.name)}">
        <span>${miniBar(spent, limit)}</span>
      </div>`;
    })
    .join('');
}

$('save-budgets').addEventListener('click', () => {
  const state = getState();
  let changed = false;
  document.querySelectorAll('[data-budget-for]').forEach((input) => {
    const value = Number(input.value);
    if (Number.isFinite(value) && value >= 0) {
      state.budgets[input.dataset.budgetFor] = Math.round(value);
      changed = true;
    }
  });
  if (changed) saveState();
  $('budget-saved').hidden = false;
  setTimeout(() => { $('budget-saved').hidden = true; }, 2500);
  renderAll();
});

// ---------- goals ----------

function renderGoals() {
  const state = getState();
  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);
  const totalSaved = state.goals.reduce((s, g) => s + g.saved, 0);
  const done = state.goals.filter((g) => g.saved >= g.target).length;
  $('goal-summary').innerHTML = `
    <div class="card"><div class="label">Saving toward</div><div class="value">${money0(totalTarget)}</div><p class="note">Across ${state.goals.length} goals</p></div>
    <div class="card good"><div class="label">Saved so far</div><div class="value">${money0(totalSaved)}</div><p class="note">${totalTarget ? Math.round((totalSaved / totalTarget) * 100) : 0}% of all targets</p></div>
    <div class="card"><div class="label">Goals reached</div><div class="value">${done} / ${state.goals.length}</div><p class="note">${done ? 'Well done — pick a new goal' : 'Keep going'}</p></div>
    <div class="card"><div class="label">Still to save</div><div class="value">${money0(Math.max(totalTarget - totalSaved, 0))}</div><p class="note">Across open goals</p></div>`;

  $('goal-grid').innerHTML = state.goals
    .map((goal) => {
      const pct = Math.min(Math.round((goal.saved / goal.target) * 100), 100);
      const remaining = Math.max(goal.target - goal.saved, 0);
      return `<article class="panel goal-card">
        <h3>${escapeHtml(goal.name)}</h3>
        <p class="goal-target">Target ${money.format(goal.target)}${goal.deadline ? ` · by ${formatDate(goal.deadline)}` : ''}</p>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <p class="goal-remaining">${goal.saved >= goal.target
          ? `<span class="goal-done">Goal reached — ${money.format(goal.saved)} saved.</span>`
          : `<strong>${money.format(goal.saved)}</strong> saved · <strong>${money.format(remaining)}</strong> to go (${pct}%)`}</p>
        <form class="goal-add" data-goal-add="${goal.id}">
          <input type="number" min="0.01" step="0.01" required placeholder="Add $…" aria-label="Amount to add to ${escapeHtml(goal.name)}">
          <button class="btn primary small" type="submit">Add funds</button>
        </form>
      </article>`;
    })
    .join('');
}

document.addEventListener('submit', (event) => {
  const form = event.target.closest('[data-goal-add]');
  if (!form) return;
  event.preventDefault();
  const amount = Number(form.querySelector('input').value);
  if (!Number.isFinite(amount) || amount <= 0) return;
  const state = getState();
  const goal = state.goals.find((g) => g.id === form.dataset.goalAdd);
  if (!goal) return;
  goal.saved = Math.round((goal.saved + amount) * 100) / 100;
  saveState();
  renderAll();
});

$('goal-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const error = $('goal-error');
  const name = $('goal-name').value.trim();
  const target = Number($('goal-target').value);
  if (!name || !Number.isFinite(target) || target <= 0) {
    error.textContent = 'Give the goal a name and a target above $0.';
    error.hidden = false;
    return;
  }
  const state = getState();
  state.goals.push({ id: uid('g'), name, target: Math.round(target), saved: 0, deadline: $('goal-date').value || '' });
  saveState();
  error.hidden = true;
  event.target.reset();
  renderAll();
});

// ---------- reports ----------

function renderReports() {
  const state = getState();
  const month = shownMonth.reports;
  monthOptions($('report-month'), month);

  // Last six months ending at the shown month, oldest first.
  const months = [];
  let cursor = month;
  for (let i = 0; i < 6; i++) {
    months.unshift(cursor);
    cursor = previousMonth(cursor);
  }
  const series = months.map((m) => ({
    label: shortMonthLabel(m),
    income: sumTransactions(transactionsForMonth(m), 'income'),
    spending: sumTransactions(transactionsForMonth(m), 'expense'),
  }));
  $('trend-chart').innerHTML = trendChart(series);

  const byCat = spendingByCategory(month);
  const prev = spendingByCategory(previousMonth(month));
  const prevMap = new Map(prev.map((r) => [r.category, r.amount]));
  const total = byCat.reduce((s, r) => s + r.amount, 0);
  $('report-breakdown-sub').textContent = `${monthLabel(month)} · total spending ${money.format(total)}`;
  document.querySelector('#report-table tbody').innerHTML = byCat
    .map((row) => {
      const cat = categoryById(row.category);
      const prevAmount = prevMap.get(row.category);
      const delta = prevAmount === undefined
        ? '<span class="down">new</span>'
        : row.amount > prevAmount
          ? `<span class="up">▲ ${money0(row.amount - prevAmount)}</span>`
          : row.amount < prevAmount
            ? `<span class="down">▼ ${money0(prevAmount - row.amount)}</span>`
            : '—';
      return `<tr><td>${escapeHtml(cat.name)}</td><td>${money.format(row.amount)}</td><td>${total ? Math.round((row.amount / total) * 100) : 0}%</td><td>${delta}</td></tr>`;
    })
    .join('') || '<tr><td colspan="4">No spending in this month.</td></tr>';

  $('insights').innerHTML = buildInsights(month, series).map((text) => `<li>${text}</li>`).join('');
}

function buildInsights(month, series) {
  const state = getState();
  const txs = transactionsForMonth(month);
  const income = sumTransactions(txs, 'income');
  const spending = sumTransactions(txs, 'expense');
  const byCat = spendingByCategory(month);
  const insights = [];

  if (byCat.length) {
    const top = byCat[0];
    const total = byCat.reduce((s, r) => s + r.amount, 0);
    insights.push(`<strong>${escapeHtml(categoryById(top.category).name)}</strong> is the biggest cost at ${money.format(top.amount)} — ${Math.round((top.amount / total) * 100)}% of everything spent.`);
  }
  const biggestTx = [...txs].filter((t) => t.type === 'expense').sort((a, b) => b.amount - a.amount)[0];
  if (biggestTx) {
    insights.push(`The single largest expense was <strong>${escapeHtml(biggestTx.description)}</strong> at ${money.format(biggestTx.amount)} on ${formatDate(biggestTx.date)}.`);
  }
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  insights.push(`Average daily spending was <strong>${money.format(spending / days)}</strong> across ${days} days.`);
  const prevMonth = previousMonth(month);
  const prevSpending = sumTransactions(transactionsForMonth(prevMonth), 'expense');
  if (prevSpending > 0) {
    const change = Math.round(((spending - prevSpending) / prevSpending) * 100);
    insights.push(change >= 0
      ? `Spending is <strong>${change}% higher</strong> than ${monthLabel(prevMonth)} (${money.format(prevSpending)}).`
      : `Spending is <strong>${Math.abs(change)}% lower</strong> than ${monthLabel(prevMonth)} (${money.format(prevSpending)}) — good progress.`);
  }
  const saved = income - spending;
  const avgSaved = series.reduce((s, m) => s + (m.income - m.spending), 0) / series.length;
  insights.push(saved >= 0
    ? `This month leaves <strong>${money.format(saved)}</strong> to save — the six-month average is ${money.format(avgSaved)} a month.`
    : `This month spent <strong>${money.format(-saved)}</strong> more than it earned. The budget page shows which categories ran over.`);
  const over = CATEGORIES.filter((c) => c.id !== 'income' && (byCat.find((r) => r.category === c.id)?.amount || 0) > (state.budgets[c.id] || 0));
  if (over.length) {
    insights.push(`<strong>${over.map((c) => escapeHtml(c.name)).join(', ')}</strong> ${over.length === 1 ? 'is' : 'are'} over budget this month.`);
  } else {
    insights.push('Every category is within its budget this month.');
  }
  return insights;
}

// ---------- month pickers, filters, footer ----------

$('dash-month').addEventListener('change', (e) => { shownMonth.dashboard = e.target.value; renderDashboard(); });
$('budget-month').addEventListener('change', (e) => { shownMonth.budgets = e.target.value; renderBudgets(); });
$('report-month').addEventListener('change', (e) => { shownMonth.reports = e.target.value; renderReports(); });

$('filter-month').addEventListener('change', (e) => { txFilter.month = e.target.value; renderTransactions(); });
$('filter-category').addEventListener('change', (e) => { txFilter.category = e.target.value; renderTransactions(); });
$('filter-type').addEventListener('change', (e) => { txFilter.type = e.target.value; renderTransactions(); });
$('filter-search').addEventListener('input', (e) => { txFilter.search = e.target.value; renderTransactions(); });

$('reset-data').addEventListener('click', () => {
  if (!window.confirm('Reset all data back to the sample household? Your own transactions, budgets and goals will be replaced.')) return;
  resetState();
  renderAll();
});

$('export-data').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'hearthbudget-data.json';
  a.click();
  URL.revokeObjectURL(url);
});

function renderAll() {
  renderDashboard();
  renderTransactions();
  renderBudgets();
  renderGoals();
  renderReports();
}

// ---------- boot ----------

loadState();
renderAll();
showView(currentView());
