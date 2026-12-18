import { describe, it, expect } from "vitest";
import {
    deriveMonthKeyFromDate,
    getPrevMonthKey,
    getNextMonthKey,
    isSavingsEntry,
    sumExpenses,
    sumSavingsContributions,
    filterIncomeEntriesForMonth,
    calculateMonthTotals,
    calculateCarryForwardChain,
    computeDailyTrendData,
    computeWeeklyBarData,
    computeCategoryPieData,
    calculateIncomeSourceComparison,
    calculateIncomeStreak,
    calculateYearlySummary,
} from "../financeCalculations";
import { getCurrencySymbol, fmt, fmtPct, monthLabel, toLocalDateString } from "../formatters";
import { monthKey } from "../storage";

describe("formatters and storage helpers", () => {
    it("formats monthKey with 1-based zero-padded month", () => {
        expect(monthKey(0, 2026)).toBe("2026-01");
        expect(monthKey(11, 2026)).toBe("2026-12");
    });

    it("resolves currency symbols with INR fallback", () => {
        expect(getCurrencySymbol("INR")).toBe("₹");
        expect(getCurrencySymbol("USD")).toBe("$");
        expect(getCurrencySymbol("EUR")).toBe("€");
        expect(getCurrencySymbol("GBP")).toBe("£");
        expect(getCurrencySymbol("UNKNOWN")).toBe("₹");
    });

    it("formats amounts, percentages, and month labels accurately", () => {
        expect(fmt(-1250.6, "$")).toBe("$1,251");
        expect(fmtPct(72.34)).toBe("72.3%");
        expect(monthLabel(0, 2026)).toBe("Jan 2026");
        expect(monthLabel(11, 2025)).toBe("Dec 2025");
    });

    it("formats local dates without UTC midnight shift", () => {
        const localMidnight = new Date(2026, 3, 1, 0, 15, 0); // April 1, 2026 00:15 local
        expect(toLocalDateString(localMidnight)).toBe("2026-04-01");
        expect(toLocalDateString("not-a-date")).toBe("");
    });
});

describe("date and monthKey helpers", () => {
    it("derives YYYY-MM from valid expense dates instead of hardcoding current month", () => {
        expect(deriveMonthKeyFromDate("2025-11-28", 3, 2026)).toBe("2025-11");
        expect(deriveMonthKeyFromDate(" 2024-02-29 ", 3, 2026)).toBe("2024-02");
    });

    it("falls back cleanly when date is missing or invalid", () => {
        expect(deriveMonthKeyFromDate("", 0, 2026)).toBe("2026-01");
        expect(deriveMonthKeyFromDate("invalid", 11, 2025)).toBe("2025-12");
        expect(deriveMonthKeyFromDate("2026-13-01", 4, 2026)).toBe("2026-05");
    });

    it("computes previous and next month keys across year boundaries", () => {
        expect(getPrevMonthKey("2026-01")).toBe("2025-12");
        expect(getPrevMonthKey("2026-06")).toBe("2026-05");
        expect(getNextMonthKey("2025-12")).toBe("2026-01");
        expect(getNextMonthKey("2026-03")).toBe("2026-04");
    });
});

describe("savings exclusion and monthly totals", () => {
    const entries = [
        { id: "1", amount: 1200, category: "Food", date: "2026-03-02" },
        { id: "2", amount: 800, category: "Transport", date: "2026-03-02" },
        { id: "3", amount: 5000, category: "Savings", subCategory: "Emergency Fund", date: "2026-03-05" },
        { id: "4", amount: 2500, category: "Custom", type: "savings_contribution", date: "2026-03-10" },
        { id: "5", amount: 1000, category: "Wallet", type: "transfer", date: "2026-03-11" },
    ];

    it("identifies savings and internal transfers so they are never counted as expenses", () => {
        expect(isSavingsEntry(entries[0])).toBe(false);
        expect(isSavingsEntry(entries[2])).toBe(true);
        expect(isSavingsEntry(entries[3])).toBe(true);
        expect(isSavingsEntry(entries[4])).toBe(true);

        expect(sumExpenses(entries)).toBe(2000);
        expect(sumSavingsContributions(entries)).toBe(8500);
    });

    it("computes month totals without savings double-counting", () => {
        const totals = calculateMonthTotals({
            expenses: entries,
            incomeEntries: [
                { id: "i1", amount: 10000, date: "2026-03-01", monthKey: "2026-03" },
                { id: "i2", amount: 2000, date: "2026-03-15", monthKey: "2026-03" },
            ],
            budget: { total: 8000, carryForwardFromPrevMonth: 1500, availableBudget: 9500 },
        });

        expect(totals.totalSpent).toBe(2000);
        expect(totals.monthlySavings).toBe(8500);
        expect(totals.actualReceived).toBe(12000);
        expect(totals.availableBudget).toBe(9500);
        expect(totals.remaining).toBe(7500);
        expect(totals.activeDaysCount).toBe(1); // Only 2026-03-02 had non-savings spending
        expect(totals.avgDailySpend).toBe(2000);
        expect(totals.netCashFlow).toBe(10000);
        expect(totals.savingsRate).toBeCloseTo((10000 / 12000) * 100, 5);
    });

    it("handles overspending and zero-income edge cases without NaN", () => {
        const totals = calculateMonthTotals({
            expenses: [{ id: "1", amount: 1500, category: "Food", date: "2026-03-01" }],
            incomeEntries: [],
            budget: { total: 1000, carryForwardFromPrevMonth: 0 },
        });

        expect(totals.remaining).toBe(-500);
        expect(totals.rawUsedPct).toBe(150);
        expect(totals.usedPct).toBe(100);
        expect(totals.savingsRate).toBe(0);
    });
});

