// HearthBudget charts: small, dependency-free SVG builders. Every chart is
// drawn from the numbers passed in — no images, no network, no library.

import { money0 } from './store.js';

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Donut chart of spending by category.
 * segments: [{ name, amount, color }] — largest first.
 * Returns an SVG string with a hole in the middle showing the total.
 */
export function donutChart(segments, size = 220) {
  const total = segments.reduce((sum, s) => sum + s.amount, 0);
  if (!segments.length || total <= 0) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="No spending in this month"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 14}" fill="none" stroke="#e4ddd0" stroke-width="34"/><text x="50%" y="50%" text-anchor="middle" font-size="15" fill="#6b7a72">No spending</text></svg>`;
  }
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 16;
  const thickness = 34;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const rings = segments
    .map((seg) => {
      const frac = seg.amount / total;
      const len = Math.max(frac * circumference - 2, 0.5);
      const dash = `${len} ${circumference - len}`;
      const circle = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${seg.color}" stroke-width="${thickness}" stroke-dasharray="${dash}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"><title>${escapeXml(seg.name)}: ${money0(seg.amount)}</title></circle>`;
      offset += frac * circumference;
      return circle;
    })
    .join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Donut chart of spending by category, total ${money0(total)}">${rings}<text x="50%" y="47%" text-anchor="middle" font-size="13" fill="#6b7a72">Total spent</text><text x="50%" y="58%" text-anchor="middle" font-size="20" font-weight="700" fill="#14382b">${money0(total)}</text></svg>`;
}

/**
 * Grouped bar chart: income vs spending for a list of months.
 * months: [{ label, income, spending }] — oldest first.
 * Returns an SVG string sized to its container's width via viewBox.
 */
export function trendChart(months, width = 640, height = 280) {
  const padLeft = 58;
  const padBottom = 30;
  const padTop = 14;
  const plotW = width - padLeft - 16;
  const plotH = height - padTop - padBottom;
  const max = Math.max(1, ...months.flatMap((m) => [m.income, m.spending]));
  const niceMax = Math.ceil(max / 1000) * 1000;
  const y = (v) => padTop + plotH - (v / niceMax) * plotH;

  const gridlines = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const gy = padTop + plotH * (1 - f);
      const label = money0(niceMax * f);
      return `<line x1="${padLeft}" y1="${gy}" x2="${width - 16}" y2="${gy}" stroke="#e4ddd0" stroke-width="1"/><text x="${padLeft - 8}" y="${gy + 4}" text-anchor="end" font-size="11" fill="#6b7a72">${label}</text>`;
    })
    .join('');

  const slot = plotW / months.length;
  const barW = Math.min(30, slot * 0.3);
  const bars = months
    .map((m, i) => {
      const x = padLeft + slot * i + slot / 2;
      const incomeH = (m.income / niceMax) * plotH;
      const spendH = (m.spending / niceMax) * plotH;
      const saved = m.income - m.spending;
      return `<g>
        <rect x="${(x - barW - 3).toFixed(1)}" y="${y(m.income).toFixed(1)}" width="${barW}" height="${incomeH.toFixed(1)}" rx="3" fill="#5b8a6e"><title>${escapeXml(m.label)} income: ${money0(m.income)}</title></rect>
        <rect x="${(x + 3).toFixed(1)}" y="${y(m.spending).toFixed(1)}" width="${barW}" height="${spendH.toFixed(1)}" rx="3" fill="#e0654a"><title>${escapeXml(m.label)} spending: ${money0(m.spending)}</title></rect>
        <text x="${x.toFixed(1)}" y="${height - 12}" text-anchor="middle" font-size="12" fill="#22302a">${escapeXml(m.label)}</text>
        <text x="${x.toFixed(1)}" y="${height - 26}" text-anchor="middle" font-size="11" font-weight="700" fill="${saved >= 0 ? '#5b8a6e' : '#b94a33'}">${saved >= 0 ? '+' : '−'}${money0(Math.abs(saved)).replace('$', '')}</text>
      </g>`;
    })
    .join('');

  return `<svg width="100%" viewBox="0 0 ${width} ${height}" role="img" aria-label="Bar chart of income versus spending for the last six months">${gridlines}${bars}
    <g font-size="12" fill="#22302a"><rect x="${padLeft}" y="2" width="12" height="12" rx="3" fill="#5b8a6e"/><text x="${padLeft + 17}" y="12">Income</text><rect x="${padLeft + 90}" y="2" width="12" height="12" rx="3" fill="#e0654a"/><text x="${padLeft + 107}" y="12">Spending</text></g>
  </svg>`;
}

/**
 * Just the horizontal bar track (spent vs limit), for compact rows such as
 * the budget editor, where the label and status already live elsewhere.
 */
export function miniBar(spent, limit) {
  const pct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const over = spent > limit;
  const near = !over && limit > 0 && spent / limit >= 0.8;
  const cls = over ? 'over' : near ? 'amber' : '';
  return `<div class="bar-track"><div class="bar-fill ${cls}" style="width:${pct.toFixed(1)}%"></div></div>`;
}

/**
 * A single horizontal budget bar (spent vs limit), as HTML.
 * Returns the row's markup; the caller wraps rows in a container.
 */
export function budgetBarRow(name, spent, limit, spentLabel) {
  const pct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const over = spent > limit;
  const near = !over && limit > 0 && spent / limit >= 0.8;
  const cls = over ? 'over' : near ? 'amber' : '';
  const status = over
    ? `<p class="bb-status over">${money0(spent - limit)} over budget</p>`
    : near
      ? `<p class="bb-status near">${money0(limit - spent)} left — nearly at the limit</p>`
      : `<p class="bb-status">${money0(limit - spent)} left this month</p>`;
  return `<div class="budget-bar-row">
    <div class="bb-head"><span class="bb-name">${escapeXml(name)}</span><span class="bb-figures"><strong>${spentLabel}</strong> of ${money0(limit)}</span></div>
    <div class="bar-track"><div class="bar-fill ${cls}" style="width:${pct.toFixed(1)}%"></div></div>
    ${status}
  </div>`;
}
