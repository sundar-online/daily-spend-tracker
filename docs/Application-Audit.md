# SpendSmart — Complete Product Audit Report v3.0

> **Date:** July 2026 | **Auditor:** Senior Product Designer + Staff Engineer
> **Scope:** Full-stack audit — Architecture, Data Flow, UX, UI, Code Quality

---

## Table of Contents

1. Executive Summary
2. Current Architecture Overview
3. Firestore Data Schema
4. Critical Bugs (P0)
5. Data Flow Audit — Duplicate & Broken Flows
6. UX Problems
7. UI Problems
8. Information Architecture Issues
9. Component Inventory & Duplication
10. Feature Dependency Map
11. New User Flow Design
12. Refactoring Plan
13. Component Standardization Guide
14. Implementation Roadmap
15. Testing Checklist

---

## 1. Executive Summary

SpendSmart is a personal finance PWA built with React + Vite + Firebase. The core architecture is sound: Firebase Firestore, custom hooks for state, component decomposition into tab views. However, iterative feature additions over multiple sessions have created **4 critical data integrity bugs**, **3 major UX flows that silently fail**, and **15+ UI inconsistencies** that undermine the premium feel.

### Problem Summary Table

| Category | Count | Severity |
|---|---|---|
| Silent data loss / broken handlers | 3 | P0 Critical |
| Duplicate income entry points | 4 separate places | P0 Critical |
| Orphaned state not wired to single source of truth | 2 | P0 Critical |
| UX flow breakages (navigation loses context) | 4 | P1 High |
| Empty states without onboarding guidance | 6 pages | P1 High |
| UI inconsistencies (spacing, typography, cards) | 15+ | P2 Medium |
| Mobile navigation missing tabs | 3 tabs | P2 Medium |
| Missing Monthly Closing workflow | 1 | P2 Medium |

---

## 2. Current Architecture Overview

```
src/
|-- App.jsx                         Root router (screen: auth|setup|dashboard)
|                                    PROBLEM: BudgetSetup is a full-screen route break
|-- index.css                       ~1000 lines, design tokens + global styles
|                                    PROBLEM: No systematic variant classes, ad-hoc inline styles dominate
|-- pages/
|   |-- AuthScreen.jsx              Login/signup: self-contained, OK
|   |-- BudgetSetup.jsx             PROBLEM: Separate full-page route, not a modal/tab
|   |                                Breaks dashboard context when editing budget
|   `-- Dashboard.jsx               Main app shell (415 lines) - largely OK
|                                    PROBLEM: distIncome local state not driven by single source
|-- components/
|   |-- dashboard/
|   |   |-- DashboardOverview.jsx   758 lines: OVERGROWN, needs splitting
|   |   |-- TransactionsView.jsx    OK
|   |   |-- BudgetIncomeView.jsx    345 lines: TWO unrelated sections merged
|   |   |                            Problem: handleAddIncomeSource calls onEditBudget
|   |   |                            which navigates to BudgetSetup, changes IGNORED
|   |   |-- MoneyDistView.jsx       171 lines: distIncome orphaned input
|   |   |-- YearlyView.jsx          OK
|   |   `-- SettingsView.jsx        OK but savings balances seem misplaced
|   |-- creditCards/ (13 files)     OK architecture, separate hook
|   |-- layout/ (4 files)           OK
|   |   PROBLEM: MobileNav only has 4 tabs, missing Money Dist, Credit Cards, Yearly
|   `-- ui/
|       |-- StatCard.jsx            OK, but used inconsistently
|       |-- ProgressBar.jsx         OK
|       |-- ChartCard.jsx           OK
|       |-- EmptyState.jsx          PROBLEM: 4-line stub with no real content
|       `-- SectionHeading.jsx      OK
|-- hooks/
|   |-- useExpenseManager.js        Main state: OK architecture
|   |   PROBLEM: loadData() called after every mutation (costly)
|   |-- useDashboardData.js         351 lines of useMemo: well structured
|   |   PROBLEM: Income "expected" reads from budget.total, not budget.sources[]
|   |   which diverges when sources are added inline from BudgetIncomeView
|   |-- useCreditCards.js           Separate hook: clean but isolated from budget
|   `-- useYearlyAnalytics.js       OK
`-- utils/
    |-- firebaseStorage.js          627 lines: OK but recalculateAndPropagate
    |                                called on EVERY mutation (N+1 fetches)
    |-- creditCardStorage.js        462 lines: OK
    |-- incomeStorage.js            Only 25 lines: add/delete only (no update)
    |-- constants.js                OK
    |-- formatters.js               getCurrencySymbol only: OK
    |-- firebaseClient.js           Firebase init: OK
    `-- storage.js                  monthKey only: OK
