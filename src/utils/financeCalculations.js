import {
    MONTHS,
    DEFAULT_CATS,
    DEFAULT_INCOME_CATS,
    ACCOUNT_TYPES,
} from "./constants";
import { monthKey } from "./storage";

const KNOWN_TX_TYPES = new Set([
    "expense",
    "income",
    "savings_contribution",
    "investment_contribution",
    "transfer",
    "refund",
    "debt_repayment",
    "interest",
    "dividend",
]);

const NON_EXPENSE_TYPES = new Set([
    "savings_contribution",
    "investment_contribution",
    "transfer",
    "debt_repayment",
    "income",
    "interest",
    "dividend",
]);

const ACCOUNT_KIND_MAP = Object.fromEntries(
    ACCOUNT_TYPES.map((t) => [t.id, t.kind])
);

/**
 * Generate a collision-resistant local UUID for transactions and reconciliation items.
 */
export function generateStableId(prefix = "tx") {
    if (typeof globalThis !== "undefined" && globalThis.crypto?.randomUUID) {
        return globalThis.crypto.randomUUID();
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Derive "YYYY-MM" from a date string ("YYYY-MM-DD" or "YYYY-MM"),
 * falling back to monthKey(fallbackMonth, fallbackYear) when absent/invalid.
 */
export function deriveMonthKeyFromDate(dateStr, fallbackMonth, fallbackYear) {
    if (typeof dateStr === "string") {
        const match = dateStr.trim().match(/^(\d{4})-(\d{2})/);
        if (match) {
            const year = parseInt(match[1], 10);
            const month1Based = parseInt(match[2], 10);
            if (year >= 1900 && month1Based >= 1 && month1Based <= 12) {
                return `${match[1]}-${match[2]}`;
            }
        }
    }
    if (typeof fallbackMonth === "number" && typeof fallbackYear === "number") {
        return monthKey(fallbackMonth, fallbackYear);
    }
    const now = new Date();
    return monthKey(now.getMonth(), now.getFullYear());
}

/**
 * Return the previous month key ("YYYY-MM") for a given "YYYY-MM" key.
 */
export function getPrevMonthKey(key) {
    const [yStr, mStr] = String(key).split("-");
    const y = parseInt(yStr, 10);
    const m = parseInt(mStr, 10) - 1;
    if (m === 0) return monthKey(11, y - 1);
    return monthKey(m - 1, y);
}

/**
 * Return the next month key ("YYYY-MM") for a given "YYYY-MM" key.
 */
export function getNextMonthKey(key) {
    const [yStr, mStr] = String(key).split("-");
    const y = parseInt(yStr, 10);
    const m = parseInt(mStr, 10) - 1;
    if (m === 11) return monthKey(0, y + 1);
    return monthKey(m + 1, y);
}

/**
 * Normalize transaction type cleanly across legacy and Phase-2 typed records.
 */
export function normalizeTransactionType(entry) {
    if (!entry) return "expense";
    if (entry.type && KNOWN_TX_TYPES.has(entry.type)) {
        return entry.type;
    }
    if (entry.category === "Savings") {
        return "savings_contribution";
    }
    if (entry.recordSource === "income_col" || (entry.source !== undefined && entry.subCategory === undefined)) {
        return "income";
    }
    return "expense";
}

/**
 * Determine whether an expense-store record represents a savings contribution,
 * investment transfer, debt repayment, or internal account transfer rather than
 * a consumption expenditure.
 */
export function isSavingsEntry(entry) {
    if (!entry) return false;
    if (entry.category === "Savings") return true;
    const t = normalizeTransactionType(entry);
    return (
        t === "savings_contribution" ||
        t === "investment_contribution" ||
        t === "transfer" ||
        t === "debt_repayment"
    );
}

/**
 * Signed budget expense delta for an entry:
 * - regular expense -> +amount
 * - refund -> -amount (reduces expense totals)
 * - savings, investments, transfers, debt repayments, income -> 0
 */
export function getSignedExpenseAmount(entry) {
    if (!entry) return 0;
    const amt = Number(entry.amount) || 0;
    if (entry.category === "Savings") return 0;
    const t = normalizeTransactionType(entry);
    if (t === "refund") return -amt;
    if (NON_EXPENSE_TYPES.has(t)) return 0;
    return amt;
}

/**
 * Sum net actual expenses (regular expenses minus refunds, excluding savings/transfers).
 */
export function sumExpenses(entries = []) {
    return (entries || []).reduce((sum, e) => sum + getSignedExpenseAmount(e), 0);
}

/**
 * Sum savings / transfer / contribution entries recorded in the expenses collection.
 */
export function sumSavingsContributions(entries = []) {
    return (entries || []).reduce((sum, e) => {
        if (!isSavingsEntry(e)) return sum;
        return sum + (Number(e?.amount) || 0);
    }, 0);
}

/**
 * Filter income entries belonging to a specific (year, 0-based month)
 * using stored monthKey first and ISO date prefix as legacy fallback.
 */
export function filterIncomeEntriesForMonth(incomeEntries = [], year, monthIndex) {
    const mPrefix = monthKey(monthIndex, year);
    const filtered = (incomeEntries || []).filter((e) => {
        if (!e) return false;
        if (e.monthKey) return e.monthKey === mPrefix;
        return typeof e.date === "string" && e.date.startsWith(mPrefix);
    });
    return [...filtered].sort((a, b) => {
        const da = typeof a.date === "string" ? a.date : "";
        const db = typeof b.date === "string" ? b.date : "";
        return db.localeCompare(da);
    });
}

/**
 * Merge default categories (expense or income) with user overrides/custom entries.
 */
export function mergeCategoryDefinitions(customCategories = {}, { type = "expense", includeInactive = true } = {}) {
    const defaults = type === "income" ? DEFAULT_INCOME_CATS : DEFAULT_CATS;
    const merged = {};

    Object.entries(defaults).forEach(([name, def]) => {
        merged[name] = {
            ...def,
            subs: [...(def.subs || [])],
            isDefault: true,
            isActive: def.isActive !== false,
            type,
        };
    });

    Object.entries(customCategories || {}).forEach(([name, def]) => {
        if (!def) return;
        const entryType = def.type || "expense";
        if (entryType !== type) return;
        const existing = merged[name];
        merged[name] = {
            ...(existing || { isDefault: false, essential: false }),
            ...def,
            subs: [...(def.subs || existing?.subs || [])],
            type: entryType,
            isActive: def.isActive !== false,
            isDefault: Boolean(existing?.isDefault),
        };
    });

    if (includeInactive) return merged;

    const activeOnly = {};
    Object.entries(merged).forEach(([name, def]) => {
        if (def.isActive !== false) activeOnly[name] = def;
    });
    return activeOnly;
}

/**
 * Determine if an expense record is essential ("needs") vs non-essential ("wants").
 */
export function isEssentialTransaction(tx, expenseCategories = DEFAULT_CATS) {
    if (typeof tx?.essential === "boolean") return tx.essential;
    const cat = expenseCategories?.[tx?.category];
    if (typeof cat?.essential === "boolean") return cat.essential;
    return false;
}

/**
 * Calculate summary financials for a single month without counting savings
 * transfers as expenses and subtracting refunds.
 */
export function calculateMonthTotals({ expenses = [], incomeEntries = [], budget = null }) {
    const realExpenses = (expenses || []).filter((e) => getSignedExpenseAmount(e) > 0);
    const totalSpent = sumExpenses(expenses);
    const monthlySavings = (expenses || []).reduce((sum, e) => {
        const t = normalizeTransactionType(e);
        if (e?.category === "Savings" || t === "savings_contribution") {
            return sum + (Number(e?.amount) || 0);
        }
        if (t === "transfer") {
            return sum + (Number(e?.amount) || 0);
        }
        return sum;
    }, 0);
    const actualReceived = (incomeEntries || []).reduce((s, e) => s + (Number(e?.amount) || 0), 0);
    const expectedIncome = budget ? Number(budget.total || 0) : 0;
    const carryForwardFromPrev = budget ? Number(budget.carryForwardFromPrevMonth || 0) : 0;
    const availableBudget = budget
        ? Number(budget.availableBudget ?? (expectedIncome + carryForwardFromPrev))
        : 0;
    const remaining = availableBudget - totalSpent;
    const rawUsedPct = availableBudget > 0 ? (totalSpent / availableBudget) * 100 : 0;
    const usedPct = Math.min(100, Math.max(0, rawUsedPct));
    const activeDaysCount = new Set(realExpenses.map((e) => e.date).filter(Boolean)).size;
    const avgDailySpend = activeDaysCount > 0 ? totalSpent / activeDaysCount : 0;
    const netCashFlow = actualReceived - totalSpent;
    const savingsRate = actualReceived > 0 ? ((actualReceived - totalSpent) / actualReceived) * 100 : 0;

    return {
        totalSpent,
        monthlySavings,
        actualReceived,
        expectedIncome,
        carryForwardFromPrev,
        availableBudget,
        remaining,
        usedPct,
        rawUsedPct,
        activeDaysCount,
        avgDailySpend,
        netCashFlow,
        savingsRate,
    };
}

/**
 * Pure calculation for carry-forward propagation across sorted monthly budgets.
 * Respects budgetObj.rolloverEnabled !== false.
 */
export function calculateCarryForwardChain(monthsObj = {}, startKey = null) {
    const sortedKeys = Object.keys(monthsObj)
        .filter((k) => monthsObj[k]?.budget)
        .sort();

    if (sortedKeys.length === 0) return [];

    const startIndex = startKey ? sortedKeys.indexOf(startKey) : 0;
    if (startIndex === -1) return [];

    const carryForwards = {};
    const updates = [];

    for (let i = 0; i < sortedKeys.length; i++) {
        const key = sortedKeys[i];
        const budgetObj = monthsObj[key].budget;
        const prevKey = getPrevMonthKey(key);
        const carryForwardFromPrev = carryForwards[prevKey] || 0;

        const baseBudget = Number(budgetObj.total || 0);
        const availableBudget = baseBudget + carryForwardFromPrev;
        const spent = sumExpenses(monthsObj[key].expenses || []);
        const remaining = availableBudget - spent;
        const rolloverEnabled = budgetObj.rolloverEnabled !== false;
        const carryToNext = rolloverEnabled ? remaining : 0;

        carryForwards[key] = carryToNext;

        if (i >= startIndex) {
            const currentCFPrev = Number(budgetObj.carryForwardFromPrevMonth || 0);
            const currentCFNext = Number(budgetObj.carryForwardToNextMonth || 0);
            const currentSpent = Number(budgetObj.spent || 0);
            const currentRemaining = Number(budgetObj.remaining || 0);
            const currentAvail = Number(budgetObj.availableBudget || 0);
            const currentBudgetVal = Number(budgetObj.budget ?? budgetObj.total ?? 0);
            const currentMonthVal =
                budgetObj.monthKeyStr ||
                (typeof budgetObj.month === "string" ? budgetObj.month : "");

            const needsUpdate =
                currentCFPrev !== carryForwardFromPrev ||
                currentCFNext !== carryToNext ||
                currentSpent !== spent ||
                currentRemaining !== remaining ||
                currentAvail !== availableBudget ||
                currentBudgetVal !== baseBudget ||
                currentMonthVal !== key;

            updates.push({
                key,
                year: budgetObj.year,
                sources: budgetObj.sources || [],
                baseBudget,
                spent,
                remaining,
                rolloverEnabled,
                carryForwardToNextMonth: carryToNext,
                carryForwardFromPrevMonth: carryForwardFromPrev,
                availableBudget,
                needsUpdate,
            });
        }
    }

    return updates;
}

/**
 * Compute cumulative daily trend comparison between viewed month and previous month.
 */
export function computeDailyTrendData(
    viewYear,
    viewMonth,
    expenses = [],
    prevYear,
    prevMonth,
    prevMonthExpenses = []
) {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevDaysInMonth = new Date(prevYear, prevMonth + 1, 0).getDate();
    const totalDays = Math.max(daysInMonth, prevDaysInMonth);

    const curByDate = {};
    for (const e of expenses || []) {
        const delta = getSignedExpenseAmount(e);
        if (delta === 0 || !e?.date) continue;
        curByDate[e.date] = (curByDate[e.date] || 0) + delta;
    }

    const prevByDate = {};
    for (const e of prevMonthExpenses || []) {
        const delta = getSignedExpenseAmount(e);
        if (delta === 0 || !e?.date) continue;
        prevByDate[e.date] = (prevByDate[e.date] || 0) + delta;
    }

    const result = [];
    let cumulative = 0;
    let prevCumulative = 0;

    for (let d = 1; d <= totalDays; d++) {
        let daySpent = 0;
        let dateStr = "";
        if (d <= daysInMonth) {
            dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            daySpent = curByDate[dateStr] || 0;
            cumulative += daySpent;
        }

        let prevDaySpent = 0;
        if (d <= prevDaysInMonth) {
            const prevDateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            prevDaySpent = prevByDate[prevDateStr] || 0;
            prevCumulative += prevDaySpent;
        }

        result.push({
            day: d,
            date: dateStr,
            spent: d <= daysInMonth ? daySpent : 0,
            total: d <= daysInMonth ? cumulative : null,
            prevSpent: d <= prevDaysInMonth ? prevDaySpent : 0,
            prevTotal: d <= prevDaysInMonth ? prevCumulative : null,
        });
    }

    return result;
}

/**
 * Compute weekly spending breakdown (W1..W5), accounting for refunds and excluding savings/transfers.
 */
export function computeWeeklyBarData(viewYear, viewMonth, expenses = []) {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const weeks = [
        { week: "W1", spent: 0 },
        { week: "W2", spent: 0 },
        { week: "W3", spent: 0 },
        { week: "W4", spent: 0 },
        { week: "W5", spent: 0 },
    ];

    for (const e of expenses || []) {
        const delta = getSignedExpenseAmount(e);
        if (delta === 0 || typeof e?.date !== "string") continue;
        const day = parseInt(e.date.split("-")[2], 10);
        if (!Number.isFinite(day) || day < 1) continue;
        const wIdx = Math.min(4, Math.floor((day - 1) / 7));
        weeks[wIdx].spent += delta;
    }

    return weeks.filter((_, i) => i < 4 || (i === 4 && daysInMonth > 28));
}

/**
 * Group net expenses by category for pie/donut charts (refunds reduce category spend).
 */
export function computeCategoryPieData(expenses = [], cats = {}, categoryColors = {}) {
    const group = {};
    for (const e of expenses || []) {
        const delta = getSignedExpenseAmount(e);
        if (delta === 0) continue;
        const cat = e.category || "Others";
        group[cat] = (group[cat] || 0) + delta;
    }

    return Object.entries(group)
        .filter(([, value]) => value > 0)
        .map(([name, value]) => ({
            name,
            value,
            color: categoryColors[name] || cats[name]?.color || "#6366F1",
        }))
        .sort((a, b) => b.value - a.value);
}

/**
 * Compare planned budget income sources against actual received income entries.
 */
export function calculateIncomeSourceComparison(expectedList = [], incomeEntries = []) {
    const compared = (expectedList || []).map((exp) => {
        const expName = (exp?.name || "").toLowerCase();
        const matched = (incomeEntries || []).filter(
            (e) => expName && (e.source || "").toLowerCase().includes(expName)
        );
        const actualSum = matched.reduce((s, item) => s + (Number(item.amount) || 0), 0);
        const expectedAmt = Number(exp?.amount) || 0;
        const progressPct = expectedAmt > 0 ? Math.min(100, (actualSum / expectedAmt) * 100) : 0;
        return { name: exp.name, expected: expectedAmt, actual: actualSum, progressPct };
    });

    const matchedIds = new Set();
    (expectedList || []).forEach((exp) => {
        const expName = (exp?.name || "").toLowerCase();
        if (!expName) return;
        (incomeEntries || []).forEach((e) => {
            if ((e.source || "").toLowerCase().includes(expName)) {
                matchedIds.add(e.id);
            }
        });
    });

    const unplannedEntries = (incomeEntries || []).filter((e) => !matchedIds.has(e.id));
    const unplannedTotal = unplannedEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return { compared, unplannedTotal, unplannedEntries };
}

/**
 * Calculate consecutive monthly income-goal achievement streak up to viewedMonthKey.
 */
export function calculateIncomeStreak(allMonthKeys = [], monthsObj = {}, incomeEntries = [], upToMonthKey) {
    let current = 0;
    let max = 0;

    for (const key of allMonthKeys) {
        const mData = monthsObj?.[key] || {};
        const mBudget = mData.budget || null;
        const expected = mBudget ? Number(mBudget.total || 0) : 0;
        const [yStr, mStr] = key.split("-");
        const yearNum = parseInt(yStr, 10);
        const monthIdx = parseInt(mStr, 10) - 1;

        const monthlyInc = filterIncomeEntriesForMonth(incomeEntries, yearNum, monthIdx);
        const received = monthlyInc.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

        if (expected > 0 && received >= expected) {
            current += 1;
            if (current > max) max = current;
        } else {
            current = 0;
        }

        if (key === upToMonthKey) break;
    }

    return { current, max };
}

/**
 * Compute full-year analytics (monthly stats, health score, and forecast).
 */
export function calculateYearlySummary(allUserData, viewYear) {
    const monthlyStats = MONTHS.map((mName, mIdx) => {
        const mKey = monthKey(mIdx, viewYear);
        const mData = allUserData?.months?.[mKey] || {};
        const spent = sumExpenses(mData.expenses || []);
        const savingsContributions = sumSavingsContributions(mData.expenses || []);

        const monthIncomeEntries = filterIncomeEntriesForMonth(
            allUserData?.incomeEntries || [],
            viewYear,
            mIdx
        );
        const income = monthIncomeEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

        const hasData = spent > 0 || income > 0 || savingsContributions > 0;
        const savings = income - spent;
        const rate = income > 0 ? (savings / income) * 100 : 0;

        return { mName, mIdx, income, spent, savingsContributions, savings, rate, hasData };
    });

    let activeMonths = 0;
    let aggregateRate = 0;
    let positiveMonths = 0;

    for (const { hasData, rate } of monthlyStats) {
        if (hasData) {
            activeMonths += 1;
            aggregateRate += Math.max(-50, rate);
            if (rate > 0) positiveMonths += 1;
        }
    }

    const scoreBase = activeMonths > 0 ? aggregateRate / activeMonths : 0;
    const score = Math.max(0, Math.min(100, Math.round(((scoreBase + 30) / 60) * 100)));

    let label = "Needs Attention";
    let labelColor = "var(--danger)";
    if (score >= 80) { label = "Excellent"; labelColor = "var(--success)"; }
    else if (score >= 60) { label = "Good"; labelColor = "var(--primary)"; }
    else if (score >= 40) { label = "Fair"; labelColor = "var(--warning)"; }

    const healthScore = { score, label, labelColor, positiveMonths, activeMonths };

    let forecastActiveMonths = 0;
    let totalInc = 0;
    let totalExp = 0;

    for (const { income, spent, hasData } of monthlyStats) {
        if (hasData) {
            forecastActiveMonths += 1;
            totalInc += income;
            totalExp += spent;
        }
    }

    const forecast = forecastActiveMonths === 0
        ? null
        : {
            projIncome: (totalInc / forecastActiveMonths) * 12,
            projExpense: (totalExp / forecastActiveMonths) * 12,
            projSavings: ((totalInc - totalExp) / forecastActiveMonths) * 12,
            activeMonths: forecastActiveMonths,
        };

    return { monthlyStats, healthScore, forecast };
}

/**
 * Unify all transactions from both expenses and incomeEntries collections
 * into a consistent array usable by TransactionsView, AccountsView, CSV Export, and Deduplication.
 */
export function getUnifiedTransactions(allUserData, financialAccounts = [], defaultCurrency = "INR") {
    const accountNameById = new Map((financialAccounts || []).map((a) => [a.id, a.name]));
    const unified = [];

    const months = allUserData?.months || {};
    Object.entries(months).forEach(([mKey, slice]) => {
        (slice?.expenses || []).forEach((exp) => {
            if (!exp) return;
            const t = normalizeTransactionType({ ...exp, recordSource: "expense_col" });
            unified.push({
                ...exp,
                txId: exp.txId || exp.id,
                recordSource: "expense_col",
                type: t,
                monthKey: exp.monthKey || mKey,
                name: exp.name || exp.subCategory || exp.category || "Transaction",
                currency: exp.currency || defaultCurrency,
                accountId: exp.accountId || "",
                accountName: exp.accountName || accountNameById.get(exp.accountId) || "",
                toAccountId: exp.toAccountId || "",
                toAccountName: exp.toAccountName || accountNameById.get(exp.toAccountId) || "",
            });
        });
    });

    (allUserData?.incomeEntries || []).forEach((inc) => {
        if (!inc) return;
        const t = normalizeTransactionType({ ...inc, recordSource: "income_col" });
        const derivedKey = inc.monthKey || deriveMonthKeyFromDate(inc.date);
        unified.push({
            ...inc,
            txId: inc.txId || inc.id,
            recordSource: "income_col",
            type: t,
            monthKey: derivedKey,
            name: inc.source || inc.name || "Income",
            subCategory: inc.subCategory || "",
            currency: inc.currency || defaultCurrency,
            accountId: inc.accountId || "",
            accountName: inc.accountName || accountNameById.get(inc.accountId) || "",
            toAccountId: "",
            toAccountName: "",
            note: inc.note || "",
        });
    });

    return unified.sort((a, b) => {
        const cmp = String(b.date || "").localeCompare(String(a.date || ""));
        if (cmp !== 0) return cmp;
        return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
}

/**
 * Deterministic fingerprint for duplicate transaction prevention.
 */
export function buildTransactionFingerprint(tx) {
    const type = normalizeTransactionType(tx);
    const date = String(tx?.date || "").trim();
    const amount = Number(tx?.amount || 0).toFixed(2);
    const name = String(tx?.name || tx?.source || tx?.subCategory || "").trim().toLowerCase();
    const category = String(tx?.category || "").trim().toLowerCase();
    const accountKey = String(tx?.accountId || tx?.accountName || "").trim().toLowerCase();
    return `${date}|${type}|${amount}|${name}|${category}|${accountKey}`;
}

/**
 * Return the first matching duplicate transaction from existingTransactions, or null.
 */
export function findPotentialDuplicateTransaction(candidate, existingTransactions = [], excludeId = null) {
    if (!candidate) return null;
    const candidateFp = buildTransactionFingerprint(candidate);
    for (const existing of existingTransactions || []) {
        if (!existing) continue;
        if (excludeId && existing.id === excludeId) continue;
        if (candidate.txId && existing.txId && candidate.txId === existing.txId) {
            return existing;
        }
        if (buildTransactionFingerprint(existing) === candidateFp) {
            return existing;
        }
    }
    return null;
}

/**
 * Compute dynamic account balances & per-account ledger history from
 * openingBalance, classified transactions, and reconciliation entries.
 *
 * Sign conventions:
 * - Asset accounts (`cash`, `savings`, `current`, `upi_wallet`, `fixed_deposit`, `recurring_deposit`):
 *     balance = openingBalance + inflows - outflows + reconciliationAdjustment
 * - Liability accounts (`credit_card`, `loan`):
 *     balance represents outstanding debt = openingBalance + charges - repayments/refunds + reconciliationAdjustment
 */
export function computeAccountBalances(accounts = [], unifiedTransactions = []) {
    const accountMap = new Map();
    const accountNameLookup = new Map();

    (accounts || []).forEach((acc) => {
        if (!acc) return;
        const kind = ACCOUNT_KIND_MAP[acc.type] || "asset";
        accountNameLookup.set(String(acc.name || "").trim().toLowerCase(), acc.id);
        accountMap.set(acc.id, {
            ...acc,
            kind,
            openingBalance: Number(acc.openingBalance || 0),
            inflows: 0,
            outflows: 0,
            reconciliationAdjustment: 0,
            currentBalance: Number(acc.openingBalance || 0),
            history: [],
        });
    });

    const resolveAccountId = (id, name) => {
        if (id && accountMap.has(id)) return id;
        if (name) {
            const match = accountNameLookup.get(String(name).trim().toLowerCase());
            if (match && accountMap.has(match)) return match;
        }
        return null;
    };

    const timelineEvents = [];

    (unifiedTransactions || []).forEach((tx) => {
        timelineEvents.push({
            eventType: "transaction",
            date: String(tx?.date || ""),
            order: 0,
            payload: tx,
        });
    });

    (accounts || []).forEach((acc) => {
        (acc?.reconciliations || []).forEach((rec) => {
            timelineEvents.push({
                eventType: "reconciliation",
                date: String(rec?.date || ""),
                order: 1, // Apply reconciliation after same-day transactions
                accountId: acc.id,
                payload: rec,
            });
        });
    });

    timelineEvents.sort((a, b) => {
        const cmp = a.date.localeCompare(b.date);
        return cmp !== 0 ? cmp : a.order - b.order;
    });

    const latestRecByAccount = new Map();

    timelineEvents.forEach((evt) => {
        if (evt.eventType === "reconciliation") {
            const acc = accountMap.get(evt.accountId);
            if (!acc) return;
            const rec = evt.payload;
            const adj = Number(rec.adjustment) || 0;
            acc.reconciliationAdjustment += adj;
            acc.currentBalance += adj;
            latestRecByAccount.set(acc.id, rec);
            acc.history.push({
                id: rec.id,
                entryType: "reconciliation",
                txType: "reconciliation",
                date: rec.date || "",
                description: rec.note ? `Reconciled: ${rec.note}` : "Statement Reconciliation",
                category: "Reconciliation",
                delta: adj,
                amount: Math.abs(adj),
                balanceAfter: acc.currentBalance,
            });
            return;
        }

        const tx = evt.payload;
        const amt = Number(tx?.amount) || 0;
        if (amt <= 0) return;
        const t = normalizeTransactionType(tx);
        const primaryId = resolveAccountId(tx.accountId, tx.accountName);
        const destId = resolveAccountId(tx.toAccountId, tx.toAccountName);

        const applyDelta = (accId, delta, label) => {
            const acc = accountMap.get(accId);
            if (!acc) return;
            acc.currentBalance += delta;
            if (delta >= 0) acc.inflows += delta;
            else acc.outflows += Math.abs(delta);
            acc.history.push({
                id: tx.id || tx.txId,
                entryType: "transaction",
                txType: t,
                date: tx.date || "",
                description: label || tx.name || tx.category || t,
                category: tx.category || "",
                delta,
                amount: amt,
                balanceAfter: acc.currentBalance,
            });
        };

        if (t === "income" || t === "interest" || t === "dividend") {
            if (primaryId) {
                const acc = accountMap.get(primaryId);
                applyDelta(primaryId, acc.kind === "liability" ? -amt : amt, tx.name);
            }
        } else if (t === "refund") {
            if (primaryId) {
                const acc = accountMap.get(primaryId);
                applyDelta(primaryId, acc.kind === "liability" ? -amt : amt, `Refund: ${tx.name}`);
            }
        } else if (t === "expense" || t === "savings_contribution" || t === "investment_contribution") {
            if (primaryId) {
                const acc = accountMap.get(primaryId);
                applyDelta(primaryId, acc.kind === "liability" ? amt : -amt, tx.name);
            }
            if ((t === "savings_contribution" || t === "investment_contribution") && destId && destId !== primaryId) {
                const destAcc = accountMap.get(destId);
                applyDelta(destId, destAcc.kind === "liability" ? -amt : amt, tx.name);
            }
        } else if (t === "transfer") {
            if (primaryId) {
                const srcAcc = accountMap.get(primaryId);
                applyDelta(primaryId, srcAcc.kind === "liability" ? amt : -amt, `Transfer to ${tx.toAccountName || "Account"}`);
            }
            if (destId && destId !== primaryId) {
                const dstAcc = accountMap.get(destId);
                applyDelta(destId, dstAcc.kind === "liability" ? -amt : amt, `Transfer from ${tx.accountName || "Account"}`);
            }
        } else if (t === "debt_repayment") {
            if (primaryId) {
                const srcAcc = accountMap.get(primaryId);
                applyDelta(primaryId, srcAcc.kind === "liability" ? amt : -amt, `Repayment: ${tx.name}`);
            }
            if (destId && destId !== primaryId) {
                const dstAcc = accountMap.get(destId);
                applyDelta(destId, dstAcc.kind === "liability" ? -amt : amt, `Repayment from ${tx.accountName || "Account"}`);
            }
        }
    });

    for (const acc of accountMap.values()) {
        const latestReconciled = latestRecByAccount.get(acc.id) || null;
        acc.lastReconciledAt = latestReconciled?.date || null;
        acc.lastStatementBalance = latestReconciled?.statementBalance ?? null;
        acc.history.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    }

    const accountsWithBalances = Array.from(accountMap.values());
    let totalAssets = 0;
    let totalLiabilities = 0;

    accountsWithBalances.forEach((acc) => {
        if (acc.status === "closed") return;
        if (acc.kind === "liability") {
            totalLiabilities += Math.max(0, acc.currentBalance);
        } else {
            totalAssets += acc.currentBalance;
        }
    });

    return {
        accountsWithBalances,
        totalAssets,
        totalLiabilities,
        netBalance: totalAssets - totalLiabilities,
    };
}

/**
 * Determine budget health badge status from utilization percentage.
 */
export function getBudgetStatus(pct, alertThresholdPct = 80) {
    if (pct > 100) return "exceeded";
    if (pct >= alertThresholdPct) return "approaching";
    return "normal";
}

/**
 * Compute comprehensive Phase-2 budget analytics:
 * monthly status, category limits, weekly limits, essential vs non-essential,
 * optional 50/30/20 planning, annual summary, alerts, and historical comparison.
 */
export function calculateBudgetAnalytics({
    viewMonth,
    viewYear,
    budget,
    expenses = [],
    incomeEntries = [],
    cats = DEFAULT_CATS,
    annualConfig = null,
    allMonthsObj = {},
    alertThresholdPct = 80,
}) {
    const totals = calculateMonthTotals({ expenses, incomeEntries, budget });
    const rolloverEnabled = budget?.rolloverEnabled !== false;
    const overallStatus = totals.availableBudget > 0
        ? getBudgetStatus(totals.rawUsedPct, alertThresholdPct)
        : "normal";

    // Essential vs non-essential breakdown (net expenses after refunds)
    let essentialSpent = 0;
    let nonEssentialSpent = 0;
    const spentByCategory = {};

    (expenses || []).forEach((tx) => {
        const signed = getSignedExpenseAmount(tx);
        if (signed === 0) return;
        const cat = tx.category || "Others";
        spentByCategory[cat] = (spentByCategory[cat] || 0) + signed;
        if (isEssentialTransaction(tx, cats)) {
            essentialSpent += signed;
        } else {
            nonEssentialSpent += signed;
        }
    });

    const netTotal = Math.max(0, essentialSpent + nonEssentialSpent);
    const essentialPct = netTotal > 0 ? (essentialSpent / netTotal) * 100 : 0;
    const nonEssentialPct = netTotal > 0 ? (nonEssentialSpent / netTotal) * 100 : 0;

    // Category budgets (union of configured categoryLimits & active expense categories with spend)
    const categoryLimits = budget?.categoryLimits || {};
    const categoryKeys = new Set([
        ...Object.keys(categoryLimits),
        ...Object.keys(spentByCategory),
    ]);

    const categoryBudgets = Array.from(categoryKeys)
        .map((category) => {
            const limit = Number(categoryLimits[category] || 0);
            const spent = Number(spentByCategory[category] || 0);
            if (limit <= 0 && spent === 0) return null;
            const remaining = limit > 0 ? limit - spent : 0;
            const pct = limit > 0 ? (spent / limit) * 100 : 0;
            const status = limit > 0 ? getBudgetStatus(pct, alertThresholdPct) : "normal";
            const meta = cats[category] || {};
            return {
                category,
                icon: meta.icon || "💳",
                color: meta.color || "#6366F1",
                essential: Boolean(meta.essential),
                limit,
                spent,
                remaining,
                pct,
                status,
            };
        })
        .filter(Boolean)
        .sort((a, b) => (b.pct || 0) - (a.pct || 0) || b.spent - a.spent);

    // Weekly spending limits
    const rawWeeks = computeWeeklyBarData(viewYear, viewMonth, expenses);
    const configuredWeeklyLimit = Number(budget?.weeklyLimit || 0);
    const weeklyBenchmark = configuredWeeklyLimit > 0
        ? configuredWeeklyLimit
        : (totals.availableBudget > 0 ? Math.round(totals.availableBudget / rawWeeks.length) : 0);

    const weeklyAnalysis = rawWeeks.map((w) => {
        const pct = weeklyBenchmark > 0 ? (w.spent / weeklyBenchmark) * 100 : 0;
        return {
            ...w,
            limit: weeklyBenchmark,
            isExplicitLimit: configuredWeeklyLimit > 0,
            remaining: weeklyBenchmark - w.spent,
            pct,
            status: weeklyBenchmark > 0 ? getBudgetStatus(pct, alertThresholdPct) : "normal",
        };
    });

    // Optional 50 / 30 / 20 plan
    const incomeBase = totals.actualReceived > 0 ? totals.actualReceived : totals.expectedIncome;
    const savingsAndInvestmentsActual = (expenses || []).reduce((sum, tx) => {
        const t = normalizeTransactionType(tx);
        if (tx?.category === "Savings" || t === "savings_contribution" || t === "investment_contribution") {
            return sum + (Number(tx?.amount) || 0);
        }
        return sum;
    }, 0);

    const rule503020 = {
        incomeBase,
        needsTarget: Math.round(incomeBase * 0.5),
        wantsTarget: Math.round(incomeBase * 0.3),
        savingsTarget: Math.round(incomeBase * 0.2),
        needsActual: Math.max(0, essentialSpent),
        wantsActual: Math.max(0, nonEssentialSpent),
        savingsActual: savingsAndInvestmentsActual,
    };

    // Annual budget calculation for viewYear
    const yearPrefix = `${viewYear}-`;
    let ytdSpent = 0;
    const ytdByCategory = {};

    Object.entries(allMonthsObj || {}).forEach(([k, slice]) => {
        if (!k.startsWith(yearPrefix)) return;
        (slice?.expenses || []).forEach((tx) => {
            const signed = getSignedExpenseAmount(tx);
            if (signed === 0) return;
            ytdSpent += signed;
            const cat = tx.category || "Others";
            ytdByCategory[cat] = (ytdByCategory[cat] || 0) + signed;
        });
    });

    const annualLimit = Number(annualConfig?.totalLimit || 0);
    const annualPct = annualLimit > 0 ? (ytdSpent / annualLimit) * 100 : 0;
    const annualSummary = {
        year: viewYear,
        limit: annualLimit,
        ytdSpent,
        remaining: annualLimit - ytdSpent,
        pct: annualPct,
        status: annualLimit > 0 ? getBudgetStatus(annualPct, alertThresholdPct) : "normal",
        categoryLimits: annualConfig?.categoryLimits || {},
        ytdByCategory,
    };

    // Historical budget comparison (up to last 6 prior/viewed months with data)
    const viewedKey = monthKey(viewMonth, viewYear);
    const historicalComparison = Object.keys(allMonthsObj || {})
        .filter((k) => k <= viewedKey && (allMonthsObj[k]?.budget || (allMonthsObj[k]?.expenses || []).length > 0))
        .sort()
        .slice(-6)
        .map((k) => {
            const [yStr, mStr] = k.split("-");
            const yNum = parseInt(yStr, 10);
            const mNum = parseInt(mStr, 10) - 1;
            const b = allMonthsObj[k]?.budget || null;
            const exps = allMonthsObj[k]?.expenses || [];
            const spent = sumExpenses(exps);
            const budgeted = b ? Number(b.availableBudget ?? b.total ?? 0) : 0;
            const utilPct = budgeted > 0 ? (spent / budgeted) * 100 : 0;
            return {
                monthKey: k,
                label: `${MONTHS[mNum]?.slice(0, 3) || mStr} ${yNum}`,
                budgeted,
                spent,
                remaining: budgeted - spent,
                utilizationPct: utilPct,
                status: budgeted > 0 ? getBudgetStatus(utilPct, alertThresholdPct) : "normal",
            };
        });

    // Deterministic alerts based on actual records
    const alerts = [];
    if (totals.availableBudget > 0) {
        if (overallStatus === "exceeded") {
            alerts.push({
                id: "monthly-exceeded",
                level: "danger",
                scope: "monthly",
                title: "Monthly budget exceeded",
                message: `Spent ${totals.rawUsedPct.toFixed(0)}% of available budget (${Math.abs(Math.round(totals.remaining)).toLocaleString()} over limit).`,
            });
        } else if (overallStatus === "approaching") {
            alerts.push({
                id: "monthly-approaching",
                level: "warning",
                scope: "monthly",
                title: "Approaching monthly budget limit",
                message: `Used ${totals.rawUsedPct.toFixed(0)}% of available budget.`,
            });
        }
    }

    categoryBudgets.forEach((cb) => {
        if (cb.limit > 0 && cb.status === "exceeded") {
            alerts.push({
                id: `cat-exceeded-${cb.category}`,
                level: "danger",
                scope: "category",
                title: `${cb.category} budget exceeded`,
                message: `${cb.pct.toFixed(0)}% used (${Math.round(cb.spent - cb.limit).toLocaleString()} over category limit).`,
            });
        } else if (cb.limit > 0 && cb.status === "approaching") {
            alerts.push({
                id: `cat-approaching-${cb.category}`,
                level: "warning",
                scope: "category",
                title: `${cb.category} approaching limit`,
                message: `${cb.pct.toFixed(0)}% of category budget used.`,
            });
        }
    });

    if (configuredWeeklyLimit > 0) {
        weeklyAnalysis.forEach((w) => {
            if (w.status === "exceeded") {
                alerts.push({
                    id: `week-exceeded-${w.week}`,
                    level: "danger",
                    scope: "weekly",
                    title: `${w.week} exceeded weekly limit`,
                    message: `${w.pct.toFixed(0)}% of weekly spending limit used.`,
                });
            }
        });
    }

    if (annualLimit > 0 && annualSummary.status !== "normal") {
        alerts.push({
            id: `annual-${annualSummary.status}`,
            level: annualSummary.status === "exceeded" ? "danger" : "warning",
            scope: "annual",
            title: annualSummary.status === "exceeded" ? `${viewYear} annual budget exceeded` : `Approaching ${viewYear} annual limit`,
            message: `${annualPct.toFixed(0)}% of annual limit used year-to-date.`,
        });
    }

    return {
        overallStatus,
        rolloverEnabled,
        essentialSpent,
        nonEssentialSpent,
        essentialPct,
        nonEssentialPct,
        categoryBudgets,
        weeklyLimit: configuredWeeklyLimit,
        weeklyBenchmark,
        weeklyAnalysis,
        rule503020,
        annualSummary,
        historicalComparison,
        alerts,
    };
}
