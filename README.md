# makefun-best-household-budget-site-20261126-1457

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/eleanor-alt/makefun-best-household-budget-site-20261126-1457/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/eleanor-alt/makefun-best-household-budget-site-20261126-1457/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

HearthBudget — a household budget planner that runs entirely in your browser: track income and spending, set a monthly budget per category, save toward goals, and see six months of reports. Sample data for the Rivera household is preloaded so every feature can be explored; your own entries are saved in the browser's local storage and never leave the device.

## Run it

```sh
python3 -m http.server 8080 --directory app
```

Then open http://localhost:8080 — the dashboard, transactions, budgets, goals and reports are linked in the top navigation and work on desktop and on a phone.

## How it is built

- `app/index.html` — the five sections (dashboard, transactions, budgets, goals, reports), reached by hash links.
- `app/style.css` — the whole look: warm cream and deep pine, one stylesheet, no web fonts.
- `app/data.js` — categories and the preloaded sample household (June–November 2026).
- `app/store.js` — state, localStorage persistence, and money/date helpers.
- `app/charts.js` — dependency-free SVG charts: a spending donut and an income-vs-spending bar chart, plus budget bars.
- `app/app.js` — routing and every control: adding and deleting transactions, filtering, editing budgets, adding funds to goals.
- `main.ts` — the make.fun hand-in program: copies `app/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored library.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=mfztwn6d&utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