```

---

## 3. Firestore Data Schema

```
users/{userId}/
|-- budgets/{monthKey}              "2026-07" format
|   |-- month: "2026-07"
|   |-- year: 2026
|   |-- total: 50000                base budget (sum of sources)
|   |-- budget: 50000               DUPLICATE of total (redundant field)
|   |-- sources: [{name, amount}]
|   |-- spent: 32000                computed by recalculateAndPropagate
|   |-- remaining: 18000            computed
|   |-- carryForwardFromPrevMonth: 5000
|   |-- carryForwardToNextMonth: 18000
|   |-- availableBudget: 55000      total + carry forward
|   `-- moneyDistribution:          NESTED in budget doc
|       |-- totalReceived: 50000    PROBLEM: orphaned, not synced with incomeEntries
|       `-- allocations: [...]
|-- expenses/{autoId}
|   |-- monthKey: "2026-07"
|   |-- amount, category, subCategory, date, note
|   `-- isRecurring, recurringId
|-- incomeEntries/{autoId}          Actual received income log
|   `-- source, amount, date, category
|-- customCategories/default        Single document
|-- recurringExpenses/{autoId}
|-- savingsGoals/{autoId}
|-- notes/{autoId}
|-- investments/{autoId}
|-- accounts/default                {Bank, Cash, Slice} balances
|-- cards/{autoId}                  Credit cards (separate collection)
|-- cardBills/{autoId}
|-- cardPayments/{autoId}
|-- cardTransactions/{autoId}
|-- emiHistory/{autoId}
`-- rewardHistory/{autoId}
```

### Schema Problems

| Field | Problem | Fix |
|---|---|---|
| budgets.budget | Exact duplicate of budgets.total | Remove one |
| budgets.moneyDistribution.totalReceived | Set by user input in MoneyDistView, NOT derived from actual incomeEntries | Derive from incomeEntries sum |
| No monthKey index on incomeEntries | Requires full-table scan + JS filter | Add month field, query by it |
| savingsGoals.emoji | Stores Lucide icon string name, never resolved to actual icon component | Standardize rendering |

---

## 4. Critical Bugs (P0)

### Bug #1 — handleAddIncomeSource silently discards data

**Location:** Dashboard.jsx lines 152-163 + BudgetIncomeView.jsx

**The Bug:**

In Dashboard.jsx:
```js
const handleAddIncomeSource = async () => {
  await onEditBudget({         // onEditBudget = () => setScreen("setup")
    ...data.budget,            // This is a NAVIGATION CALLBACK, not a save function
    sources: updatedSources,
    total: updatedTotal
  });
  showToast("Income goal source added!", "success");  // false success toast!
};
```

In App.jsx line 64:
```js
onEditBudget={() => setScreen("setup")}  // Only navigates! Arguments ignored.
```

**Impact:** User clicks "Add Income Goal Source" in the Budget tab, sees "Income goal source added!" success toast, but the data is NEVER saved to Firestore. Silent data loss.

**Fix:** Pass a proper `onSaveBudget` callback that calls `upsertBudget()` directly.

---

### Bug #2 — MoneyDistView distIncome is local state not derived from reality

**Location:** Dashboard.jsx lines 64, 95-101

Dashboard.jsx:
```js
const [distIncome, setDistIncome] = useState("");

useEffect(() => {
  if (data.budget?.moneyDistribution) {
    setDistIncome(String(data.budget.moneyDistribution.totalReceived || data.availableBudget || 0));
  } else {
    setDistIncome(String(data.availableBudget || 0));  // Falls back to budget.total
  }
}, [data.budget, data.availableBudget]);
```

MoneyDistView:
```jsx
<input
  type="number"
  value={distIncome}
  onChange={e => setDistIncome(e.target.value)}   // User can enter ANYTHING
  placeholder="Income Received Amount"
/>
```

