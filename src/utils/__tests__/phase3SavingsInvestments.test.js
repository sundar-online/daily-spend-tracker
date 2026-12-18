import { describe, it, expect } from "vitest";
import {
    calculateGoalMetrics,
    calculatePortfolioAnalytics,
    computeCAGR,
    computeHoldingMetrics,
    computeXIRR,
    normalizeAssetClass,
    roundMoney,
    roundUnits,
    summarizeAssetsAndLiabilities,
    summarizeFinancialGoals,
} from "../investmentCalculations";
import { sumExpenses } from "../financeCalculations";

describe("Financial precision & asset class normalization", () => {
    it("rounds monetary values and fractional units cleanly without binary drift", () => {
        expect(roundMoney(0.1 + 0.2)).toBe(0.3);
        expect(roundMoney(-1e-12)).toBe(0);
        expect(roundUnits(12.3456789)).toBe(12.345679);
    });

    it("normalizes canonical and legacy asset classes safely", () => {
        expect(normalizeAssetClass("stocks")).toBe("stocks");
        expect(normalizeAssetClass("Mutual Funds")).toBe("mutual_funds");
        expect(normalizeAssetClass("FD")).toBe("fixed_deposit");
        expect(normalizeAssetClass("PPF")).toBe("ppf");
        expect(normalizeAssetClass("Other")).toBe("custom");
    });
});

describe("Phase 3 financial goals & completion tracking", () => {
    it("calculates progress, remaining balance, required monthly pace, and completed status", () => {
        const activeGoal = {
            id: "g1",
            name: "Emergency Fund",
            goalType: "emergency_fund",
            targetAmount: 120000,
            savedAmount: 30000,
            deadline: "2027-03-01",
            priority: "high",
            monthlyContribution: 12000,
        };

        const m = calculateGoalMetrics(activeGoal, "2026-09-01"); // 181 days (~6 months)
        expect(m.remainingAmount).toBe(90000);
        expect(m.progressPct).toBe(25);
        expect(m.isCompleted).toBe(false);
        expect(m.isOverdue).toBe(false);
        expect(m.requiredMonthlyContribution).toBeGreaterThan(14500);
        expect(m.requiredMonthlyContribution).toBeLessThan(15500);
        expect(m.isOnTrack).toBe(false); // planned 12k < ~15k required

        const doneGoal = calculateGoalMetrics({
            id: "g2",
            name: "Laptop",
            goalType: "laptop",
            targetAmount: 80000,
            savedAmount: 80000,
            deadline: "2026-05-01",
        }, "2026-09-01");

        expect(doneGoal.isCompleted).toBe(true);
        expect(doneGoal.requiredMonthlyContribution).toBe(0);
        expect(doneGoal.status).toBe("completed");
    });

    it("summarizes multiple goals with contribution history while keeping savings out of expenses", () => {
        const goals = [
            { id: "g1", name: "Emergency Fund", goalType: "emergency_fund", targetAmount: 100000, savedAmount: 40000, priority: "high", deadline: "2026-12-01" },
            { id: "g2", name: "Travel Fund", goalType: "travel", targetAmount: 25000, savedAmount: 25000, status: "completed", completedAt: "2026-05-10" },
        ];
        const userData = {
            months: {
                "2026-05": {
                    expenses: [
                        { id: "e1", type: "savings_contribution", category: "Savings", subCategory: "Emergency Fund", goalId: "g1", amount: 15000, date: "2026-05-05" },
                        { id: "e2", type: "expense", category: "Food", amount: 500, date: "2026-05-06" },
                    ],
                },
            },
        };

        const summary = summarizeFinancialGoals(goals, userData, "2026-06-01");
        expect(summary.totalTarget).toBe(125000);
        expect(summary.totalSaved).toBe(65000);
        expect(summary.activeCount).toBe(1);
        expect(summary.completedCount).toBe(1);
        expect(summary.goals[0].contributionHistory).toHaveLength(1);
        // Savings contributions must NEVER count as expenses
        expect(sumExpenses(userData.months["2026-05"].expenses)).toBe(500);
    });
});

