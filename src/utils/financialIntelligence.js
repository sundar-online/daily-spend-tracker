import { MONTHS } from "./constants";
import { monthKey } from "./storage";
import {
    computeAccountBalances,
    filterIncomeEntriesForMonth,
    getPrevMonthKey,
    getSignedExpenseAmount,
    getUnifiedTransactions,
    isEssentialTransaction,
    mergeCategoryDefinitions,
    normalizeTransactionType,
    sumExpenses,
} from "./financeCalculations";
import {
    calculatePortfolioAnalytics,
    normalizeInvestmentTransactionType,
    roundMoney,
    summarizeAssetsAndLiabilities,
} from "./investmentCalculations";

const LIQUID_ACCOUNT_TYPES = new Set(["cash", "savings", "current", "upi_wallet"]);

/**
 * Resolve sorted list of YYYY-MM keys and human labels for a period & its prior comparison period.
 * Supported periodType: "month" | "six_month" | "year"
 */
export function resolveComparisonPeriods(periodType = "month", viewYear, viewMonth) {
    if (periodType === "year") {
        const currentKeys = MONTHS.map((_, idx) => monthKey(idx, viewYear));
        const prevKeys = MONTHS.map((_, idx) => monthKey(idx, viewYear - 1));
        return {
            periodType: "year",
            currentLabel: `${viewYear}`,
            prevLabel: `${viewYear - 1}`,
            currentKeys,
            prevKeys,
        };
    }

    if (periodType === "six_month") {
        const isFirstHalf = viewMonth < 6;
        const currentKeys = isFirstHalf
            ? [0, 1, 2, 3, 4, 5].map((m) => monthKey(m, viewYear))
            : [6, 7, 8, 9, 10, 11].map((m) => monthKey(m, viewYear));
        const prevKeys = isFirstHalf
            ? [6, 7, 8, 9, 10, 11].map((m) => monthKey(m, viewYear - 1))
            : [0, 1, 2, 3, 4, 5].map((m) => monthKey(m, viewYear));
        return {
            periodType: "six_month",
            currentLabel: isFirstHalf ? `Jan–Jun ${viewYear}` : `Jul–Dec ${viewYear}`,
            prevLabel: isFirstHalf ? `Jul–Dec ${viewYear - 1}` : `Jan–Jun ${viewYear}`,
            currentKeys,
            prevKeys,
        };
    }

    const curKey = monthKey(viewMonth, viewYear);
    const prevKey = getPrevMonthKey(curKey);
    const [pyStr, pmStr] = prevKey.split("-");
    const prevMIdx = parseInt(pmStr, 10) - 1;
    return {
        periodType: "month",
        currentLabel: `${MONTHS[viewMonth]?.slice(0, 3) || ""} ${viewYear}`,
        prevLabel: `${MONTHS[prevMIdx]?.slice(0, 3) || ""} ${pyStr}`,
        currentKeys: [curKey],
        prevKeys: [prevKey],
    };
}

/**
 * Aggregate verified cash flows, categories, savings, investments, and debt repayments over a set of YYYY-MM keys.
 */
