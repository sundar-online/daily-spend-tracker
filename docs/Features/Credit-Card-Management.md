# Credit Card Management — Feature Documentation

## Purpose

The Credit Card Management module extends SpendSmart to provide premium-grade personal credit card tracking. It lets users manage one or multiple credit cards, stay on top of bills, payment due dates, utilization, rewards, cashback, and EMIs — exactly like a banking super-app. Every credit card expense logged in the main expense system is automatically reflected here.

---

## User Flow

```
User logs in
  └─► Navigates to "Credit Cards" (sidebar, below Money Distribution)
      ├─► Views Dashboard Cards (6 KPI cards)
      ├─► Views Credit Card List (all cards with quick-actions)
      │     ├─► View Card Detail (bills, transactions, EMIs, analytics)
      │     ├─► Pay Bill → opens Payment Modal
      │     ├─► Edit Card details
      │     └─► Delete Card
      ├─► Adds New Card (full form)
      └─► Smart Insights / Reminders panel
```

When adding an **Expense** via the existing AddExpenseModal:
```
User selects payment method → "Credit Card"
  └─► Prompted: which card?
      └─► Outstanding + Utilization + Monthly Bill auto-updated
```

---

## Architecture

### Layer Diagram

```
App.jsx (root)
  └─► useExpenseManager.js            ← integrates useCreditCards actions
        └─► creditCardStorage.js      ← all Firestore CRUD for credit cards
  └─► Dashboard.jsx
        └─► AppSidebar.jsx            ← adds "credit_cards" nav item (below money_dist)
        └─► MobileNav.jsx             ← adds credit_cards tab
        └─► CreditCardView.jsx        ← new top-level tab view
              ├─► CreditCardDashboard.jsx     (6 KPI stat cards)
              ├─► CreditCardList.jsx          (visual card grid)
              ├─► CreditCardDetail.jsx        (single card full view)
              ├─► AddCreditCardModal.jsx      (add/edit form)
              ├─► PayBillModal.jsx            (payment form)
              ├─► CreditCardInsights.jsx      (insights + reminders)
              ├─► CreditCardAnalytics.jsx     (charts)
              ├─► RewardTracker.jsx           (points/cashback/miles)
              └─► EmiManager.jsx              (EMI list)
hooks/
  └─► useCreditCards.js               ← loads card data, computes derived metrics
utils/
  └─► creditCardStorage.js            ← Firestore operations
```

---

## Database Design — Firestore Collections

All collections live under `users/{userId}/` following the existing pattern.

### `cards` — Card Master Data

```
users/{userId}/cards/{cardId}
  bankName          : string        e.g. "HDFC"
  cardName          : string        e.g. "Millennia Credit Card"
  last4             : string        e.g. "4242" (never store full number)
  creditLimit       : number        e.g. 250000
  billingDate       : number        Day of month billing cycle closes (1–31)
  dueDate           : number        Day of month payment is due (1–31)
  interestRate      : number        Annual interest % e.g. 36
  minDuePct         : number        Minimum due % e.g. 5
  annualFee         : number
  joiningFee        : number
  rewardProgram     : string        e.g. "Millennia Cashback"
  cashbackPct       : number        e.g. 1.5
  network           : string        "Visa" | "Mastercard" | "RuPay" | "Amex"
  cardColor         : string        hex color for card visual
  notes             : string
  status            : string        "active" | "frozen"
  outstandingBalance: number        current running balance
  rewardPoints      : number        accumulated points
  cashbackEarned    : number        total cashback ₹
  createdAt         : Timestamp
  updatedAt         : Timestamp
```

### `cardBills` — Monthly Bills

```
users/{userId}/cardBills/{billId}
  cardId            : string        reference to cards/{cardId}
  billMonth         : string        e.g. "2026-07"
  totalSpend        : number        total charged this cycle
  previousBalance   : number        carried over from last bill
  minDue            : number        minimum payment required
  outstandingAmount : number        total owed
  interestCharges   : number
  fees              : number
  dueDate           : string        ISO date
  paymentStatus     : string        "pending" | "paid" | "overdue"
  generatedAt       : Timestamp
  paidAt            : Timestamp | null
```

### `cardPayments` — Payment History

```
users/{userId}/cardPayments/{paymentId}
  cardId            : string
  billId            : string | null
  amount            : number
  paymentDate       : string        ISO date
  paymentSource     : string        "Bank" | "Cash" | "UPI"
  reference         : string        optional UTR / ref number
  note              : string
  createdAt         : Timestamp
```

### `cardTransactions` — Linked Expenses

```
users/{userId}/cardTransactions/{txnId}
  cardId            : string
  expenseId         : string        reference to expenses/{expenseId}
  amount            : number
  merchantName      : string
  category          : string
  date              : string        ISO date
  billMonth         : string        "YYYY-MM"
  cashbackEarned    : number        computed from cashbackPct
  pointsEarned      : number
  isEmi             : boolean
  emiId             : string | null
  createdAt         : Timestamp
```

