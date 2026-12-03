# SADAFCO Loyalty 2027 — Loyalty Management & Sales Acceleration (Prototype)

Interactive, single-file HTML prototype of the SADAFCO Loyalty Program 2027 back-office console. Powered by WINIT.

**Open it:** `index.html` (works offline in any modern browser; no server or backend needed).

## What's inside
- Customer Performance list (landing), Customer Monthly Scorecard with 12-month and previous/next customer navigation
- All SKU (20%) and Focused SKU (80%) achievement, SKU group drill-down, invoice-level traceability and reconciliation
- Annual matrix, Focused SKU, Region & Depot, Tier analytics, Program Overview
- Smart Insights, "Ask Loyalty Insights" rule-based filters, Opportunity engine, What-If simulator, Action Center (simulated follow-ups)
- Rewards & Wallet, Reward Approval (maker-checker), Redemptions, Program Configuration, Customer Assignment, Target import with validation, Data Sync, Month-End Closure, Audit
- 4 demo scenarios (reporting dates 2026-12-03, 2027-01-23, 2027-02-01, 2027-03-20) and a configurable Calculation Policy

## Data
- Planning data (customers, tiers, monthly loyalty targets, baselines, wallets, Q1 Focused SKU case targets) is extracted from the *Sadafco 2027 Loyalty Calculator* workbook.
- Sales transactions are **simulated** (deterministic). Region mapping, sales team and non-focused SKUs are demonstration values.
- Unconfirmed business rules are demonstration assumptions — see the in-app *Calculation policy* and *Data & assumptions* panels.

## Rebuild
```
cd source && node build.js ../index.html
```
`docs/SADAFCO-2027-Prototype-Prompt.txt` holds the full product brief the prototype was built from.