export function aggregatePeriodCashFlow({
    monthKeys = [],
    allUserData = {},
    expenseCats = {},
}) {
    const keySet = new Set(monthKeys);
    const monthsObj = allUserData?.months || {};
    const allIncome = allUserData?.incomeEntries || [];
    const allInvTx = allUserData?.investmentTransactions || [];

    let income = 0;
    let expenses = 0;
    let essentialExpenses = 0;
    let nonEssentialExpenses = 0;
    let savingsTransfers = 0;
    let debtRepayments = 0;
    let investmentContribFromExpenses = 0;
    let activeMonthsWithExpenses = 0;
    let activeMonthsWithIncome = 0;
    const categoryTotals = {};
    const allExpenseItems = [];

    monthKeys.forEach((mk) => {
        const [yStr, mStr] = mk.split("-");
        const yNum = parseInt(yStr, 10);
        const mIdx = parseInt(mStr, 10) - 1;
        const monthInc = filterIncomeEntriesForMonth(allIncome, yNum, mIdx);
        const incSum = monthInc.reduce((s, e) => s + (Number(e.amount) || 0), 0);
        if (monthInc.length > 0 || incSum > 0) activeMonthsWithIncome += 1;
        income = roundMoney(income + incSum);

        const sliceExps = monthsObj[mk]?.expenses || [];
        let monthHasRealExpense = false;
        sliceExps.forEach((tx) => {
            if (!tx) return;
            const t = normalizeTransactionType(tx);
            const signed = getSignedExpenseAmount(tx);
            if (signed !== 0) {
                monthHasRealExpense = true;
                expenses = roundMoney(expenses + signed);
                const cat = tx.category || "Others";
                categoryTotals[cat] = roundMoney((categoryTotals[cat] || 0) + signed);
                if (isEssentialTransaction(tx, expenseCats)) {
                    essentialExpenses = roundMoney(essentialExpenses + signed);
                } else {
                    nonEssentialExpenses = roundMoney(nonEssentialExpenses + signed);
                }
                if (signed > 0) allExpenseItems.push(tx);
            } else if (tx.category === "Savings" || t === "savings_contribution") {
                savingsTransfers = roundMoney(savingsTransfers + (Number(tx.amount) || 0));
            } else if (t === "investment_contribution") {
                investmentContribFromExpenses = roundMoney(investmentContribFromExpenses + (Number(tx.amount) || 0));
            } else if (t === "debt_repayment") {
                debtRepayments = roundMoney(debtRepayments + (Number(tx.amount) || 0));
            }
        });
        if (monthHasRealExpense || sliceExps.length > 0) activeMonthsWithExpenses += 1;
    });

    // Sum investment buys/SIPs/deposits in investmentTransactions during period, avoiding double-counting if user also logged an explicit cash flow row
    let invTxContributions = 0;
    allInvTx.forEach((tx) => {
        const mk = typeof tx?.date === "string" ? tx.date.slice(0, 7) : "";
        if (!keySet.has(mk)) return;
        const t = normalizeInvestmentTransactionType(tx.type);
        if (t === "buy" || t === "sip" || t === "deposit") {
            invTxContributions = roundMoney(invTxContributions + Number(tx.amount || 0) + Number(tx.fees || 0));
        }
    });

    const investmentContributions = invTxContributions > 0
        ? Math.max(invTxContributions, investmentContribFromExpenses)
        : investmentContribFromExpenses;

    const cashFlow = roundMoney(income - expenses);
    const hasIncomeData = activeMonthsWithIncome > 0;
    const hasExpenseData = activeMonthsWithExpenses > 0;
    const savingsRate = hasIncomeData && income > 0
        ? roundMoney(((income - expenses) / income) * 100)
        : null;
    const expenseRatio = hasIncomeData && income > 0
        ? roundMoney((expenses / income) * 100)
        : null;

    const sortedCategories = Object.entries(categoryTotals)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount]) => ({
            category,
            amount,
            sharePct: expenses > 0 ? roundMoney((amount / expenses) * 100) : 0,
        }));

    return {
        income,
        expenses,
        essentialExpenses,
        nonEssentialExpenses,
        savingsTransfers,
        investmentContributions,
        debtRepayments,
        cashFlow,
        savingsRate,
        expenseRatio,
        hasIncomeData,
        hasExpenseData,
        activeMonthsWithIncome,
        activeMonthsWithExpenses,
        avgMonthlyExpenses: activeMonthsWithExpenses > 0 ? roundMoney(expenses / activeMonthsWithExpenses) : 0,
        avgMonthlyEssential: activeMonthsWithExpenses > 0 ? roundMoney(essentialExpenses / activeMonthsWithExpenses) : 0,
        categoryTotals,
        sortedCategories,
        allExpenseItems,
    };
}

/**
 * Reconstruct chronological month-end Net Worth timeline from real financial records.
 */
