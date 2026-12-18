import { useState, useMemo } from "react";
import { CURRENT_MONTH, CURRENT_YEAR, MONTHS, CATEGORY_COLORS } from "../utils/constants";
import { monthKey } from "../utils/storage";
import { getCurrencySymbol } from "../utils/formatters";
import {
    calculateBudgetAnalytics,
    calculateIncomeSourceComparison,
    calculateIncomeStreak,
    calculateMonthTotals,
    computeAccountBalances,
    computeCategoryPieData,
    computeDailyTrendData,
    computeWeeklyBarData,
    filterIncomeEntriesForMonth,
    getSignedExpenseAmount,
    getUnifiedTransactions,
    mergeCategoryDefinitions,
    sumSavingsContributions,
} from "../utils/financeCalculations";
import {
    calculatePortfolioAnalytics,
    summarizeFinancialGoals,
} from "../utils/investmentCalculations";

/**
 * useDashboardData
 *
 * Centralises all derived data computations for the Dashboard.
 *
 * @param {object} allUserData   Full Firestore user document
 * @param {string} currencyCode  "INR" | "USD" | "EUR" | "GBP"
 * @returns {object}  All computed dashboard values + raw collections
 */
export function useDashboardData(allUserData, currencyCode) {
    // ── Month selection state ───────────────────────────────────────────────
    const [viewMonth, setViewMonth] = useState(CURRENT_MONTH);
    const [viewYear, setViewYear] = useState(CURRENT_YEAR);

    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;

    // ── Derived month key + data slice ──────────────────────────────────────
    const viewedMonthKey = useMemo(
        () => monthKey(viewMonth, viewYear),
        [viewMonth, viewYear]
    );

    const viewedMonthData = useMemo(
        () => allUserData?.months?.[viewedMonthKey] || {},
        [allUserData, viewedMonthKey]
    );

    const prevMonthKey = useMemo(
        () => monthKey(prevMonth, prevYear),
        [prevMonth, prevYear]
    );

    const prevMonthData = useMemo(
        () => allUserData?.months?.[prevMonthKey] || {},
        [allUserData, prevMonthKey]
    );

    const prevMonthExpenses = useMemo(
        () => prevMonthData.expenses || [],
        [prevMonthData]
    );

    // ── Core collections ────────────────────────────────────────────────────
    const expenses = useMemo(() => viewedMonthData.expenses || [], [viewedMonthData]);
    const budget = useMemo(() => viewedMonthData.budget || null, [viewedMonthData]);
    const customCategories = allUserData?.customCategories;
    const cats = useMemo(
        () => mergeCategoryDefinitions(customCategories, { type: "expense", includeInactive: true }),
        [customCategories]
    );
    const activeExpenseCats = useMemo(
        () => mergeCategoryDefinitions(customCategories, { type: "expense", includeInactive: false }),
        [customCategories]
    );
    const incomeCats = useMemo(
        () => mergeCategoryDefinitions(customCategories, { type: "income", includeInactive: true }),
        [customCategories]
    );
    const activeIncomeCats = useMemo(
        () => mergeCategoryDefinitions(customCategories, { type: "income", includeInactive: false }),
        [customCategories]
    );
    const allMonthKeys = useMemo(() => Object.keys(allUserData?.months || {}).sort(), [allUserData]);
    const accounts = useMemo(() => allUserData?.accounts || { Slice: 0, Cash: 0, Bank: 0 }, [allUserData]);
    const rawFinancialAccounts = useMemo(() => allUserData?.financialAccounts || [], [allUserData]);

    const hasBudget = useMemo(() => {
        if (!budget) return false;
        const hasTotal = Number(budget.total) > 0;
        const hasSourceAmount = Array.isArray(budget.sources) && budget.sources.some(s => Number(s.amount) > 0);
        return Boolean(budget.isConfigured || hasTotal || hasSourceAmount);
    }, [budget]);

    // Filter income entries to the viewed month using monthKey first, date prefix fallback
    const incomeEntries = useMemo(
        () => filterIncomeEntriesForMonth(allUserData?.incomeEntries || [], viewYear, viewMonth),
        [allUserData?.incomeEntries, viewMonth, viewYear]
    );

    // ── Currency ────────────────────────────────────────────────────────────
    const currencySymbol = useMemo(() => getCurrencySymbol(currencyCode), [currencyCode]);

    // ── Summary financials (savings transfers excluded from expenses) ───────
    const monthTotals = useMemo(
        () => calculateMonthTotals({ expenses, incomeEntries, budget }),
        [expenses, incomeEntries, budget]
    );

    const {
        totalSpent,
        monthlySavings,
        actualReceived,
        expectedIncome,
        availableBudget,
        remaining,
        usedPct,
        activeDaysCount,
        avgDailySpend,
        savingsRate,
    } = monthTotals;

    const totalSavings = useMemo(() => {
        const goals = allUserData?.savingsGoals || [];
        return goals.reduce((sum, g) => sum + (Number(g.savedAmount) || 0), 0);
    }, [allUserData?.savingsGoals]);

    // ── Income streak ───────────────────────────────────────────────────────
    const incomeStreak = useMemo(
        () => calculateIncomeStreak(allMonthKeys, allUserData?.months || {}, allUserData?.incomeEntries || [], viewedMonthKey),
        [allMonthKeys, allUserData?.months, allUserData?.incomeEntries, viewedMonthKey]
    );

    // ── Expected vs actual income comparison ────────────────────────────────
    const incomeSourceComparison = useMemo(
        () => calculateIncomeSourceComparison(budget?.sources || [], incomeEntries),
        [budget?.sources, incomeEntries]
    );

    // ── Chart data ──────────────────────────────────────────────────────────
    const dailyTrendData = useMemo(
        () => computeDailyTrendData(viewYear, viewMonth, expenses, prevYear, prevMonth, prevMonthExpenses),
        [viewYear, viewMonth, expenses, prevYear, prevMonth, prevMonthExpenses]
    );

    const categoryPieData = useMemo(
        () => computeCategoryPieData(expenses, cats, CATEGORY_COLORS),
        [expenses, cats]
    );

    const weeklyBarData = useMemo(
        () => computeWeeklyBarData(viewYear, viewMonth, expenses),
        [expenses, viewYear, viewMonth]
    );

    // 4. Money distribution pie data
    const distAllocationsList = useMemo(() => budget?.moneyDistribution?.allocations || [], [budget]);

    const distPieData = useMemo(() => {
        const allocs = distAllocationsList;
        const totalAllocated = allocs.reduce((sum, item) => sum + item.amount, 0);
        const incomeVal = actualReceived > 0 ? actualReceived : (availableBudget || 0);
        const remainingCash = Math.max(0, incomeVal - totalAllocated);

        const data = allocs.map(item => ({
            name: item.customName || item.category,
            value: item.amount,
            color: CATEGORY_COLORS[item.category] || "#64748B"
        }));

        if (remainingCash > 0) {
            data.push({ name: "Unallocated Cash", value: remainingCash, color: "rgba(168, 85, 247, 0.15)" });
        }
        return data;
    }, [distAllocationsList, actualReceived, availableBudget]);

    // ── Unified Transactions & Account Balances ────────────────────────────
    const unifiedTransactions = useMemo(
        () => getUnifiedTransactions(allUserData, rawFinancialAccounts, currencyCode || "INR"),
        [allUserData, rawFinancialAccounts, currencyCode]
    );

    const accountPosition = useMemo(
        () => computeAccountBalances(rawFinancialAccounts, unifiedTransactions),
        [rawFinancialAccounts, unifiedTransactions]
    );

    const budgetSettings = useMemo(
        () => allUserData?.budgetSettings || { annualBudgets: {}, enable503020: true, alertThresholdPct: 80 },
        [allUserData?.budgetSettings]
    );

    const budgetAnalytics = useMemo(
        () => calculateBudgetAnalytics({
            viewMonth,
            viewYear,
            budget,
            expenses,
            incomeEntries,
            cats,
            annualConfig: budgetSettings?.annualBudgets?.[viewYear] || null,
            allMonthsObj: allUserData?.months || {},
            alertThresholdPct: budgetSettings?.alertThresholdPct || 80,
        }),
        [viewMonth, viewYear, budget, expenses, incomeEntries, cats, budgetSettings, allUserData?.months]
    );

    const goalSummary = useMemo(
        () => summarizeFinancialGoals(allUserData?.savingsGoals || [], allUserData),
        [allUserData]
    );

    const portfolioAnalytics = useMemo(
        () => calculatePortfolioAnalytics({
            investments: allUserData?.investments || [],
            investmentTransactions: allUserData?.investmentTransactions || [],
        }),
        [allUserData?.investments, allUserData?.investmentTransactions]
    );

    // 5. Financial insights (spending analysis)
    const financialInsights = useMemo(() => {
        const dayTotals = {};
        expenses.forEach(e => {
            const signed = getSignedExpenseAmount(e);
            if (signed === 0) return;
            dayTotals[e.date] = (dayTotals[e.date] || 0) + signed;
        });
        const dayEntries = Object.entries(dayTotals);
        const highestSpendingDay = dayEntries.length > 0
            ? dayEntries.reduce((a, b) => b[1] > a[1] ? b : a)
            : null;

        const biggestCategory = categoryPieData.length > 0
            ? { name: categoryPieData[0].name, amount: categoryPieData[0].value, color: categoryPieData[0].color }
            : null;

        const score = availableBudget > 0
            ? Math.max(0, Math.round(100 - (totalSpent / availableBudget) * 100))
            : 100;

        const today = new Date();
        const isCurrentMonth = today.getMonth() === viewMonth && today.getFullYear() === viewYear;
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const daysRemaining = isCurrentMonth ? daysInMonth - today.getDate() : 0;
        const dailyBudgetTarget = daysRemaining > 0
            ? Math.max(0, (availableBudget - totalSpent) / daysRemaining)
            : 0;

        return {
            highestSpendingDay: highestSpendingDay
                ? { date: highestSpendingDay[0], amount: highestSpendingDay[1] }
                : null,
            biggestCategory,
            spendingScore: score,
            monthlySavingsRate: savingsRate,
            daysRemaining,
            dailyBudgetTarget
        };
    }, [expenses, categoryPieData, availableBudget, totalSpent, savingsRate, viewMonth, viewYear]);

    // ── Previous Month Financials & Comparison ───────────────────────────────
    const prevMonthBudget = useMemo(() => prevMonthData.budget || null, [prevMonthData]);

    const prevMonthIncomeEntries = useMemo(
        () => filterIncomeEntriesForMonth(allUserData?.incomeEntries || [], prevYear, prevMonth),
        [allUserData?.incomeEntries, prevMonth, prevYear]
    );

    const prevTotals = useMemo(
        () => calculateMonthTotals({ expenses: prevMonthExpenses, incomeEntries: prevMonthIncomeEntries, budget: prevMonthBudget }),
        [prevMonthExpenses, prevMonthIncomeEntries, prevMonthBudget]
    );

    const prevMonthSavings = useMemo(() => sumSavingsContributions(prevMonthExpenses), [prevMonthExpenses]);
    const currentMonthSavings = monthlySavings;

    const comparisonStats = useMemo(() => {
        const incomeDiff = actualReceived - prevTotals.actualReceived;
        const incomePct = prevTotals.actualReceived > 0 ? (incomeDiff / prevTotals.actualReceived) * 100 : 0;

        const expenseDiff = totalSpent - prevTotals.totalSpent;
        const expensePct = prevTotals.totalSpent > 0 ? (expenseDiff / prevTotals.totalSpent) * 100 : 0;

        const savingsDiff = currentMonthSavings - prevMonthSavings;
        const savingsPct = prevMonthSavings > 0 ? (savingsDiff / prevMonthSavings) * 100 : 0;

        const netBalanceDiff = remaining - prevTotals.remaining;
        const netBalancePct = prevTotals.remaining !== 0 ? (netBalanceDiff / Math.abs(prevTotals.remaining)) * 100 : 0;

        const dailySpendDiff = avgDailySpend - prevTotals.avgDailySpend;
        const dailySpendPct = prevTotals.avgDailySpend > 0 ? (dailySpendDiff / prevTotals.avgDailySpend) * 100 : 0;

        const monthName = MONTHS[prevMonth];

        return {
            incomeDiff, incomePct,
            expenseDiff, expensePct,
            savingsDiff, savingsPct,
            netBalanceDiff, netBalancePct,
            dailySpendDiff, dailySpendPct,
            prevMonthName: `${monthName} ${prevYear}`
        };
    }, [
        actualReceived, prevTotals,
        totalSpent, currentMonthSavings, prevMonthSavings,
        remaining, avgDailySpend,
        prevMonth, prevYear
    ]);

    return {
        // Month selection
        viewMonth, setViewMonth, viewYear, setViewYear,
        viewedMonthKey,

        // Raw collections
        expenses, budget, hasBudget, cats, activeExpenseCats, incomeCats, activeIncomeCats,
        allMonthKeys, accounts, financialAccounts: accountPosition.accountsWithBalances,
        totalAssets: accountPosition.totalAssets,
        totalLiabilities: accountPosition.totalLiabilities,
        accountsNetBalance: accountPosition.netBalance,
        unifiedTransactions,
        incomeEntries, budgetSettings, budgetAnalytics,
        goalSummary, portfolioAnalytics,
        assets: allUserData?.assets || [],
        liabilities: allUserData?.liabilities || [],

        // Financials
        currencySymbol, totalSpent, monthlySavings, actualReceived, expectedIncome,
        availableBudget, remaining, usedPct, activeDaysCount,
        avgDailySpend, totalSavings,

        // Computed
        incomeStreak, incomeSourceComparison,

        // Chart data
        dailyTrendData, categoryPieData, weeklyBarData,
        distAllocationsList, distPieData,

        // Insights
        financialInsights,
        comparisonStats,
    };
}
