import { describe, it, expect } from "vitest";
import {
    calculateBudgetAnalytics,
    calculateCarryForwardChain,
    computeAccountBalances,
    computeCategoryPieData,
    findPotentialDuplicateTransaction,
    getUnifiedTransactions,
    mergeCategoryDefinitions,
    normalizeTransactionType,
    sumExpenses,
} from "../financeCalculations";
import { exportTransactionsToCSV, parseTransactionsCSV } from "../csvTransactions";

describe("Phase 2 transaction classification & refund math", () => {
    it("classifies all 9 transaction types and subtracts refunds from expense totals", () => {
        const entries = [
            { id: "1", type: "expense", amount: 1500, category: "Food", date: "2026-04-02" },
            { id: "2", type: "refund", amount: 300, category: "Food", date: "2026-04-04" },
            { id: "3", type: "transfer", amount: 5000, category: "Others", date: "2026-04-05" },
            { id: "4", type: "savings_contribution", amount: 2000, category: "Savings", date: "2026-04-06" },
            { id: "5", type: "investment_contribution", amount: 3000, category: "Others", date: "2026-04-07" },
            { id: "6", type: "debt_repayment", amount: 4000, category: "Financial charges", date: "2026-04-08" },
        ];

        expect(normalizeTransactionType(entries[1])).toBe("refund");
        expect(normalizeTransactionType({ amount: 500, category: "Travel" })).toBe("expense"); // legacy fallback
        expect(normalizeTransactionType({ amount: 500, category: "Savings" })).toBe("savings_contribution");

        expect(sumExpenses(entries)).toBe(1200); // 1500 - 300 refund; non-expense types excluded
        const pie = computeCategoryPieData(entries);
        expect(pie).toEqual([{ name: "Food", value: 1200, color: "#6366F1" }]);
    });

    it("prevents duplicates by fingerprint or txId and respects excludeId during edit", () => {
        const existing = [
            { id: "doc-1", txId: "uuid-1", type: "expense", amount: 450, date: "2026-04-10", name: "Coffee", category: "Food", accountId: "acc-1" },
        ];

        const dupByFingerprint = { type: "expense", amount: 450, date: "2026-04-10", name: " coffee ", category: "Food", accountId: "acc-1" };
        expect(findPotentialDuplicateTransaction(dupByFingerprint, existing)?.id).toBe("doc-1");

        const editSame = { ...dupByFingerprint, id: "doc-1" };
        expect(findPotentialDuplicateTransaction(editSame, existing, "doc-1")).toBeNull();

        const distinct = { ...dupByFingerprint, amount: 460 };
        expect(findPotentialDuplicateTransaction(distinct, existing)).toBeNull();
    });

    it("unifies expenses and income entries sorted reverse-chronologically", () => {
        const accounts = [{ id: "acc-bank", name: "HDFC Savings" }];
        const allUserData = {
            months: {
                "2026-04": {
                    expenses: [{ id: "e1", amount: 400, category: "Food", name: "Dinner", date: "2026-04-10", accountId: "acc-bank" }],
                },
            },
            incomeEntries: [
                { id: "i1", type: "dividend", source: "Nifty ETF", amount: 1200, category: "Dividends", date: "2026-04-12", monthKey: "2026-04", accountId: "acc-bank" },
            ],
        };

        const unified = getUnifiedTransactions(allUserData, accounts, "INR");
        expect(unified).toHaveLength(2);
        expect(unified[0].id).toBe("i1");
        expect(unified[0].type).toBe("dividend");
        expect(unified[0].accountName).toBe("HDFC Savings");
        expect(unified[1].type).toBe("expense");
    });
});