### `emiHistory` — EMI Records

```
users/{userId}/emiHistory/{emiId}
  cardId            : string
  purchaseName      : string
  totalAmount       : number
  emiAmount         : number        per month
  months            : number        total tenure
  interestRate      : number
  paidMonths        : number
  startDate         : string        ISO date
  completionDate    : string        ISO date (computed)
  isActive          : boolean
  createdAt         : Timestamp
```

### `rewardHistory` — Redemption Log

```
users/{userId}/rewardHistory/{rewardId}
  cardId            : string
  type              : string        "points" | "cashback" | "miles"
  amount            : number        points or ₹ value
  description       : string
  redeemedAt        : string        ISO date
  createdAt         : Timestamp
```

---

## Component Structure

```
src/
  components/
    creditCards/
      CreditCardView.jsx
      CreditCardDashboard.jsx
      CreditCardList.jsx
      CreditCardItem.jsx
      CreditCardDetail.jsx
      AddCreditCardModal.jsx
      PayBillModal.jsx
      AddEmiModal.jsx
      UtilizationGauge.jsx
      CreditCardInsights.jsx
      CreditCardAnalytics.jsx
      RewardTracker.jsx
      EmiManager.jsx
  hooks/
    useCreditCards.js
  utils/
    creditCardStorage.js
```

---

## UI Layout

### Dashboard KPI Cards (6-column responsive grid)

| Card | Metric | Accent |
|------|--------|--------|
| Total Credit Limit | ₹2,50,000 | Indigo (primary) |
| Outstanding Balance | ₹42,500 | Red (danger) |
| Available Credit | ₹2,07,500 | Green (success) |
| Average Utilization | 17% | Orange (warning) |
| Upcoming Due | 3 Days | Indigo (primary) |
| Total Cashback Earned | ₹3,280 | Gold (#D4AF37) |

### Credit Card Visual

Each card renders as a realistic landscape card (85:54 ratio) with:
- Animated gradient background (bank-specific color)
- Card network logo (top right)
- Masked number: `•••• •••• •••• 4242`
- Card name + bank name + expiry placeholder
- Utilization progress bar
- Quick action buttons below

### Utilization Gauge Colors

| Range | Label | Color |
|-------|-------|-------|
| 0–30% | Excellent | `#22C55E` |
| 31–50% | Good | `#85BB65` |
| 51–75% | Medium | `#F97316` |
| >75% | High Risk | `#EF4444` |

---

## Transaction Linking

When expense added with `paymentMethod: "Credit Card"` and `cardId`:

1. `insertExpense()` stores expense with `paymentMethod` + `cardId` fields.
2. `insertCreditCardTransaction()` creates a `cardTransactions` record.
3. `updateCardOutstanding()` increments `outstandingBalance` on the card doc.
4. Cashback auto-computed: `cashback = amount × (cashbackPct / 100)`.
5. Monthly bill updated via `upsertCardBill()`.

---

## Edge Cases

| Scenario | Handling |
|----------|----------|
| Card deleted with active EMIs | Soft-delete: mark `status: "frozen"`, keep history |
| Payment exceeds outstanding | Cap at outstanding, show warning toast |
| Billing date > 28 | Use last day of month for short months |
| No cards added | Render `EmptyState` with CTA to add first card |
| Zero credit limit | Show form validation error (limit must be > 0) |
| Overdue bill | Auto-flag bills past due date with `status: "overdue"` |
| Frozen card | Cannot add new transactions; shown with visual indicator |

---

## Testing Checklist

- [ ] Add card → appears in list, dashboard KPIs update
- [ ] Edit card → changes reflected in list and detail
- [ ] Delete card → removed from list, history preserved
- [ ] Add expense with credit card → outstanding + bill update
- [ ] Pay bill fully → outstanding → 0, interest saved computed
- [ ] Pay bill partially → outstanding reduces, min due status shows
- [ ] EMI created → shows in EMI manager with correct completion date
- [ ] Utilization gauge renders correct color zone per range
- [ ] Dark mode → all components respect CSS variable tokens
- [ ] Mobile responsive → card grid wraps, modals scroll
- [ ] Frozen card → cannot add new transactions

---

## Future Improvements

1. **Autopay Detection** — flag if autopay is enabled.
2. **Statement Import** — CSV/PDF parsing of bank statements.
3. **Credit Score Estimator** — based on utilization + payment discipline.
4. **Balance Transfer Tracking** — between cards.
5. **Push Notifications** — browser notifications for due dates.
6. **Card Benefits ROI** — annual fee vs cashback calculator.
7. **Spend Alerts** — notify when card crosses spending threshold.