describe("income filtering and streaks", () => {
    const incomeEntries = [
        { id: "1", source: "Salary", amount: 50000, date: "2026-02-01", monthKey: "2026-02" },
        { id: "2", source: "Freelance", amount: 10000, date: "2026-02-15", monthKey: "" }, // legacy prefix fallback
        { id: "3", source: "Salary", amount: 50000, date: "2026-03-01", monthKey: "2026-03" },
        { id: "4", source: "Bonus", amount: 5000, date: "2026-01-31", monthKey: "2026-02" }, // explicit monthKey wins
    ];

    it("filters by stored monthKey first, falling back to date prefix, sorted descending by date", () => {
        const feb = filterIncomeEntriesForMonth(incomeEntries, 2026, 1);
        expect(feb.map((e) => e.id)).toEqual(["2", "1", "4"]);

        const jan = filterIncomeEntriesForMonth(incomeEntries, 2026, 0);
        expect(jan).toEqual([]);
    });

    it("compares expected vs actual sources and isolates unplanned income", () => {
        const res = calculateIncomeSourceComparison(
            [
                { name: "Salary", amount: 50000 },
                { name: "Side Project", amount: 5000 },
            ],
            [
                { id: "a", source: "Acme Salary", amount: 50000 },
                { id: "b", source: "Cash Gift", amount: 2500 },
            ]
        );

        expect(res.compared).toEqual([
            { name: "Salary", expected: 50000, actual: 50000, progressPct: 100 },
            { name: "Side Project", expected: 5000, actual: 0, progressPct: 0 },
        ]);
        expect(res.unplannedTotal).toBe(2500);
        expect(res.unplannedEntries).toHaveLength(1);
    });

    it("calculates consecutive goal-met streaks up to viewedMonthKey", () => {
        const months = {
            "2026-01": { budget: { total: 10000 } },
            "2026-02": { budget: { total: 10000 } },
            "2026-03": { budget: { total: 10000 } },
            "2026-04": { budget: { total: 10000 } },
        };
        const inc = [
            { id: "1", amount: 12000, date: "2026-01-05", monthKey: "2026-01" },
            { id: "2", amount: 5000, date: "2026-02-05", monthKey: "2026-02" },
            { id: "3", amount: 10000, date: "2026-03-05", monthKey: "2026-03" },
            { id: "4", amount: 15000, date: "2026-04-05", monthKey: "2026-04" },
        ];

        const streakAtMar = calculateIncomeStreak(Object.keys(months), months, inc, "2026-03");
        expect(streakAtMar).toEqual({ current: 1, max: 1 });

        const streakAtApr = calculateIncomeStreak(Object.keys(months), months, inc, "2026-04");
        expect(streakAtApr).toEqual({ current: 2, max: 2 });
    });
});