describe("Phase 2 account balances & chronological reconciliation", () => {
    it("computes asset & liability balances accurately for transfers, repayments, refunds, interest, and reconciliations", () => {
        const accounts = [
            {
                id: "acc-sav",
                name: "Savings Bank",
                type: "savings",
                openingBalance: 10000,
                currency: "INR",
                status: "active",
                reconciliations: [
                    { id: "rec-1", date: "2026-04-10", computedBalance: 14500, statementBalance: 14400, adjustment: -100, note: "Bank fee check" },
                ],
            },
            {
                id: "acc-upi",
                name: "UPI Wallet",
                type: "upi_wallet",
                openingBalance: 500,
                currency: "INR",
                status: "active",
                reconciliations: [],
            },
            {
                id: "acc-loan",
                name: "Car Loan",
                type: "loan",
                openingBalance: 50000,
                currency: "INR",
                status: "active",
                reconciliations: [],
            },
        ];

        const txns = [
            { id: "t1", type: "income", amount: 8000, date: "2026-04-01", name: "Salary", accountId: "acc-sav" },
            { id: "t2", type: "expense", amount: 2000, date: "2026-04-05", name: "Groceries", accountId: "acc-sav" },
            { id: "t3", type: "transfer", amount: 1500, date: "2026-04-06", name: "Wallet top-up", accountId: "acc-sav", toAccountId: "acc-upi" },
            // Balance on Savings after Apr 6: 10000 + 8000 - 2000 - 1500 = 14500; on Apr 10 rec -100 => 14400
            { id: "t4", type: "debt_repayment", amount: 5000, date: "2026-04-15", name: "Loan EMI", accountId: "acc-sav", toAccountId: "acc-loan" },
            { id: "t5", type: "refund", amount: 200, date: "2026-04-16", name: "UPI Refund", accountId: "acc-upi" },
            { id: "t6", type: "interest", amount: 150, date: "2026-04-20", name: "FD Interest", accountId: "acc-sav" },
        ];

        const pos = computeAccountBalances(accounts, txns);
        const sav = pos.accountsWithBalances.find((a) => a.id === "acc-sav");
        const upi = pos.accountsWithBalances.find((a) => a.id === "acc-upi");
        const loan = pos.accountsWithBalances.find((a) => a.id === "acc-loan");

        // Savings: 10000 + 8000 - 2000 - 1500 - 100(rec) - 5000 + 150 = 9550
        expect(sav.currentBalance).toBe(9550);
        // UPI: 500 + 1500 + 200 = 2200
        expect(upi.currentBalance).toBe(2200);
        // Loan liability: 50000 - 5000 repayment = 45000
        expect(loan.currentBalance).toBe(45000);

        // Verify mid-month chronological running balance on Apr 10 reconciliation event!
        const recHistoryRow = sav.history.find((h) => h.entryType === "reconciliation");
        expect(recHistoryRow.balanceAfter).toBe(14400);

        expect(pos.totalAssets).toBe(9550 + 2200);
        expect(pos.totalLiabilities).toBe(45000);
        expect(pos.netBalance).toBe(9550 + 2200 - 45000);
    });
});