**Impact:** If a user has logged Rs.45,000 via IncomeEntriesPanel but types Rs.50,000 here, allocations are computed against the wrong base. This defeats the "single source of truth" requirement.

**Fix:** Auto-populate from actualReceived (sum of incomeEntries). Remove the editable input. Show it as a read-only derived value.

---

### Bug #3 — loadData() called after every single mutation (N+1 Firestore reads)

**Location:** useExpenseManager.js — every action calls `await loadData(user.id)`

```js
const addExpense = async (expense) => {
  await insertExpense(user.id, expense, key);
  await loadData(user.id);  // Full re-fetch of ALL user data on every add!
};
```

loadData() calls fetchUserData() which makes 9 parallel Firestore queries. After insertExpense, insertExpense itself already calls recalculateAndPropagate() which runs another fetchUserData() internally.

**Impact:** Every expense add = 18 Firestore reads. On Spark plan, this burns quota fast.

**Fix:** Use optimistic updates for UI and only re-fetch the affected slice, OR use Firestore real-time listeners (onSnapshot).

---

## 5. Data Flow Audit

### Income — 4 Entry Points, No Single Truth

```
User Journey to enter income:

1. BudgetSetup.jsx
   -> budget.sources[] = [{name, amount}]    "Expected / Planned Income"
   -> Saved to: budgets/{monthKey}.sources

2. BudgetIncomeView.jsx -> "Monthly Income Goal" -> handleAddIncomeSource
   -> BROKEN (Bug #1) - Data never saved

3. IncomeEntriesPanel.jsx (inside BudgetIncomeView)
   -> incomeEntries collection entries        "Actual Received Income"
   -> Saved to: incomeEntries/{autoId}

4. MoneyDistView.jsx -> distIncome input
   -> Local state only, saved into:
      budgets/{monthKey}.moneyDistribution.totalReceived
   -> NOT derived from incomeEntries sum
```

Result: The app has no canonical answer to "how much did the user earn this month?"

### Budget — Computation Chain (Correct)

```
budget.total (from sources[])
  + budget.carryForwardFromPrevMonth
  = budget.availableBudget

budget.availableBudget
  - expenses.sum()
  = budget.remaining  (= next month's carryForwardFromPrevMonth)
```

This chain is correct but computed by recalculateAndPropagate() which re-fetches ALL data — expensive.

### Money Distribution — Broken Sync

```
User sets: moneyDistribution.totalReceived = 50000    (manual input)
Actual received: incomeEntries.sum() = 45000           (from real logs)

-> Allocations show percentages of 50000, not 45000
-> Discrepancy never surfaces to user
```

---

## 6. UX Problems

### P1 — Navigation Breaks When Editing Budget

Flow: User is on Budget tab -> clicks "Adjust Budget" -> full-screen BudgetSetup page replaces Dashboard -> user loses tab context, month selection, and scroll position. After saving, they land back at "dashboard" tab (useExpenseManager line 141: setScreen("dashboard")).

**Fix:** Replace BudgetSetup full-page route with an inline modal keeping user within the dashboard.

### P1 — MobileNav Missing 3 Tabs

Mobile users cannot navigate to:
- Money Distribution
- Credit Cards
- Yearly Overview

MobileNav only has: Dashboard, Transactions, Income, Settings

**Fix:** Convert mobile nav to a scrollable bottom nav with all tabs, or use a "More" menu pattern.

### P1 — Empty States Show Nothing

All tab views show blank content when no data exists for a new user:
- Dashboard: shows 0s and empty charts
- Transactions: empty list with no prompt to add first expense
- Budget: shows dial at 0% with no guidance
- Money Distribution: no onboarding copy

**Fix:** Rich empty state components with illustration, contextual CTA button, and step-by-step guidance.

### P1 — Month Setup Workflow Missing Closing Step

After the month ends, there is no workflow to:
- Review month performance
- Close the month
- Roll over remaining balance to next month
- Set goals for next month

Users just see the current month auto-initialized (via ensureMonthInitialized) with copied sources — silently.

**Fix:** Add a "Month Review & Close" modal that appears when navigating to a new month.

