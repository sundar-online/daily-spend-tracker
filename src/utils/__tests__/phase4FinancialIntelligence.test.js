import { describe, it, expect } from "vitest";
import {
    buildNetWorthTimeline,
    calculateFinancialHealthMetrics,
    generateFinancialInsights,
    resolveComparisonPeriods,
} from "../financialIntelligence";

describe("Phase 4 comparison period resolution", () => {
    it("resolves month, six-month (Jan–Jun / Jul–Dec), and yearly comparison ranges accurately", () => {
        const mJan = resolveComparisonPeriods("month", 2026, 0);
        expect(mJan.currentKeys).toEqual(["2026-01"]);
        expect(mJan.prevKeys).toEqual(["2025-12"]);

        const h1 = resolveComparisonPeriods("six_month", 2026, 3); // April => Jan–Jun 2026 vs Jul–Dec 2025
        expect(h1.currentLabel).toBe("Jan–Jun 2026");
        expect(h1.prevLabel).toBe("Jul–Dec 2025");
        expect(h1.currentKeys).toHaveLength(6);
        expect(h1.prevKeys[0]).toBe("2025-07");

        const h2 = resolveComparisonPeriods("six_month", 2026, 8); // September => Jul–Dec 2026 vs Jan–Jun 2026
        expect(h2.currentLabel).toBe("Jul–Dec 2026");
        expect(h2.prevLabel).toBe("Jan–Jun 2026");

        const yr = resolveComparisonPeriods("year", 2026, 5);
        expect(yr.currentKeys).toHaveLength(12);
        expect(yr.prevKeys[11]).toBe("2025-12");
    });
});

describe("Phase 4 Financial Health formulas & missing-data discipline", () => {
    it("never treats missing income or missing assets as verified 0% metrics", () => {
        const emptyData = {
            months: {
                "2026-04": {
                    expenses: [{ id: "e1", type: "expense", category: "Food", amount: 1500, date: "2026-04-05" }],
                },
            },
            incomeEntries: [],
            financialAccounts: [],
            investments: [],
            investmentTransactions: [],
            assets: [],
            liabilities: [],
            savingsGoals: [],
        };

        const health = calculateFinancialHealthMetrics({
            allUserData: emptyData,
            viewYear: 2026,
            viewMonth: 3,
            periodType: "month",
        });

        expect(health.metrics.monthlySavingsRate.value).toBeNull();
        expect(health.metrics.monthlySavingsRate.completeness).toBe("missing");
        expect(health.metrics.expenseToIncomeRatio.value).toBeNull();
        expect(health.metrics.debtToAssetRatio.value).toBeNull();
        expect(health.metrics.emergencyFundCoverage.value).toBeNull();
        expect(health.metrics.totalAssets.completeness).toBe("missing");
        expect(health.metrics.netWorthGrowth.completeness).toBe("missing");
    });

    it("calculates all 10 Financial Health formulas accurately with provenance metadata", () => {
        const sampleData = {
            financialAccounts: [
                { id: "acc-bank", name: "Savings Bank", type: "savings", openingBalance: 100000, currency: "INR", status: "active" },
            ],
            investments: [
                {
                    id: "inv-mf",
                    name: "Index Fund",
                    assetClass: "mutual_funds",
                    valuationMode: "total_value",
                    currentValue: 150000,
                    lastValuedAt: "2026-04-15",
                },
            ],
            investmentTransactions: [
                { id: "it1", holdingId: "inv-mf", type: "buy", date: "2026-03-01", amount: 100000 },
                { id: "it2", holdingId: "inv-mf", type: "sip", date: "2026-04-05", amount: 25000 },
            ],
            assets: [{ id: "a1", name: "Gold", currentValue: 50000, purchaseDate: "2026-01-01" }],
            liabilities: [{ id: "l1", name: "Car Loan", originalPrincipal: 100000, outstandingBalance: 60000, startDate: "2026-01-01" }],
            creditCards: [{ id: "cc1", outstandingBalance: 10000, status: "active" }],
            savingsGoals: [{ id: "g1", name: "Emergency Fund", goalType: "emergency_fund", savedAmount: 20000, targetAmount: 100000 }], // unlinked
            incomeEntries: [
                { id: "inc-mar", amount: 80000, date: "2026-03-01", monthKey: "2026-03" },
                { id: "inc-apr", amount: 100000, date: "2026-04-01", monthKey: "2026-04" },
            ],
            months: {
                "2026-03": {
                    expenses: [
                        { id: "m1", type: "expense", category: "Housing", amount: 25000, date: "2026-03-05", essential: true },
                    ],
                },
                "2026-04": {
                    expenses: [
                        { id: "a1", type: "expense", category: "Housing", amount: 30000, date: "2026-04-05", essential: true },
                        { id: "a2", type: "expense", category: "Entertainment", amount: 10000, date: "2026-04-08", essential: false },
                        { id: "a3", type: "savings_contribution", category: "Savings", amount: 20000, date: "2026-04-10" },
                    ],
                },
            },
        };

        const health = calculateFinancialHealthMetrics({
            allUserData: sampleData,
            creditCards: sampleData.creditCards,
            viewYear: 2026,
            viewMonth: 3, // April 2026
            periodType: "month",
        });

        const m = health.metrics;
        // Bank balance: opening 100k + Mar inc 80k + Apr inc 100k (incomeEntries had no accountId -> openingBalance stays 100k!)
        // Accounts: 100,000, Portfolio: 150,000, Physical Asset: 50,000 => Total Assets = 300,000
        expect(m.totalAssets.value).toBe(300000);
        // Liabilities: Car Loan 60,000 + CC 10,000 => Total Liabilities = 70,000
        expect(m.totalLiabilities.value).toBe(70000);
        expect(m.netWorth.value).toBe(230000);
        // Cash flow Apr: 100k - 40k (savings_contribution excluded) = 60,000
        expect(m.monthlyCashFlow.value).toBe(60000);
        expect(m.monthlySavingsRate.value).toBe(60); // 60k / 100k * 100
        expect(m.expenseToIncomeRatio.value).toBe(40); // 40k / 100k * 100
        expect(m.debtToAssetRatio.value).toBeCloseTo((70000 / 300000) * 100, 1);
        // Emergency Liquid = 100k Bank + 20k unlinked goal = 120k; Essential Apr = 30k => 4.0 months
        expect(m.emergencyFundCoverage.value).toBe(4);
        // Investment Allocation = 150k / 300k * 100 = 50%
        expect(m.investmentAllocation.value).toBe(50);
        expect(m.totalAssets.completeness).toBe("complete");
        expect(m.monthlySavingsRate.periodLabel).toBe("Apr 2026");
    });
});