describe("Phase 3 investment math: cost basis, corporate actions, P&L, CAGR & XIRR", () => {
    it("computes XIRR accurately for annual lump-sum, irregular SIP flows, and guards same-day positions", () => {
        // 1 year exact growth: -10,000 on 2025-01-01 -> +11,500 on 2026-01-01 => 15%
        const xirrOneYr = computeXIRR([
            { date: "2025-01-01", amount: -10000 },
            { date: "2026-01-01", amount: 11500 },
        ]);
        expect(xirrOneYr.status).toBe("ok");
        expect(xirrOneYr.annualizedPct).toBeCloseTo(15, 1);

        // Two deposits + terminal value verifying NPV == 0
        const flows = [
            { date: "2025-01-01", amount: -10000 },
            { date: "2025-07-02", amount: -10000 },
            { date: "2026-01-01", amount: 22400 },
        ];
        const sipXirr = computeXIRR(flows);
        expect(sipXirr.status).toBe("ok");
        expect(sipXirr.annualizedPct).toBeGreaterThan(15);
        expect(sipXirr.annualizedPct).toBeLessThan(17.5);

        // Same day should return insufficient_period instead of Infinity/NaN
        const sameDay = computeXIRR([
            { date: "2026-04-01", amount: -5000 },
            { date: "2026-04-01", amount: 5200 },
        ]);
        expect(sameDay.status).toBe("insufficient_period");
        expect(sameDay.rate).toBeNull();

        expect(computeCAGR(10000, 14400, "2024-01-01", "2025-12-31")).toBeCloseTo(20, 0);
    });

    it("calculates weighted average buy price, stock split dilution, partial sell realised P&L, dividends, and fees", () => {
        const holding = {
            id: "h-nifty",
            name: "Alpha Stock",
            assetClass: "stocks",
            valuationMode: "per_unit",
            currentPrice: 120,
            lastValuedAt: "2026-04-20",
        };

        const txns = [
            // Buy 10 @ 100 + 20 fee = 1020 cost
            { id: "1", holdingId: "h-nifty", type: "buy", date: "2025-01-10", units: 10, pricePerUnit: 100, amount: 1000, fees: 20 },
            // Buy 10 @ 150 + 30 fee = 1530 cost => total 20 units, cost 2550 (avg 127.5)
            { id: "2", holdingId: "h-nifty", type: "buy", date: "2025-06-10", units: 10, pricePerUnit: 150, amount: 1500, fees: 30 },
            // 2:1 Stock split => 40 units, cost still 2550 (avg 63.75)
            { id: "3", holdingId: "h-nifty", type: "corporate_action", actionType: "split", splitRatio: 2, date: "2025-09-01", amount: 0 },
            // Sell 10 @ 100 - 10 fee = 990 net proceeds; costSold = 10 * 63.75 = 637.5 => realised = +352.5
            { id: "4", holdingId: "h-nifty", type: "sell", date: "2026-01-15", units: 10, pricePerUnit: 100, amount: 1000, fees: 10 },
            // Cash dividend = 120
            { id: "5", holdingId: "h-nifty", type: "dividend", date: "2026-03-01", amount: 120, fees: 0, reinvested: false },
            // Standalone account fee = 50
            { id: "6", holdingId: "h-nifty", type: "fee", date: "2026-04-01", amount: 50 },
        ];

        const m = computeHoldingMetrics(holding, txns, "2026-04-20");

        expect(m.unitsHeld).toBe(30);
        expect(m.investedCapital).toBe(1912.5); // 2550 - 637.5
        expect(m.avgPurchasePrice).toBe(63.75);
        expect(m.realisedPnL).toBe(352.5);
        expect(m.currentValue).toBe(3600); // 30 * 120
        expect(m.unrealisedPnL).toBe(1687.5); // 3600 - 1912.5
        expect(m.dividendIncome).toBe(120);
        expect(m.totalFees).toBe(110); // 20 + 30 + 10 + 50
        expect(m.totalPnL).toBe(2110); // 352.5 + 1687.5 + 120 - 50
        expect(m.hasManualValuation).toBe(true);
    });

    it("handles compounding reinvested FD/PPF interest cleanly without double counting gains", () => {
        const fd = {
            id: "h-fd",
            name: "SBI 1Yr FD",
            assetClass: "fixed_deposit",
            valuationMode: "total_value",
            currentValue: 10700,
            lastValuedAt: "2026-01-01",
        };
        const txns = [
            { id: "1", holdingId: "h-fd", type: "deposit", date: "2025-01-01", amount: 10000 },
            { id: "2", holdingId: "h-fd", type: "interest", date: "2026-01-01", amount: 700, reinvested: true },
        ];

        const m = computeHoldingMetrics(fd, txns, "2026-01-01");
        expect(m.grossInvested).toBe(10000);
        expect(m.investedCapital).toBe(10700);
        expect(m.unrealisedPnL).toBe(0); // already reflected in reinvested costBasis
        expect(m.interestIncome).toBe(700);
        expect(m.totalPnL).toBe(700);
        expect(m.absoluteReturnPct).toBe(7);
        expect(m.xirr.annualizedPct).toBeCloseTo(7, 1);
    });

    it("closes exited positions cleanly and supports legacy holdings without arbitrary returns", () => {
        const closedHolding = {
            id: "h-exit",
            name: "Closed Gold",
            assetClass: "gold",
            valuationMode: "per_unit",
            currentPrice: 9999,
        };
        const exitTx = [
            { id: "1", holdingId: "h-exit", type: "buy", date: "2025-01-01", units: 2, amount: 10000 },
            { id: "2", holdingId: "h-exit", type: "sell", date: "2026-01-01", units: 2, amount: 12000 },
        ];

        const closedMetrics = computeHoldingMetrics(closedHolding, exitTx, "2026-01-01");
        expect(closedMetrics.isPositionClosed).toBe(true);
        expect(closedMetrics.currentValue).toBe(0);
        expect(closedMetrics.realisedPnL).toBe(2000);
        expect(closedMetrics.unrealisedPnL).toBe(0);

        // Legacy Phase-0 simple holding with no manual valuation defaults honestly to cost basis
        const legacyHolding = { id: "h-leg", name: "Old PPF", type: "PPF", amount: 25000, date: "2025-04-01" };
        const portfolio = calculatePortfolioAnalytics({
            investments: [closedHolding, legacyHolding],
            investmentTransactions: exitTx,
            asOfDate: "2026-04-01",
        });

        expect(portfolio.unvaluedCount).toBe(1);
        expect(portfolio.totalInvestedCapital).toBe(25000);
        expect(portfolio.currentPortfolioValue).toBe(25000);
        expect(portfolio.realisedPnL).toBe(2000);
        expect(portfolio.assetAllocation).toEqual([
            expect.objectContaining({ assetClass: "ppf", value: 25000, allocationPct: 100 }),
        ]);
        expect(portfolio.performanceTimeline.length).toBeGreaterThan(0);
    });
});

describe("Phase 3 asset & liability aggregation", () => {
    it("computes Net Worth from account balances, investment portfolio, physical assets, and liabilities", () => {
        const res = summarizeAssetsAndLiabilities({
            accountAssets: 120000,
            accountLiabilities: 30000,
            portfolioValue: 450000,
            assets: [{ id: "a1", currentValue: 1500000 }],
            liabilities: [{ id: "l1", outstandingBalance: 600000 }],
            creditCards: [
                { id: "c1", outstandingBalance: 15000, status: "active" },
                { id: "c2", outstandingBalance: 9999, status: "deleted" },
            ],
        });

        expect(res.totalAssets).toBe(2070000);
        expect(res.totalLiabilities).toBe(645000); // 30000 + 600000 + 15000 (ignores deleted card)
        expect(res.netWorth).toBe(1425000);
    });
});