describe("carry-forward propagation chain", () => {
    it("propagates surplus/deficit across year boundary and ignores savings expenses", () => {
        const monthsObj = {
            "2025-12": {
                budget: {
                    month: 11,
                    monthKeyStr: "2025-12",
                    year: 2025,
                    total: 10000,
                    sources: [{ name: "Salary", amount: 10000 }],
                },
                expenses: [
                    { id: "e1", amount: 6000, category: "Food", date: "2025-12-10" },
                    { id: "e2", amount: 3000, category: "Savings", date: "2025-12-15" }, // excluded
                ],
            },
            "2026-01": {
                budget: {
                    month: 0,
                    monthKeyStr: "2026-01",
                    year: 2026,
                    total: 10000,
                    sources: [{ name: "Salary", amount: 10000 }],
                },
                expenses: [
                    { id: "e3", amount: 15000, category: "Housing", date: "2026-01-03" },
                ],
            },
            "2026-02": {
                budget: {
                    month: 1,
                    monthKeyStr: "2026-02",
                    year: 2026,
                    total: 10000,
                    sources: [{ name: "Salary", amount: 10000 }],
                },
                expenses: [],
            },
        };

        const chain = calculateCarryForwardChain(monthsObj, "2025-12");
        expect(chain).toHaveLength(3);

        // Dec: avail 10000, spent 6000 -> rem +4000
        expect(chain[0].spent).toBe(6000);
        expect(chain[0].carryForwardFromPrevMonth).toBe(0);
        expect(chain[0].remaining).toBe(4000);

        // Jan: avail 10000 + 4000 = 14000, spent 15000 -> rem -1000
        expect(chain[1].carryForwardFromPrevMonth).toBe(4000);
        expect(chain[1].availableBudget).toBe(14000);
        expect(chain[1].remaining).toBe(-1000);

        // Feb: avail 10000 - 1000 = 9000, spent 0 -> rem 9000
        expect(chain[2].carryForwardFromPrevMonth).toBe(-1000);
        expect(chain[2].availableBudget).toBe(9000);
        expect(chain[2].remaining).toBe(9000);
    });

    it("marks needsUpdate = false when budget numbers already match", () => {
        const monthsObj = {
            "2026-01": {
                budget: {
                    month: 0,
                    monthKeyStr: "2026-01",
                    year: 2026,
                    total: 5000,
                    budget: 5000,
                    spent: 1000,
                    remaining: 4000,
                    carryForwardFromPrevMonth: 0,
                    carryForwardToNextMonth: 4000,
                    availableBudget: 5000,
                    sources: [],
                },
                expenses: [{ id: "e1", amount: 1000, category: "Food", date: "2026-01-02" }],
            },
        };

        const chain = calculateCarryForwardChain(monthsObj, "2026-01");
        expect(chain).toHaveLength(1);
        expect(chain[0].needsUpdate).toBe(false);
    });
});

describe("chart aggregators and yearly analytics", () => {
    it("computes daily trend, weekly bars, and category pies excluding savings", () => {
        const expenses = [
            { id: "1", amount: 100, category: "Food", date: "2026-02-01" },
            { id: "2", amount: 300, category: "Transport", date: "2026-02-10" },
            { id: "3", amount: 500, category: "Savings", date: "2026-02-12" },
        ];
        const prevExpenses = [
            { id: "p1", amount: 250, category: "Food", date: "2026-01-01" },
        ];

        const trend = computeDailyTrendData(2026, 1, expenses, 2026, 0, prevExpenses);
        expect(trend).toHaveLength(31); // Jan has 31 days vs Feb 28
        expect(trend[0].total).toBe(100);
        expect(trend[0].prevTotal).toBe(250);
        expect(trend[9].total).toBe(400);
        expect(trend[11].total).toBe(400); // Savings excluded
        expect(trend[30].total).toBeNull(); // Day 31 doesn't exist in Feb
        expect(trend[30].prevTotal).toBe(250);

        const febWeeks = computeWeeklyBarData(2026, 1, expenses);
        expect(febWeeks).toHaveLength(4); // 2026 Feb has 28 days (no W5)
        expect(febWeeks[0].spent).toBe(100);
        expect(febWeeks[1].spent).toBe(300);

        const leapFebWeeks = computeWeeklyBarData(2024, 1, []);
        expect(leapFebWeeks).toHaveLength(5); // Leap year Feb 2024 has 29 days (W5 included)

        const pie = computeCategoryPieData(expenses, { Transport: { color: "#123456" } }, { Food: "#ABCDEF" });
        expect(pie).toEqual([
            { name: "Transport", value: 300, color: "#123456" },
            { name: "Food", value: 100, color: "#ABCDEF" },
        ]);
    });

    it("computes full-year summary, health score, and annual forecast", () => {
        const userData = {
            months: {
                "2026-01": {
                    expenses: [
                        { id: "1", amount: 2000, category: "Food" },
                        { id: "2", amount: 1000, category: "Savings" },
                    ],
                },
                "2026-02": {
                    expenses: [{ id: "3", amount: 4000, category: "Bills" }],
                },
            },
            incomeEntries: [
                { id: "i1", amount: 10000, date: "2026-01-01", monthKey: "2026-01" },
                { id: "i2", amount: 10000, date: "2026-02-01", monthKey: "2026-02" },
            ],
        };

        const { monthlyStats, healthScore, forecast } = calculateYearlySummary(userData, 2026);
        expect(monthlyStats[0].spent).toBe(2000);
        expect(monthlyStats[0].savingsContributions).toBe(1000);
        expect(monthlyStats[0].income).toBe(10000);
        expect(monthlyStats[0].savings).toBe(8000);
        expect(monthlyStats[0].rate).toBe(80);

        expect(healthScore.activeMonths).toBe(2);
        expect(healthScore.positiveMonths).toBe(2);
        expect(healthScore.score).toBe(100);
        expect(healthScore.label).toBe("Excellent");

        expect(forecast).toEqual({
            projIncome: 120000,
            projExpense: 36000,
            projSavings: 84000,
            activeMonths: 2,
        });

        const emptySummary = calculateYearlySummary({ months: {}, incomeEntries: [] }, 2025);
        expect(emptySummary.forecast).toBeNull();
    });
});