export function buildNetWorthTimeline({
    allUserData = {},
    creditCards = [],
    upToMonthKey = null,
    annualInflationPct = 6,
}) {
    const monthsObj = allUserData?.months || {};
    const financialAccounts = allUserData?.financialAccounts || [];
    const investments = allUserData?.investments || [];
    const investmentTransactions = allUserData?.investmentTransactions || [];
    const assets = allUserData?.assets || [];
    const liabilities = allUserData?.liabilities || [];
    const legacyAccounts = allUserData?.accounts || {};
    const unifiedTransactions = getUnifiedTransactions(allUserData, financialAccounts);

    const monthKeySet = new Set(Object.keys(monthsObj));
    (allUserData?.incomeEntries || []).forEach((e) => {
        const mk = e?.monthKey || (typeof e?.date === "string" ? e.date.slice(0, 7) : "");
        if (/^\d{4}-\d{2}$/.test(mk)) monthKeySet.add(mk);
    });
    investmentTransactions.forEach((tx) => {
        const mk = typeof tx?.date === "string" ? tx.date.slice(0, 7) : "";
        if (/^\d{4}-\d{2}$/.test(mk)) monthKeySet.add(mk);
    });
    if (upToMonthKey && /^\d{4}-\d{2}$/.test(upToMonthKey)) {
        monthKeySet.add(upToMonthKey);
    }

    const sortedKeys = Array.from(monthKeySet)
        .filter((k) => !upToMonthKey || k <= upToMonthKey)
        .sort();

    if (sortedKeys.length === 0) return [];

    const portfolioAsOfCache = calculatePortfolioAnalytics({
        investments,
        investmentTransactions,
        asOfDate: `${sortedKeys[sortedKeys.length - 1]}-28`,
    });
    const portfolioByMonth = new Map(
        (portfolioAsOfCache.performanceTimeline || []).map((p) => [p.monthKey, p.portfolioValue])
    );

    const legacyLiquidity = roundMoney(
        Number(legacyAccounts?.Bank || 0) +
        Number(legacyAccounts?.Cash || 0) +
        Number(legacyAccounts?.Slice || 0)
    );
    const hasManagedAccounts = financialAccounts.length > 0;
    const latestKey = sortedKeys[sortedKeys.length - 1];
    const [latestYearStr, latestMonthStr] = latestKey.split("-");
    const latestMonthOrdinal = parseInt(latestYearStr, 10) * 12 + (parseInt(latestMonthStr, 10) - 1);

    let lastKnownPortfolioVal = 0;
    const points = [];

    sortedKeys.forEach((mk, idx) => {
        const [yStr, mStr] = mk.split("-");
        const yNum = parseInt(yStr, 10);
        const mIdx = parseInt(mStr, 10) - 1;
        const label = `${MONTHS[mIdx]?.slice(0, 3) || mStr} ${yNum}`;
        const isLatest = mk === latestKey;

        // 1. Account balances as of end of month `mk`
        const txUpToMonth = unifiedTransactions.filter((tx) => {
            const txMk = tx.monthKey || (typeof tx.date === "string" ? tx.date.slice(0, 7) : "");
            return txMk && txMk <= mk;
        });
        const scopedAccounts = financialAccounts.map((acc) => ({
            ...acc,
            reconciliations: (acc.reconciliations || []).filter((r) => String(r.date || "").slice(0, 7) <= mk),
        }));
        const accPos = computeAccountBalances(scopedAccounts, txUpToMonth);
        const effectiveAccountAssets = hasManagedAccounts
            ? accPos.totalAssets
            : (isLatest ? legacyLiquidity : 0);

        // 2. Portfolio value as of month `mk`
        if (portfolioByMonth.has(mk)) {
            lastKnownPortfolioVal = portfolioByMonth.get(mk);
        }
        const effectivePortfolioVal = isLatest
            ? portfolioAsOfCache.currentPortfolioValue
            : lastKnownPortfolioVal;

        // 3. Other Physical Assets active at `mk`
        const scopedAssets = assets.filter((a) => !a.purchaseDate || a.purchaseDate.slice(0, 7) <= mk);

        // 4. Reconstruct historical standalone liabilities using debt repayments recorded after `mk`
        const scopedLiabilities = liabilities
            .filter((l) => !l.startDate || l.startDate.slice(0, 7) <= mk)
            .map((l) => {
                if (isLatest) return l;
                const laterRepayments = unifiedTransactions
                    .filter((tx) => {
                        const txMk = tx.monthKey || (typeof tx.date === "string" ? tx.date.slice(0, 7) : "");
                        return (
                            txMk > mk &&
                            normalizeTransactionType(tx) === "debt_repayment" &&
                            (tx.subCategory === l.name || (tx.note || "").includes(l.name))
                        );
                    })
                    .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
                const reconstructed = roundMoney(Number(l.outstandingBalance || 0) + laterRepayments);
                const capped = Number(l.originalPrincipal || 0) > 0
                    ? Math.min(Number(l.originalPrincipal), reconstructed)
                    : reconstructed;
                return { ...l, outstandingBalance: capped };
            });

        const scopedCards = isLatest ? creditCards : [];
        const nw = summarizeAssetsAndLiabilities({
            accountAssets: effectiveAccountAssets,
            accountLiabilities: hasManagedAccounts ? accPos.totalLiabilities : 0,
            portfolioValue: effectivePortfolioVal,
            assets: scopedAssets,
            liabilities: scopedLiabilities,
            creditCards: scopedCards,
        });

        // Month cash flow metrics
        const monthExps = monthsObj[mk]?.expenses || [];
        const monthSpent = sumExpenses(monthExps);
        const monthIncome = filterIncomeEntriesForMonth(allUserData?.incomeEntries || [], yNum, mIdx)
            .reduce((s, e) => s + (Number(e.amount) || 0), 0);
        const savingsRate = monthIncome > 0 ? roundMoney(((monthIncome - monthSpent) / monthIncome) * 100) : null;

        const prevPoint = idx > 0 ? points[idx - 1] : null;
        const netWorthChange = prevPoint ? roundMoney(nw.netWorth - prevPoint.netWorth) : 0;
        const netWorthGrowthPct = prevPoint && prevPoint.netWorth !== 0
            ? roundMoney((netWorthChange / Math.abs(prevPoint.netWorth)) * 100)
            : null;

        // Inflation-adjusted value in current latest-month purchasing power (CPI compound adjustment)
        const monthOrdinal = yNum * 12 + mIdx;
        const yearsBack = Math.max(0, (latestMonthOrdinal - monthOrdinal) / 12);
        const realNetWorth = roundMoney(nw.netWorth * Math.pow(1 + (Number(annualInflationPct || 0) / 100), yearsBack));

        const completeness = (hasManagedAccounts || investments.length > 0 || assets.length > 0 || liabilities.length > 0)
            ? (portfolioAsOfCache.unvaluedCount > 0 ? "partial" : "complete")
            : (legacyLiquidity > 0 && isLatest ? "partial" : "missing");

        points.push({
            monthKey: mk,
            label,
            totalAssets: nw.totalAssets,
            totalLiabilities: nw.totalLiabilities,
            netWorth: nw.netWorth,
            realNetWorth,
            netWorthChange,
            netWorthGrowthPct,
            accountAssets: nw.accountAssets,
            portfolioValue: nw.portfolioValue,
            manualAssetsTotal: nw.manualAssetsTotal,
            income: monthIncome,
            expenses: monthSpent,
            cashFlow: roundMoney(monthIncome - monthSpent),
            savingsRate,
            completeness,
        });
    });

    return points;
}