describe("Phase 2 categories & budget intelligence", () => {
    it("merges default and custom expense/income categories and filters inactive categories cleanly", () => {
        const customCats = {
            Subscriptions: { icon: "💡", color: "#8b5cf6", subs: ["Cloud"], type: "expense", essential: false, isActive: true },
            Entertainment: { icon: "🎬", color: "#a855f7", subs: ["Movies"], type: "expense", isActive: false },
            Royalties: { icon: "🌐", color: "#0ea5e9", subs: ["Books"], type: "income", isActive: true },
        };

        const activeExp = mergeCategoryDefinitions(customCats, { type: "expense", includeInactive: false });
        expect(activeExp.Subscriptions).toBeDefined();
        expect(activeExp.Housing).toBeDefined();
        expect(activeExp.Entertainment).toBeUndefined(); // deactivated excluded

        const allExp = mergeCategoryDefinitions(customCats, { type: "expense", includeInactive: true });
        expect(allExp.Entertainment.isActive).toBe(false); // kept for history

        const activeInc = mergeCategoryDefinitions(customCats, { type: "income", includeInactive: false });
        expect(activeInc.Salary).toBeDefined();
        expect(activeInc.Dividends).toBeDefined();
        expect(activeInc.Royalties).toBeDefined();
    });

    it("stops carry-forward when rolloverEnabled is false", () => {
        const months = {
            "2026-01": {
                budget: { month: 0, monthKeyStr: "2026-01", year: 2026, total: 10000, rolloverEnabled: false, sources: [] },
                expenses: [{ id: "1", amount: 4000, category: "Food", date: "2026-01-05" }],
            },
            "2026-02": {
                budget: { month: 1, monthKeyStr: "2026-02", year: 2026, total: 10000, rolloverEnabled: true, sources: [] },
                expenses: [],
            },
        };

        const chain = calculateCarryForwardChain(months, "2026-01");
        expect(chain[0].remaining).toBe(6000);
        expect(chain[0].carryForwardToNextMonth).toBe(0);
        expect(chain[1].carryForwardFromPrevMonth).toBe(0);
        expect(chain[1].availableBudget).toBe(10000);
    });

    it("computes category caps, weekly limits, essential split, 50/30/20, annual YTD, and alerts", () => {
        const cats = mergeCategoryDefinitions({}, { type: "expense", includeInactive: true });
        const monthsObj = {
            "2026-03": {
                budget: { total: 10000, availableBudget: 10000 },
                expenses: [{ id: "m1", type: "expense", amount: 7000, category: "Food", date: "2026-03-04" }],
            },
            "2026-04": {
                budget: {
                    total: 20000,
                    availableBudget: 20000,
                    weeklyLimit: 3000,
                    rolloverEnabled: true,
                    categoryLimits: { Food: 4000, Shopping: 2000 },
                },
                expenses: [
                    { id: "a1", type: "expense", amount: 4500, category: "Food", date: "2026-04-02", essential: true },
                    { id: "a2", type: "expense", amount: 1800, category: "Shopping", date: "2026-04-10", essential: false },
                    { id: "a3", type: "savings_contribution", amount: 4000, category: "Savings", date: "2026-04-12" },
                ],
            },
        };

        const analytics = calculateBudgetAnalytics({
            viewMonth: 3,
            viewYear: 2026,
            budget: monthsObj["2026-04"].budget,
            expenses: monthsObj["2026-04"].expenses,
            incomeEntries: [{ id: "i1", amount: 20000, date: "2026-04-01", monthKey: "2026-04" }],
            cats,
            annualConfig: { totalLimit: 12000 }, // 7000 + 6300 = 13300 YTD -> exceeded
            allMonthsObj: monthsObj,
            alertThresholdPct: 80,
        });

        expect(analytics.essentialSpent).toBe(4500);
        expect(analytics.nonEssentialSpent).toBe(1800);
        expect(analytics.rule503020.needsTarget).toBe(10000);
        expect(analytics.rule503020.wantsTarget).toBe(6000);
        expect(analytics.rule503020.savingsTarget).toBe(4000);
        expect(analytics.rule503020.savingsActual).toBe(4000);

        const foodBudget = analytics.categoryBudgets.find((c) => c.category === "Food");
        const shopBudget = analytics.categoryBudgets.find((c) => c.category === "Shopping");
        expect(foodBudget.status).toBe("exceeded");
        expect(shopBudget.status).toBe("approaching"); // 1800/2000 = 90% >= 80%

        expect(analytics.weeklyAnalysis[0].status).toBe("exceeded"); // W1 spent 4500 > 3000 weekly limit
        expect(analytics.annualSummary.ytdSpent).toBe(13300);
        expect(analytics.annualSummary.status).toBe("exceeded");
        expect(analytics.historicalComparison).toHaveLength(2);
        expect(analytics.alerts.some((a) => a.id === "cat-exceeded-Food")).toBe(true);
        expect(analytics.alerts.some((a) => a.id === "annual-exceeded")).toBe(true);
    });
});

describe("Phase 2 CSV export & bulk import deduplication", () => {
    it("exports transactions with proper escaping and rejects duplicates and bad rows on import", () => {
        const existing = [
            {
                id: "1",
                txId: "tx-existing",
                date: "2026-04-01",
                type: "expense",
                amount: 250,
                currency: "INR",
                name: 'Lunch, "Cafe"',
                category: "Food",
                accountName: "Cash Wallet",
            },
        ];

        const csv = exportTransactionsToCSV(existing);
        expect(csv).toContain('"Lunch, ""Cafe"""');

        const importCsv = [
            "date,type,amount,description,category,account,note",
            '2026-04-01,expense,250,"Lunch, ""Cafe""",Food,Cash Wallet,duplicate row',
            "15/04/2026,income,15000,Freelance UI,Freelancing,Savings Bank,client payout",
            "bad-date,expense,100,Broken,Food,,invalid date row",
            "2026-04-16,expense,-50,Zero,Food,,non-positive amount",
        ].join("\n");

        const parsed = parseTransactionsCSV(importCsv, existing, {
            accounts: [{ id: "acc-sav", name: "Savings Bank" }],
        });

        expect(parsed.duplicates).toHaveLength(1);
        expect(parsed.errors).toHaveLength(2);
        expect(parsed.validRows).toHaveLength(1);
        expect(parsed.validRows[0]).toMatchObject({
            date: "2026-04-15",
            type: "income",
            amount: 15000,
            accountId: "acc-sav",
            accountName: "Savings Bank",
            recordSource: "income_col",
        });
    });
});