describe("Phase 4 Net-Worth timeline & deterministic insights", () => {
    it("reconstructs chronological Net Worth & detects real spending spikes and trends", () => {
        const userData = {
            financialAccounts: [
                { id: "acc-1", name: "Primary Bank", type: "savings", openingBalance: 50000, status: "active" },
            ],
            investments: [
                {
                    id: "h1",
                    name: "Index ETF",
                    assetClass: "etfs",
                    valuationMode: "total_value",
                    currentValue: 40000,
                    lastValuedAt: "2026-04-20",
                    valuationHistory: [{ id: "v1", date: "2026-03-28", value: 22000 }],
                },
            ],
            investmentTransactions: [
                { id: "it1", holdingId: "h1", type: "buy", date: "2026-03-10", amount: 20000 },
                { id: "it2", holdingId: "h1", type: "sip", date: "2026-04-10", amount: 25000 },
            ],
            liabilities: [
                { id: "l1", name: "Bike Loan", originalPrincipal: 50000, outstandingBalance: 35000, startDate: "2026-01-01" },
            ],
            incomeEntries: [
                { id: "i1", amount: 50000, date: "2026-01-01", monthKey: "2026-01", accountId: "acc-1" },
                { id: "i2", amount: 50000, date: "2026-02-01", monthKey: "2026-02", accountId: "acc-1" },
                { id: "i3", amount: 50000, date: "2026-03-01", monthKey: "2026-03", accountId: "acc-1" },
                { id: "i4", amount: 50000, date: "2026-04-01", monthKey: "2026-04", accountId: "acc-1" },
            ],
            months: {
                "2026-01": { expenses: [{ id: "e1", type: "expense", category: "Food", amount: 4000, date: "2026-01-10", accountId: "acc-1" }] },
                "2026-02": { expenses: [{ id: "e2", type: "expense", category: "Food", amount: 4000, date: "2026-02-10", accountId: "acc-1" }] },
                "2026-03": { expenses: [{ id: "e3", type: "expense", category: "Food", amount: 4000, date: "2026-03-10", accountId: "acc-1" }] },
                "2026-04": {
                    expenses: [
                        // Big spike in Food: 12000 vs trailing avg 4000 (3.0x)
                        { id: "e4", type: "expense", category: "Food", amount: 12000, date: "2026-04-12", accountId: "acc-1" },
                        { id: "e5", type: "debt_repayment", category: "Financial charges", subCategory: "Bike Loan", amount: 5000, date: "2026-04-15", accountId: "acc-1" },
                    ],
                },
            },
        };

        const timeline = buildNetWorthTimeline({
            allUserData: userData,
            upToMonthKey: "2026-04",
            annualInflationPct: 6,
        });

        expect(timeline.map((p) => p.monthKey)).toEqual(["2026-01", "2026-02", "2026-03", "2026-04"]);
        // Bike Loan in March reconstructed as 35000 + 5000 repayment in April = 40000
        expect(timeline[2].totalLiabilities).toBe(40000);
        expect(timeline[3].totalLiabilities).toBe(35000);
        // Real Net Worth on earlier months reflects CPI compounding upward vs nominal
        expect(timeline[0].realNetWorth).toBeGreaterThan(timeline[0].netWorth);

        const { insights } = generateFinancialInsights({
            allUserData: userData,
            viewYear: 2026,
            viewMonth: 3, // April
            periodType: "month",
            budgetAnalytics: { overallStatus: "approaching" },
            currencySymbol: "₹",
        });

        const ids = insights.map((i) => i.id);
        expect(ids).toContain("spending-trend");
        expect(ids).toContain("unusual-Food");
        expect(ids).toContain("budget-status-approaching");
        expect(ids).toContain("investment-contrib-trend");
        expect(ids).toContain("debt-repayment-progress");
        expect(ids).toContain("net-worth-change");
    });
});