/**
 * Compute all 10 Financial Health Metrics with explicit period & data-completeness metadata.
 * Never fabricates missing data as verified zero percentages/coverages.
 */
export function calculateFinancialHealthMetrics({
    allUserData = {},
    creditCards = [],
    viewYear,
    viewMonth,
    periodType = "month",
    annualInflationPct = 6,
}) {
    const expenseCats = mergeCategoryDefinitions(allUserData?.customCategories, { type: "expense", includeInactive: true });
    const periodInfo = resolveComparisonPeriods(periodType, viewYear, viewMonth);

    const currentFlow = aggregatePeriodCashFlow({
        monthKeys: periodInfo.currentKeys,
        allUserData,
        expenseCats,
    });
    const prevFlow = aggregatePeriodCashFlow({
        monthKeys: periodInfo.prevKeys,
        allUserData,
        expenseCats,
    });

    const viewedMonthKey = monthKey(viewMonth, viewYear);
    const timeline = buildNetWorthTimeline({
        allUserData,
        creditCards,
        upToMonthKey: viewedMonthKey,
        annualInflationPct,
    });

    const financialAccounts = allUserData?.financialAccounts || [];
    const legacyAccounts = allUserData?.accounts || {};
    const hasManagedAccounts = financialAccounts.length > 0;
    const unifiedTransactions = getUnifiedTransactions(allUserData, financialAccounts);
    const accountPos = computeAccountBalances(financialAccounts, unifiedTransactions);
    const legacyLiquid = roundMoney(
        Number(legacyAccounts?.Bank || 0) +
        Number(legacyAccounts?.Cash || 0) +
        Number(legacyAccounts?.Slice || 0)
    );

    const effectiveAccountAssets = hasManagedAccounts ? accountPos.totalAssets : legacyLiquid;
    const portfolioAnalytics = calculatePortfolioAnalytics({
        investments: allUserData?.investments || [],
        investmentTransactions: allUserData?.investmentTransactions || [],
    });

    const netWorthSummary = summarizeAssetsAndLiabilities({
        accountAssets: effectiveAccountAssets,
        accountLiabilities: hasManagedAccounts ? accountPos.totalLiabilities : 0,
        portfolioValue: portfolioAnalytics.currentPortfolioValue,
        assets: allUserData?.assets || [],
        liabilities: allUserData?.liabilities || [],
        creditCards,
    });

    const hasAssetRecords =
        hasManagedAccounts ||
        legacyLiquid > 0 ||
        (allUserData?.investments || []).length > 0 ||
        (allUserData?.assets || []).length > 0;
    const hasLiabilityRecords =
        accountPos.totalLiabilities > 0 ||
        (allUserData?.liabilities || []).length > 0 ||
        netWorthSummary.creditCardsOutstanding > 0;

    // Liquid Emergency Savings: active liquid accounts + unlinked emergency fund goals
    const liquidFromAccounts = hasManagedAccounts
        ? roundMoney(
            accountPos.accountsWithBalances
                .filter((a) => a.status !== "closed" && LIQUID_ACCOUNT_TYPES.has(a.type))
                .reduce((s, a) => s + Math.max(0, a.currentBalance), 0)
        )
        : legacyLiquid;

    const accountIdSet = new Set(financialAccounts.map((a) => a.id));
    const unlinkedEmergencyGoalsSaved = roundMoney(
        (allUserData?.savingsGoals || [])
            .filter((g) => g.goalType === "emergency_fund" && (!g.linkedAccountId || !accountIdSet.has(g.linkedAccountId)))
            .reduce((s, g) => s + Math.max(0, Number(g.savedAmount || 0)), 0)
    );
    const liquidEmergencySavings = roundMoney(liquidFromAccounts + unlinkedEmergencyGoalsSaved);

    // Essential monthly expense baseline: prefer viewed period avg essential, fallback to rolling historical essential avg
    let essentialMonthlyBaseline = currentFlow.avgMonthlyEssential;
    let essentialBaselineSource = "current_period";
    if (essentialMonthlyBaseline <= 0) {
        const rollingFlow = aggregatePeriodCashFlow({
            monthKeys: Object.keys(allUserData?.months || {}).filter((k) => k <= viewedMonthKey),
            allUserData,
            expenseCats,
        });
        if (rollingFlow.avgMonthlyEssential > 0) {
            essentialMonthlyBaseline = rollingFlow.avgMonthlyEssential;
            essentialBaselineSource = "historical_average";
        }
    }

    const emergencyCoverageMonths = essentialMonthlyBaseline > 0 && (hasManagedAccounts || legacyLiquid > 0 || unlinkedEmergencyGoalsSaved > 0)
        ? roundMoney(liquidEmergencySavings / essentialMonthlyBaseline)
        : null;

    // Ratios (null if denominator missing/zero)
    const debtToAssetRatio = hasAssetRecords && netWorthSummary.totalAssets > 0
        ? roundMoney((netWorthSummary.totalLiabilities / netWorthSummary.totalAssets) * 100)
        : null;

    const investmentAllocationPct = hasAssetRecords && netWorthSummary.totalAssets > 0
        ? roundMoney((netWorthSummary.portfolioValue / netWorthSummary.totalAssets) * 100)
        : null;

    // Net-worth growth across previous timeline point vs latest point
    const latestNwPoint = timeline[timeline.length - 1] || null;
    const prevCompareKey = periodInfo.prevKeys[periodInfo.prevKeys.length - 1];
    const baselinePoint = timeline.find((p) => p.monthKey === prevCompareKey) || (timeline.length >= 2 ? timeline[timeline.length - 2] : null);
    const nwGrowthDelta = latestNwPoint && baselinePoint
        ? roundMoney(latestNwPoint.netWorth - baselinePoint.netWorth)
        : null;
    const nwGrowthPct = latestNwPoint && baselinePoint && baselinePoint.netWorth !== 0
        ? roundMoney((nwGrowthDelta / Math.abs(baselinePoint.netWorth)) * 100)
        : null;

    const assetCompleteness = !hasAssetRecords
        ? "missing"
        : (portfolioAnalytics.unvaluedCount > 0 || (!hasManagedAccounts && legacyLiquid > 0))
            ? "partial"
            : "complete";

    const flowCompleteness = currentFlow.hasIncomeData && currentFlow.hasExpenseData
        ? "complete"
        : (currentFlow.hasIncomeData || currentFlow.hasExpenseData ? "partial" : "missing");

    const metrics = {
        totalAssets: {
            key: "totalAssets",
            label: "Total Assets",
            value: hasAssetRecords ? netWorthSummary.totalAssets : null,
            periodLabel: "As of " + periodInfo.currentLabel,
            completeness: assetCompleteness,
            completenessReason: !hasAssetRecords
                ? "Add financial accounts, investments, or physical assets."
                : portfolioAnalytics.unvaluedCount > 0
                    ? `${portfolioAnalytics.unvaluedCount} holding(s) valued at cost basis.`
                    : !hasManagedAccounts
                        ? "Using legacy Settings account balances."
                        : "Includes accounts, investments & physical assets.",
            breakdown: netWorthSummary,
        },
        totalLiabilities: {
            key: "totalLiabilities",
            label: "Total Liabilities",
            value: hasAssetRecords || hasLiabilityRecords ? netWorthSummary.totalLiabilities : null,
            periodLabel: "As of " + periodInfo.currentLabel,
            completeness: hasLiabilityRecords || hasManagedAccounts ? "complete" : (hasAssetRecords ? "partial" : "missing"),
            completenessReason: hasLiabilityRecords
                ? "Includes loans, loan accounts & active credit card dues."
                : hasManagedAccounts
                    ? "No active liabilities or card dues recorded."
                    : "No liability or loan accounts configured.",
        },
        netWorth: {
            key: "netWorth",
            label: "Net Worth",
            value: hasAssetRecords || hasLiabilityRecords ? netWorthSummary.netWorth : null,
            periodLabel: "As of " + periodInfo.currentLabel,
            completeness: assetCompleteness,
            completenessReason: "Net Worth = Total Assets − Total Liabilities.",
        },
        monthlySavingsRate: {
            key: "monthlySavingsRate",
            label: periodType === "month" ? "Monthly Savings Rate" : "Period Savings Rate",
            value: currentFlow.savingsRate,
            prevValue: prevFlow.savingsRate,
            periodLabel: periodInfo.currentLabel,
            completeness: currentFlow.hasIncomeData ? flowCompleteness : "missing",
            completenessReason: !currentFlow.hasIncomeData
                ? `No income entries recorded for ${periodInfo.currentLabel}.`
                : !currentFlow.hasExpenseData
                    ? "Income logged, but zero expense transactions in period."
                    : "Formula: (Income − Net Expenses) / Income × 100.",
            status: currentFlow.savingsRate === null
                ? "missing"
                : currentFlow.savingsRate >= 20
                    ? "healthy"
                    : currentFlow.savingsRate >= 10
                        ? "watch"
                        : "critical",
        },
        expenseToIncomeRatio: {
            key: "expenseToIncomeRatio",
            label: "Expense-to-Income Ratio",
            value: currentFlow.expenseRatio,
            prevValue: prevFlow.expenseRatio,
            periodLabel: periodInfo.currentLabel,
            completeness: currentFlow.hasIncomeData ? flowCompleteness : "missing",
            completenessReason: !currentFlow.hasIncomeData
                ? `No income logged in ${periodInfo.currentLabel} to compute ratio.`
                : "Formula: Net Expenses / Income × 100.",
            status: currentFlow.expenseRatio === null
                ? "missing"
                : currentFlow.expenseRatio <= 70
                    ? "healthy"
                    : currentFlow.expenseRatio <= 90
                        ? "watch"
                        : "critical",
        },
        debtToAssetRatio: {
            key: "debtToAssetRatio",
            label: "Debt-to-Asset Ratio",
            value: debtToAssetRatio,
            periodLabel: "As of " + periodInfo.currentLabel,
            completeness: debtToAssetRatio === null ? "missing" : assetCompleteness,
            completenessReason: debtToAssetRatio === null
                ? "Requires recorded assets > 0 to compute ratio."
                : "Formula: Total Liabilities / Total Assets × 100.",
            status: debtToAssetRatio === null
                ? "missing"
                : debtToAssetRatio <= 30
                    ? "healthy"
                    : debtToAssetRatio <= 50
                        ? "watch"
                        : "critical",
        },
        emergencyFundCoverage: {
            key: "emergencyFundCoverage",
            label: "Emergency Fund Coverage",
            value: emergencyCoverageMonths,
            liquidReserve: liquidEmergencySavings,
            essentialMonthlyBaseline,
            periodLabel: periodInfo.currentLabel,
            completeness: emergencyCoverageMonths === null
                ? "missing"
                : (essentialBaselineSource === "historical_average" || !hasManagedAccounts)
                    ? "partial"
                    : "complete",
            completenessReason: emergencyCoverageMonths === null
                ? "Requires liquid account/emergency balance and essential monthly expenses."
                : essentialBaselineSource === "historical_average"
                    ? "Uses rolling historical essential expense average."
                    : "Formula: Liquid Emergency Savings / Essential Monthly Expenses.",
            status: emergencyCoverageMonths === null
                ? "missing"
                : emergencyCoverageMonths >= 6
                    ? "healthy"
                    : emergencyCoverageMonths >= 3
                        ? "watch"
                        : "critical",
        },
        investmentAllocation: {
            key: "investmentAllocation",
            label: "Investment Allocation",
            value: investmentAllocationPct,
            portfolioValue: netWorthSummary.portfolioValue,
            assetMix: portfolioAnalytics.assetAllocation,
            periodLabel: "As of " + periodInfo.currentLabel,
            completeness: investmentAllocationPct === null ? "missing" : assetCompleteness,
            completenessReason: investmentAllocationPct === null
                ? "Requires recorded assets > 0."
                : "Share of Total Assets invested in portfolio holdings.",
        },
        monthlyCashFlow: {
            key: "monthlyCashFlow",
            label: periodType === "month" ? "Monthly Cash Flow" : "Period Cash Flow",
            value: currentFlow.hasIncomeData || currentFlow.hasExpenseData ? currentFlow.cashFlow : null,
            income: currentFlow.income,
            expenses: currentFlow.expenses,
            prevValue: prevFlow.hasIncomeData || prevFlow.hasExpenseData ? prevFlow.cashFlow : null,
            periodLabel: periodInfo.currentLabel,
            completeness: flowCompleteness,
            completenessReason: flowCompleteness === "missing"
                ? `No income or expense entries recorded in ${periodInfo.currentLabel}.`
                : "Net Cash Flow = Actual Income − Net Expenses.",
            status: flowCompleteness === "missing"
                ? "missing"
                : currentFlow.cashFlow >= 0
                    ? "healthy"
                    : "critical",
        },
        netWorthGrowth: {
            key: "netWorthGrowth",
            label: "Net-Worth Growth",
            value: nwGrowthDelta,
            pctValue: nwGrowthPct,
            baselinePeriod: baselinePoint?.label || null,
            periodLabel: baselinePoint ? `${baselinePoint.label} → ${periodInfo.currentLabel}` : periodInfo.currentLabel,
            completeness: timeline.length >= 2 && baselinePoint ? "complete" : "missing",
            completenessReason: timeline.length < 2
                ? "Needs at least 2 monthly snapshots to compute net-worth growth."
                : `Compared against ${baselinePoint?.label || "prior snapshot"}.`,
            status: nwGrowthDelta === null ? "missing" : nwGrowthDelta >= 0 ? "healthy" : "critical",
        },
    };

    return {
        periodInfo,
        currentFlow,
        prevFlow,
        metrics,
        timeline,
        portfolioAnalytics,
    };
}