### P2 — Income Goal Sources Editor is Confusing

BudgetIncomeView has inline add/remove source functionality that DUPLICATES what BudgetSetup does, but is broken (Bug #1).

**Fix:** Remove the inline source editor from BudgetIncomeView. Single place for income goal: the Budget Setup modal.

### P2 — Savings Goals Hidden in Notes Drawer

Savings Goals are accessed via the Notes drawer, buried under a tab inside a sidebar panel. This is a high-value feature hidden away.

**Fix:** Move Savings Goals to a dedicated section in the Dashboard overview or Budget tab.

### P2 — Settings Contains Account Balances

Account balances (Bank/Cash/Slice) are in Settings under "Savings Balances". These are financial tracking values, not settings. They belong in Dashboard or a dedicated Accounts tab.

---

## 7. UI Problems

### P1 — DashboardOverview.jsx is 758 Lines

The main dashboard tab contains 4 stat cards, 2 area charts, 1 bar chart, 1 donut chart, expense insights, month-over-month comparison, recent transactions list, and quick actions — all in one file.

**Fix:** Split into: StatCardsRow, TrendCharts, FinancialInsights, RecentActivity, QuickActions.

### P1 — BudgetIncomeView Merges Two Unrelated Sections

"Expense Budget Tracking" (how much you've spent vs budget) and "Monthly Income Hub" (income tracking) are two different mental models crammed into one tab.

**Fix:** Either separate into two tabs or clearly section them visually with strong dividers and different card colors.

### P2 — Inline Styles Dominate

Every component uses style={{ ... }} with inline objects. No ability to apply global overrides. Repeated values across files (fontFamily: "var(--mono-family)" appears 40+ times). No hover/focus/active states possible via inline styles.

**Fix:** Extract a CSS class system. Keep inline styles only for dynamic values.

### P2 — CustomDropdown for Small Option Sets

In MoneyDistView, CustomDropdown picks from 8 items that could use a segmented control for common options with "Custom" as an outlier.

### P2 — StatCard Used Inconsistently

StatCard component exists in ui/StatCard.jsx but DashboardOverview uses its own inline card structures instead of reusing it.

### P2 — Dark Mode Toggle is a Raw Checkbox

```jsx
<input type="checkbox" checked={darkMode} ... />
```

No custom toggle styling. Looks like a browser default checkbox in a premium fintech app.

### P3 — Hardcoded "Version 2.4.2" in SettingsView

Will always be wrong unless manually updated.

---

## 8. Information Architecture Issues

### Current Tab Structure (Sidebar)

- Dashboard
- Transactions
- Budget & Income    <- Confusingly combines budget tracking + income
- Money Dist.        <- Abbreviation; separate from Budget which is confusing
- Credit Cards
- Yearly Overview
- Settings

### Proposed Tab Structure

- Overview           <- Dashboard summary (formerly "Dashboard")
- Transactions       <- Unchanged
- Income & Budget    <- Renamed: income setup + budget tracking
- Money Plan         <- Renamed: money distribution/allocation planner
- Credit Cards       <- Unchanged
- Yearly             <- Unchanged
- Settings           <- Unchanged

### Current Monthly Workflow (What User Must Do)

Month Start:
1. BudgetSetup (full-page) -> Enter income sources -> Save
2. Dashboard -> Budget tab -> "Monthly Income Goal" -> Add sources AGAIN (broken!)
3. Dashboard -> Money Dist -> Re-enter income AGAIN -> Add allocations
4. Dashboard -> Budget tab -> IncomeEntriesPanel -> Log actual received income

Month Middle:
5. Dashboard -> Add expenses manually or via recurring
6. Notes drawer -> Savings goals (hidden!)

Month End:
- No closing workflow. Just moves to next month automatically.

### Proposed Monthly Workflow

Month Start:
1. Income Setup: Enter income sources ONCE (inline modal, not full-page route)
2. System auto-populates: MoneyDist income base, budget total, all derived values

Month Middle:
3. Log actual income received (IncomeEntriesPanel)
4. Log expenses (existing)
5. View sync'd Money Distribution chart (no manual re-entry)

Month End:
6. Month Review modal: performance summary, surplus/deficit, roll-over decision
7. Confirm next month setup (carry forward yes/no, adjust sources?)

---

## 9. Component Inventory & Duplication

### Reusable Components (Good)

| Component | Usage Count | Notes |
|---|---|---|
| CustomDropdown | 8+ places | Well abstracted |
| StatCard | 3 places | Under-used; many inline card recreations |
| ProgressBar | 4 places | Good |
| SectionHeading | Every tab | Good |
| EmptyState | 3 places | Too generic, needs variants |
| ChartCard | 2 places | Good |

### Duplicated Patterns (Bad)

| Pattern | Duplicated In | Fix |
|---|---|---|
| Circular SVG progress dial | BudgetIncomeView + DashboardOverview | Extract CircularProgress component |
| Income source list with add/delete | BudgetSetup + BudgetIncomeView | One IncomeSources component |
| Card with label + mono value | 20+ inline div blocks | Use StatCard everywhere |
| CATEGORY_COLORS constant | DashboardOverview + MoneyDistView + useDashboardData | Move to constants.js |

---

## 10. Feature Dependency Map

```
Budget Total
  |-- Derived from: budget.sources[]
  |-- Used by: availableBudget, remaining, usedPct
  |-- Used by: MoneyDistView (base for allocations)
  |-- Used by: YearlyAnalytics
  `-- Used by: Dashboard stat cards

Actual Income (incomeEntries)
  |-- Derived from: incomeEntries collection (sum by month)
  |-- Used by: BudgetIncomeView income hub
  |-- Should drive: MoneyDistView totalReceived (currently does NOT)
  `-- Used by: comparisonStats, incomeStreak

Expenses
  |-- Stored in: expenses collection (with monthKey)
  |-- Used by: totalSpent, categoryPieData, dailyTrendData
  |-- Used by: TransactionsView
  `-- Used by: recalculateAndPropagate -> remaining

Credit Cards (fully independent)
  |-- Own Firestore collections: cards, cardBills, cardPayments, emiHistory, rewardHistory
  |-- Own hook: useCreditCards
  `-- NOT integrated with budget (credit card spend not in budget view)
```

### Missing Integration: Credit Cards <-> Budget

When a user pays a credit card bill, there is no corresponding expense logged in the main budget tracker. Credit card spending is tracked separately and never appears in the main expense breakdown. The "total spent" on the dashboard is ONLY cash/debit spending.

---

## 11. New User Flow Design

### Onboarding Flow (First Visit)

```
AuthScreen
  -> Login/Signup
  -> Auto-initialize current month
  -> IF no budget data: Show "Welcome to SpendSmart" onboarding modal
    -> Step 1: Enter income sources (inline, not full-page)
    -> Step 2: Set up Money Distribution (allocations)
    -> Step 3: Add first expense OR dismiss
  -> Dashboard (Overview tab)
```

### Monthly Setup Flow (Returning User, New Month)

```
Dashboard (month navigated to new month)
  -> "Setup {Month} Budget" banner shown
  -> Click -> Income Setup modal:
    -> Sources pre-filled from previous month
    -> User adjusts amounts
    -> Save -> System derives all values automatically
  -> MoneyDistribution auto-populated from income
  -> Dashboard shows updated state
```

### Daily Expense Flow

```
Dashboard (any tab)
  -> FAB (+) -> Add Expense modal
  -> Category, amount, date
  -> Budget remaining updates instantly (optimistic)
```

### Monthly Closing Flow (End of Month)

```
Dashboard (new month detected)
  -> "Month Review" notification banner
  -> Click -> Review modal:
    -> Previous month: income vs spent vs saved
    -> Surplus/deficit shown
    -> Carry-forward confirmed (auto)
  -> Next month setup begins
```

---

## 12. Refactoring Plan

### Phase 1: Fix P0 Bugs

**1.1 — Fix handleAddIncomeSource (Bug #1)**
- Add `onSaveBudget` prop to Dashboard and pass `saveBudget` from `useExpenseManager`
- In `handleAddIncomeSource`, call `await onSaveBudget(updatedBudget)` instead of `await onEditBudget(...)`
- Remove `onEditBudget` from `BudgetIncomeView` props (not needed for source editing)

**1.2 — Fix MoneyDistView income (Bug #2)**
- Remove `distIncome` local state from Dashboard.jsx
- In `MoneyDistView`, replace editable income input with read-only display: `actualReceived`
- `totalReceived` in the saved distribution always equals `actualReceived`

**1.3 — Reduce Firestore reads (Bug #3)**
- Use optimistic state updates in `useExpenseManager`
- Only call `loadData()` for operations that need server confirmation
- Consider switching to `onSnapshot` listeners for real-time sync

### Phase 2: Fix P1 UX Issues

**2.1 — Convert BudgetSetup from full-page route to inline modal**
- Create `BudgetSetupModal.jsx` component
- Used from: Dashboard header "Edit Budget" button
- Used from: Onboarding first-time setup
- App.jsx removes `screen === "setup"` routing; always stays in `screen === "dashboard"`

**2.2 — Fix MobileNav tabs**
- Add Money Distribution and Credit Cards to mobile bottom nav
- Use a scrollable nav or implement a "More" overflow pattern

**2.3 — Enrich Empty States**
- Create EmptyState variants with illustration SVG, CTA button, descriptive copy
- Apply to: Transactions, Budget, Money Distribution, Savings, Yearly

**2.4 — Add Month Review Flow**
- Create `MonthReviewModal.jsx`
- Trigger when: user navigates to a new month for the first time
- Content: Previous month summary + carry-forward confirmation + new month setup

### Phase 3: Architecture Cleanup

**3.1 — Single Income Source of Truth**
- budget.sources[] = planned income (the "goal")
- incomeEntries = actual received income (the "reality")
- distIncome = always derived from actualReceived (sum of incomeEntries), never editable

**3.2 — Remove Duplicate budget.budget Field**
- Only keep budget.total in Firestore
- Update fetchUserData mapping to ignore b.budget fallback

**3.3 — Split BudgetIncomeView**
- "Expense Budget Tracking" stays in budget tab as top section
- "Monthly Income Hub" becomes the bottom section
- Remove inline income goal source editor (point to BudgetSetupModal instead)

**3.4 — Move CATEGORY_COLORS to constants.js**
- Currently duplicated in 3 files
- Single import from constants

**3.5 — Create IncomeSources shared component**
- Used by BudgetSetupModal + BudgetIncomeView
- Props: sources[], onAdd, onDelete, readOnly

### Phase 4: UI Standardization

**4.1 — CSS Class System**
- Move all repeated inline styles to CSS classes in index.css
- Keep inline styles only for dynamic values (colors, percentages)
- Add .btn-primary, .btn-secondary, .btn-danger, .btn-ghost variants
- Add .card-elevated, .card-flat variants

**4.2 — Toggle Component**
- Replace raw input[type=checkbox] with a Toggle component
- Used in: SettingsView dark mode, notifications

**4.3 — Split DashboardOverview.jsx**
- Extract: StatCardsRow, SpendingCharts, FinancialInsights, RecentTransactions, QuickActionBar

**4.4 — Move Account Balances**
- Move Bank/Cash/Slice editor to Dashboard Overview or a new Accounts section
- Remove from Settings

### Phase 5: Feature Enhancements

**5.1 — Single Income Truth**
- Remove distIncome editable input from MoneyDistView

**5.2 — Credit Cards + Budget Integration**
- Bill payments optionally create expense entries in the main tracker

**5.3 — Month Review & Close Modal**

**5.4 — Savings Goals Visibility**
- Move from Notes drawer to main Dashboard or Budget tab

---

## 13. Component Standardization Guide

### Button Variants

```css
.btn           { /* base: padding, border-radius, font */ }
.btn-primary   { background: var(--primary-gradient); color: #FFFFFF; }
.btn-secondary { background: var(--input-bg); border: 1px solid var(--card-border); }
.btn-danger    { background: var(--danger); color: #FFFFFF; }
.btn-ghost     { background: transparent; color: var(--text-secondary); }
.btn-sm        { padding: 6px 14px; font-size: 12px; }
.btn-lg        { padding: 14px 28px; font-size: 16px; }
```

### Card Variants

```css
.card          { /* base: bg, border, border-radius, padding */ }
.card-elevated { box-shadow: 0 8px 32px rgba(0,0,0,0.12); }
.card-danger   { border-color: var(--danger); background: rgba(239,68,68,0.04); }
.card-success  { border-color: var(--success); background: rgba(16,185,129,0.04); }
```

### Typography Scale

```css
.text-hero     { font-size: 32px; font-weight: 900; }
.text-title    { font-size: 24px; font-weight: 800; }
.text-heading  { font-size: 18px; font-weight: 700; }
.text-body     { font-size: 14px; font-weight: 400; }
.text-label    { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; }
.text-caption  { font-size: 11px; font-weight: 500; }
.text-mono     { font-family: var(--mono-family); }
```

### EmptyState Component Proposed Signature

```jsx
<EmptyState
  icon={<LuWallet size={40} />}
  title="No expenses yet"
  description="Start by adding your first expense to track where your money goes."
  action={{ label: "Add Expense", onClick: () => {} }}
/>
```

---

## 14. Implementation Roadmap

### Sprint 1 — Critical Bug Fixes

- [ ] Fix Bug #1: handleAddIncomeSource -> proper save via onSaveBudget
- [ ] Fix Bug #2: distIncome -> derived from actualReceived, read-only
- [ ] Add onSaveBudget prop chain through App -> Dashboard -> BudgetIncomeView
- [ ] Remove broken onEditBudget usage from income source editor

### Sprint 2 — UX Flow Fixes

- [ ] Convert BudgetSetup to BudgetSetupModal (keep full-page as onboarding fallback)
- [ ] Add Money Distribution + Credit Cards to MobileNav
- [ ] Enrich 6 empty states with illustrations + CTAs
- [ ] Add MonthReviewModal skeleton

### Sprint 3 — Architecture Cleanup

- [ ] Move CATEGORY_COLORS to constants.js
- [ ] Remove budget.budget duplicate field from upsertBudget
- [ ] Extract IncomeSources shared component
- [ ] Implement optimistic updates in useExpenseManager for addExpense/deleteExpense

### Sprint 4 — UI Standardization

- [ ] Add CSS button/card/typography class system to index.css
- [ ] Replace raw checkbox with Toggle component in SettingsView
- [ ] Split DashboardOverview.jsx (758 lines -> 5 sub-components)
- [ ] Apply StatCard consistently everywhere
- [ ] Harden EmptyState with props for icon, title, description, action

### Sprint 5 — Feature Enhancements

- [ ] Single Income Truth: remove distIncome editable input from MoneyDistView
- [ ] Credit Cards <-> Budget integration: bill payments create expense entries
- [ ] Month Review & Close modal
- [ ] Savings Goals moved to main Dashboard from Notes drawer

---

## 15. Testing Checklist

### Data Integrity

- [ ] Add income source in BudgetIncomeView -> verify Firestore budgets doc updated
- [ ] Add income entry in IncomeEntriesPanel -> verify MoneyDist totalReceived reflects it
- [ ] Add expense -> verify budget.remaining updates correctly
- [ ] Navigate to new month -> verify carry-forward propagated correctly
- [ ] Delete expense -> verify budget.remaining recalculated

### UX Flows

- [ ] First-time user: sees onboarding, not blank screens
- [ ] Click "Edit Budget" -> stays within dashboard (no full-page break)
- [ ] Mobile: can navigate to Money Dist, Credit Cards, Yearly
- [ ] Add expense from mobile FAB -> success toast shown
- [ ] Month-end: Month Review modal appears on month transition

### UI Quality

- [ ] All buttons have consistent hover/focus states
- [ ] All empty states show guidance, not blank areas
- [ ] Dark mode: all text readable, no contrast failures
- [ ] Light mode: no invisible/low-contrast elements
- [ ] Responsive: all tabs usable on 375px (iPhone SE)
- [ ] Dropdowns never clip behind parent containers

### Business Logic

- [ ] availableBudget = budget.total + carryForwardFromPrevMonth (correct)
- [ ] incomeGoalPct = actualReceived / expectedIncome x 100 (correct)
- [ ] MoneyDist remaining = actualReceived - totalAllocated (not budget.total - totalAllocated)
- [ ] Credit card utilization = outstandingBalance / creditLimit x 100 (correct)
- [ ] Savings rate = (actualReceived - totalSpent) / actualReceived x 100 (correct)

---

*End of Audit — v3.0 Refactor Plan*