/**
 * Deterministic Financial Insights Engine comparing actual records across periods.
 */
export function generateFinancialInsights({
    allUserData = {},
    creditCards = [],
    viewYear,
    viewMonth,
    periodType = "month",
    budgetAnalytics = null,
    currencySymbol = "₹",
}) {
    const health = calculateFinancialHealthMetrics({
        allUserData,
        creditCards,
        viewYear,
        viewMonth,
        periodType,
    });

    const { periodInfo, currentFlow, prevFlow, metrics } = health;
    const insights = [];

    // 1. Spending comparison vs previous period
    if (currentFlow.hasExpenseData && prevFlow.hasExpenseData && prevFlow.expenses > 0) {
        const diff = roundMoney(currentFlow.expenses - prevFlow.expenses);
        const pct = roundMoney((diff / prevFlow.expenses) * 100);
        if (Math.abs(pct) >= 5) {
            insights.push({
                id: "spending-trend",
                category: "spending",
                severity: diff > 0 ? "warning" : "positive",
                periodLabel: `${periodInfo.currentLabel} vs ${periodInfo.prevLabel}`,
                title: diff > 0 ? `Spending increased by ${Math.abs(pct).toFixed(1)}%` : `Spending decreased by ${Math.abs(pct).toFixed(1)}%`,
                detail: `${currencySymbol}${Math.round(currentFlow.expenses).toLocaleString()} spent in ${periodInfo.currentLabel} compared with ${currencySymbol}${Math.round(prevFlow.expenses).toLocaleString()} in ${periodInfo.prevLabel}.`,
                deltaAmount: diff,
                deltaPct: pct,
            });
        }
    }

    // 2. Savings rate comparison
    if (metrics.monthlySavingsRate.value !== null && metrics.monthlySavingsRate.prevValue !== null) {
        const ppDelta = roundMoney(metrics.monthlySavingsRate.value - metrics.monthlySavingsRate.prevValue);
        if (Math.abs(ppDelta) >= 1) {
            insights.push({
                id: "savings-rate-trend",
                category: "savings",
                severity: ppDelta >= 0 ? "positive" : "warning",
                periodLabel: `${periodInfo.currentLabel} vs ${periodInfo.prevLabel}`,
                title: ppDelta >= 0 ? `Savings rate improved by ${ppDelta.toFixed(1)} pts` : `Savings rate declined by ${Math.abs(ppDelta).toFixed(1)} pts`,
                detail: `Moved from ${metrics.monthlySavingsRate.prevValue.toFixed(1)}% in ${periodInfo.prevLabel} to ${metrics.monthlySavingsRate.value.toFixed(1)}% in ${periodInfo.currentLabel}.`,
                deltaPct: ppDelta,
            });
        }
    }

    // 3. Highest spending category
    if (currentFlow.sortedCategories.length > 0) {
        const top = currentFlow.sortedCategories[0];
        const prevTopAmt = prevFlow.categoryTotals[top.category] || 0;
        insights.push({
            id: "top-spending-category",
            category: "category",
            severity: "info",
            periodLabel: periodInfo.currentLabel,
            title: `Highest spending category: ${top.category} (${top.sharePct.toFixed(0)}%)`,
            detail: `${currencySymbol}${Math.round(top.amount).toLocaleString()} spent on ${top.category}${prevTopAmt > 0 ? ` (prev: ${currencySymbol}${Math.round(prevTopAmt).toLocaleString()})` : ""}.`,
        });
    }

    // 4. Unusual spending pattern detection (vs trailing 3+ active baseline months)
    const expenseCats = mergeCategoryDefinitions(allUserData?.customCategories, { type: "expense", includeInactive: true });
    const firstCurKey = periodInfo.currentKeys[0];
    const priorMonthKeys = Object.keys(allUserData?.months || {})
        .filter((k) => k < firstCurKey && sumExpenses(allUserData.months[k]?.expenses || []) > 0)
        .sort()
        .slice(-6);

    if (periodType === "month" && priorMonthKeys.length >= 2 && currentFlow.hasExpenseData) {
        const baselineByCat = {};
        const baselineCountsByCat = {};
        priorMonthKeys.forEach((mk) => {
            const mFlow = aggregatePeriodCashFlow({ monthKeys: [mk], allUserData, expenseCats });
            Object.entries(mFlow.categoryTotals).forEach(([cat, val]) => {
                if (val <= 0) return;
                baselineByCat[cat] = (baselineByCat[cat] || 0) + val;
                baselineCountsByCat[cat] = (baselineCountsByCat[cat] || 0) + 1;
            });
        });

        currentFlow.sortedCategories.forEach((catItem) => {
            const count = baselineCountsByCat[catItem.category] || 0;
            if (count >= 2) {
                const avg = baselineByCat[catItem.category] / count;
                if (avg > 0 && catItem.amount >= avg * 1.5 && (catItem.amount - avg) >= 500) {
                    const mult = (catItem.amount / avg).toFixed(1);
                    insights.push({
                        id: `unusual-${catItem.category}`,
                        category: "anomaly",
                        severity: "warning",
                        periodLabel: periodInfo.currentLabel,
                        title: `Unusual spike in ${catItem.category} (${mult}× trailing avg)`,
                        detail: `${currencySymbol}${Math.round(catItem.amount).toLocaleString()} vs trailing ${count}-month average of ${currencySymbol}${Math.round(avg).toLocaleString()}.`,
                    });
                }
            }
        });
    }

    // 5. Budget status alert insight
    if (budgetAnalytics && periodType === "month") {
        if (budgetAnalytics.overallStatus === "exceeded") {
            insights.push({
                id: "budget-status-exceeded",
                category: "budget",
                severity: "danger",
                periodLabel: periodInfo.currentLabel,
                title: "Monthly budget exceeded",
                detail: `${currencySymbol}${Math.round(currentFlow.expenses).toLocaleString()} spent exceeds configured available limit.`,
            });
        } else if (budgetAnalytics.overallStatus === "approaching") {
            insights.push({
                id: "budget-status-approaching",
                category: "budget",
                severity: "warning",
                periodLabel: periodInfo.currentLabel,
                title: "Approaching monthly budget limit",
                detail: "More than 80% of available monthly budget has been utilized.",
            });
        }
    }

    // 6. Emergency fund progress
    if (metrics.emergencyFundCoverage.value !== null) {
        const cov = metrics.emergencyFundCoverage.value;
        insights.push({
            id: "emergency-fund-coverage",
            category: "emergency",
            severity: cov >= 6 ? "positive" : cov >= 3 ? "info" : "warning",
            periodLabel: periodInfo.currentLabel,
            title: `Emergency fund covers ${cov.toFixed(1)} months of essential expenses`,
            detail: cov >= 6
                ? "Meets standard 6-month liquid reserve target."
                : cov >= 3
                    ? "Solid base above 3 months; building toward 6-month target."
                    : "Liquid reserves are below a 3-month essential expense buffer.",
        });
    }

    // 7. Investment contributions comparison
    if (currentFlow.investmentContributions > 0 || prevFlow.investmentContributions > 0) {
        const invDiff = roundMoney(currentFlow.investmentContributions - prevFlow.investmentContributions);
        if (invDiff !== 0 && prevFlow.investmentContributions > 0) {
            const invPct = roundMoney((invDiff / prevFlow.investmentContributions) * 100);
            insights.push({
                id: "investment-contrib-trend",
                category: "investments",
                severity: invDiff >= 0 ? "positive" : "info",
                periodLabel: `${periodInfo.currentLabel} vs ${periodInfo.prevLabel}`,
                title: invDiff > 0 ? `Investment contributions increased by ${invPct.toFixed(1)}%` : `Investment contributions decreased by ${Math.abs(invPct).toFixed(1)}%`,
                detail: `${currencySymbol}${Math.round(currentFlow.investmentContributions).toLocaleString()} deployed vs ${currencySymbol}${Math.round(prevFlow.investmentContributions).toLocaleString()} in ${periodInfo.prevLabel}.`,
            });
        } else if (currentFlow.investmentContributions > 0) {
            insights.push({
                id: "investment-contrib-active",
                category: "investments",
                severity: "positive",
                periodLabel: periodInfo.currentLabel,
                title: `Invested ${currencySymbol}${Math.round(currentFlow.investmentContributions).toLocaleString()} in ${periodInfo.currentLabel}`,
                detail: "Consistent capital deployment builds long-term net worth.",
            });
        }
    }

    // 8. Debt reduction insight (repayments or net liability drop)
    if (currentFlow.debtRepayments > 0) {
        insights.push({
            id: "debt-repayment-progress",
            category: "debt",
            severity: "positive",
            periodLabel: periodInfo.currentLabel,
            title: `Debt repayments reduced balances by ${currencySymbol}${Math.round(currentFlow.debtRepayments).toLocaleString()}`,
            detail: "Tracked debt repayments lower ongoing liability exposure.",
        });
    }

    // 9. Net-worth change insight
    if (metrics.netWorthGrowth.value !== null && metrics.netWorthGrowth.value !== 0) {
        const nwDelta = metrics.netWorthGrowth.value;
        insights.push({
            id: "net-worth-change",
            category: "net_worth",
            severity: nwDelta >= 0 ? "positive" : "warning",
            periodLabel: metrics.netWorthGrowth.periodLabel,
            title: nwDelta >= 0
                ? `Net worth grew by ${currencySymbol}${Math.round(nwDelta).toLocaleString()}${metrics.netWorthGrowth.pctValue !== null ? ` (+${metrics.netWorthGrowth.pctValue.toFixed(1)}%)` : ""}`
                : `Net worth declined by ${currencySymbol}${Math.round(Math.abs(nwDelta)).toLocaleString()}`,
            detail: `Net Worth stands at ${currencySymbol}${Math.round(metrics.netWorth.value || 0).toLocaleString()}.`,
        });
    }

    return { health, insights };
}
