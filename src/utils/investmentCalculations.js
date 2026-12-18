import {
    INVESTMENT_ASSET_CLASSES,
    INVESTMENT_TRANSACTION_TYPES,
    GOAL_TYPES,
} from "./constants";
import { toLocalDateString } from "./formatters";

const ASSET_CLASS_META = Object.fromEntries(INVESTMENT_ASSET_CLASSES.map((c) => [c.id, c]));
const INV_TX_SET = new Set(INVESTMENT_TRANSACTION_TYPES.map((t) => t.id));
const GOAL_TYPE_SET = new Set(GOAL_TYPES.map((g) => g.id));

const MS_PER_DAY = 86400000;

/**
 * Round monetary quantities strictly to 2 decimal places (integer-cent safe).
 */
export function roundMoney(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    const scaled = Math.round((n + Math.sign(n) * 1e-12) * 100) / 100;
    return Math.abs(scaled) < 0.005 ? 0 : scaled;
}

/**
 * Round holding units cleanly to 6 decimal places to prevent floating-point dust.
 */
export function roundUnits(units) {
    const n = Number(units);
    if (!Number.isFinite(n)) return 0;
    const scaled = Math.round((n + Math.sign(n) * 1e-12) * 1000000) / 1000000;
    return Math.abs(scaled) < 1e-7 ? 0 : scaled;
}

function parseUtcDayNumber(dateStr) {
    if (typeof dateStr !== "string") return null;
    const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10) - 1;
    const d = parseInt(match[3], 10);
    return Math.floor(Date.UTC(y, m, d) / MS_PER_DAY);
}

/**
 * Map legacy investment `type` or freeform strings to canonical asset class keys.
 */
export function normalizeAssetClass(rawClass) {
    const key = String(rawClass || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (ASSET_CLASS_META[key]) return key;
    const aliases = {
        stock: "stocks",
        equity: "stocks",
        shares: "stocks",
        mutual_fund: "mutual_funds",
        mf: "mutual_funds",
        etf: "etfs",
        fd: "fixed_deposit",
        fixed_deposits: "fixed_deposit",
        rd: "recurring_deposit",
        recurring_deposits: "recurring_deposit",
        bond: "bonds",
        sovereign_gold: "gold",
        sgb: "gold",
        property: "real_estate",
        other: "custom",
    };
    return aliases[key] || "custom";
}

export function normalizeInvestmentTransactionType(rawType) {
    const key = String(rawType || "buy").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (INV_TX_SET.has(key)) return key;
    return "buy";
}

// ═════════════════════════════════════════════════════════════
// 1. FINANCIAL GOALS & SAVINGS CALCULATIONS
// ═════════════════════════════════════════════════════════════

/**
 * Calculate comprehensive progress & required monthly contribution for a financial goal.
 */
export function calculateGoalMetrics(goal, referenceDateStr = null) {
    if (!goal) {
        return {
            targetAmount: 0,
            savedAmount: 0,
            remainingAmount: 0,
            progressPct: 0,
            monthsRemaining: 0,
            requiredMonthlyContribution: 0,
            isCompleted: false,
            isOverdue: false,
            isOnTrack: true,
        };
    }

    const refStr = referenceDateStr || toLocalDateString(new Date());
    const refDay = parseUtcDayNumber(refStr) ?? Math.floor(Date.now() / MS_PER_DAY);
    const targetAmount = roundMoney(Math.max(0, Number(goal.targetAmount || 0)));
    const savedAmount = roundMoney(Math.max(0, Number(goal.savedAmount || 0)));
    const remainingAmount = roundMoney(Math.max(0, targetAmount - savedAmount));
    const progressPct = targetAmount > 0 ? Math.min(100, (savedAmount / targetAmount) * 100) : 0;
    const isCompleted = goal.status === "completed" || (targetAmount > 0 && savedAmount >= targetAmount);

    let monthsRemaining = 0;
    let isOverdue = false;

    if (goal.deadline && !isCompleted) {
        const deadlineDay = parseUtcDayNumber(goal.deadline);
        if (deadlineDay !== null) {
            const diffDays = deadlineDay - refDay;
            if (diffDays < 0) {
                isOverdue = true;
                monthsRemaining = 1;
            } else {
                // Convert days cleanly to fractional calendar months, minimum 1 month if deadline > 0 days away
                monthsRemaining = Math.max(1, diffDays / 30.4375);
            }
        }
    }

    let requiredMonthlyContribution = 0;
    if (!isCompleted && remainingAmount > 0) {
        if (goal.deadline) {
            requiredMonthlyContribution = roundMoney(remainingAmount / Math.max(1, monthsRemaining));
        } else if (Number(goal.monthlyContribution) > 0) {
            requiredMonthlyContribution = roundMoney(Number(goal.monthlyContribution));
        }
    }

    const plannedMonthly = Number(goal.monthlyContribution || 0);
    const isOnTrack = isCompleted || !isOverdue && (plannedMonthly === 0 || plannedMonthly >= requiredMonthlyContribution);

    return {
        goalType: GOAL_TYPE_SET.has(goal.goalType) ? goal.goalType : "custom",
        priority: goal.priority || "medium",
        status: isCompleted ? "completed" : (goal.status === "paused" ? "paused" : "active"),
        targetAmount,
        savedAmount,
        remainingAmount,
        progressPct,
        monthsRemaining: Math.ceil(monthsRemaining),
        requiredMonthlyContribution,
        plannedMonthlyContribution: roundMoney(plannedMonthly),
        isCompleted,
        isOverdue,
        isOnTrack,
    };
}

/**
 * Summarize portfolio of savings goals plus contribution history from expenses ledger.
 */
export function summarizeFinancialGoals(goals = [], allUserData = {}, referenceDateStr = null) {
    const contributionsByGoalId = new Map();
    const contributionsByName = new Map();

    Object.entries(allUserData?.months || {}).forEach(([, slice]) => {
        (slice?.expenses || []).forEach((exp) => {
            if (!exp) return;
            const isSaving = exp.category === "Savings" || exp.type === "savings_contribution";
            if (!isSaving) return;
            const item = {
                id: exp.id,
                date: exp.date || "",
                amount: roundMoney(exp.amount),
                goalId: exp.goalId || "",
                goalName: exp.subCategory || exp.name || "",
                accountName: exp.accountName || "",
                note: exp.note || "",
            };
            if (item.goalId) {
                if (!contributionsByGoalId.has(item.goalId)) contributionsByGoalId.set(item.goalId, []);
                contributionsByGoalId.get(item.goalId).push(item);
            } else if (item.goalName) {
                const key = item.goalName.trim().toLowerCase();
                if (!contributionsByName.has(key)) contributionsByName.set(key, []);
                contributionsByName.get(key).push(item);
            }
        });
    });

    const enriched = (goals || []).map((g) => {
        const metrics = calculateGoalMetrics(g, referenceDateStr);
        const byId = contributionsByGoalId.get(g.id) || [];
        const byName = contributionsByName.get(String(g.name || "").trim().toLowerCase()) || [];
        const contributionHistory = [...byId, ...byName].sort((a, b) =>
            String(b.date || "").localeCompare(String(a.date || ""))
        );
        return {
            ...g,
            ...metrics,
            contributionHistory,
        };
    });

    let totalTarget = 0;
    let totalSaved = 0;
    let activeCount = 0;
    let completedCount = 0;
    let totalRequiredMonthly = 0;

    enriched.forEach((g) => {
        totalTarget = roundMoney(totalTarget + g.targetAmount);
        totalSaved = roundMoney(totalSaved + g.savedAmount);
        if (g.isCompleted) {
            completedCount += 1;
        } else if (g.status === "active") {
            activeCount += 1;
            totalRequiredMonthly = roundMoney(totalRequiredMonthly + g.requiredMonthlyContribution);
        }
    });

    return {
        goals: enriched,
        totalTarget,
        totalSaved,
        overallProgressPct: totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0,
        activeCount,
        completedCount,
        totalRequiredMonthly,
    };
}

// ═════════════════════════════════════════════════════════════
// 2. INVESTMENT PORTFOLIO ENGINE (XIRR, CAGR, P&L, ALLOCATION)
// ═════════════════════════════════════════════════════════════

/**
 * Compute Extended Internal Rate of Return (XIRR) for irregular dated cash flows.
 * Each item: `{ date: "YYYY-MM-DD", amount: number }`
 * Investor outflows (buys, deposits, fees) must be negative; inflows (sells, dividends, terminal value) positive.
 */
export function computeXIRR(cashFlows = []) {
    const cleaned = (cashFlows || [])
        .map((cf) => ({
            day: parseUtcDayNumber(cf?.date),
            amount: Number(cf?.amount || 0),
        }))
        .filter((cf) => cf.day !== null && Number.isFinite(cf.amount) && Math.abs(cf.amount) > 1e-6)
        .sort((a, b) => a.day - b.day);

    if (cleaned.length < 2) {
        return { rate: null, annualizedPct: null, status: "no_cashflows" };
    }

    let hasPositive = false;
    let hasNegative = false;
    for (const cf of cleaned) {
        if (cf.amount > 0) hasPositive = true;
        if (cf.amount < 0) hasNegative = true;
    }
    if (!hasPositive || !hasNegative) {
        return { rate: null, annualizedPct: null, status: "no_cashflows" };
    }

    const minDay = cleaned[0].day;
    const maxDay = cleaned[cleaned.length - 1].day;
    if (maxDay - minDay < 1) {
        return { rate: null, annualizedPct: null, status: "insufficient_period" };
    }

    const flows = cleaned.map((cf) => ({
        t: (cf.day - minDay) / 365,
        amount: cf.amount,
    }));

    const npv = (rate) => {
        if (rate <= -1) return Number.POSITIVE_INFINITY;
        let sum = 0;
        for (const f of flows) {
            sum += f.amount / Math.pow(1 + rate, f.t);
        }
        return sum;
    };

    const dnpv = (rate) => {
        if (rate <= -1) return Number.NaN;
        let sum = 0;
        for (const f of flows) {
            if (f.t === 0) continue;
            sum -= (f.t * f.amount) / Math.pow(1 + rate, f.t + 1);
        }
        return sum;
    };

    // Pass 1: Newton-Raphson across multiple initial guesses
    for (const initialGuess of [0.1, 0.0, 0.25, -0.25]) {
        let r = initialGuess;
        for (let iter = 0; iter < 60; iter++) {
            const val = npv(r);
            if (!Number.isFinite(val)) break;
            if (Math.abs(val) < 1e-6) {
                return { rate: r, annualizedPct: roundMoney(r * 100), status: "ok" };
            }
            const deriv = dnpv(r);
            if (!Number.isFinite(deriv) || Math.abs(deriv) < 1e-10) break;
            const next = r - val / deriv;
            if (next <= -0.9999 || next > 100) break;
            if (Math.abs(next - r) < 1e-8 && Math.abs(npv(next)) < 1e-4) {
                return { rate: next, annualizedPct: roundMoney(next * 100), status: "ok" };
            }
            r = next;
        }
    }

    // Pass 2: Guaranteed bracketed bisection scan in [-0.99, 10]
    const grid = [-0.99, -0.9, -0.75, -0.5, -0.25, 0, 0.1, 0.25, 0.5, 1, 2, 5, 10];
    for (let i = 0; i < grid.length - 1; i++) {
        let lo = grid[i];
        let hi = grid[i + 1];
        let flo = npv(lo);
        let fhi = npv(hi);
        if (!Number.isFinite(flo) || !Number.isFinite(fhi)) continue;
        if (Math.abs(flo) < 1e-6) return { rate: lo, annualizedPct: roundMoney(lo * 100), status: "ok" };
        if (flo * fhi > 0) continue;

        for (let step = 0; step < 80; step++) {
            const mid = (lo + hi) / 2;
            const fmid = npv(mid);
            if (Math.abs(fmid) < 1e-6 || Math.abs(hi - lo) < 1e-9) {
                return { rate: mid, annualizedPct: roundMoney(mid * 100), status: "ok" };
            }
            if (flo * fmid <= 0) {
                hi = mid;
                fhi = fmid;
            } else {
                lo = mid;
                flo = fmid;
            }
        }
    }

    return { rate: null, annualizedPct: null, status: "not_converged" };
}

/**
 * Compute Compound Annual Growth Rate (CAGR) over exact day span.
 * Returns percentage (e.g. 12.5 for 12.5%) or null if span < 1 day / non-positive capital.
 */
export function computeCAGR(beginValue, endValue, startDateStr, endDateStr) {
    const startDay = parseUtcDayNumber(startDateStr);
    const endDay = parseUtcDayNumber(endDateStr);
    if (startDay === null || endDay === null) return null;
    const days = endDay - startDay;
    if (days < 1 || beginValue <= 0 || endValue <= 0) return null;
    const years = days / 365;
    // Prevent extreme distortion on very short holdings (< 7 days) unless closed
    if (years < 1 / 365) return null;
    const cagr = Math.pow(endValue / beginValue, 1 / years) - 1;
    return Number.isFinite(cagr) ? roundMoney(cagr * 100) : null;
}

/**
 * Compute deterministic per-holding metrics strictly from transaction ledger + manual valuation.
 */
export function computeHoldingMetrics(holding, transactions = [], asOfDateStr = null) {
    const todayStr = asOfDateStr || toLocalDateString(new Date());
    const assetClass = normalizeAssetClass(holding?.assetClass || holding?.type);
    const classMeta = ASSET_CLASS_META[assetClass] || ASSET_CLASS_META.custom;
    const valuationMode = holding?.valuationMode || classMeta.defaultValuationMode || "total_value";

    let txList = (transactions || []).filter((tx) => tx && tx.holdingId === holding?.id);

    // Seamless backward compatibility: legacy simple investment docs without child transactions
    if (txList.length === 0 && Number(holding?.amount) > 0) {
        txList = [
            {
                id: `legacy-${holding.id}`,
                holdingId: holding.id,
                type: "buy",
                amount: Number(holding.amount),
                units: Number(holding.units || 0),
                pricePerUnit: Number(holding.pricePerUnit || 0),
                fees: 0,
                date: holding.date || holding.createdAt || todayStr,
            },
        ];
    }

    const TX_ORDER = {
        buy: 0,
        sip: 0,
        deposit: 0,
        corporate_action: 1,
        interest: 2,
        dividend: 2,
        sell: 3,
        withdrawal: 3,
        fee: 4,
    };

    const sortedTx = [...txList].sort((a, b) => {
        const cmp = String(a.date || "").localeCompare(String(b.date || ""));
        if (cmp !== 0) return cmp;
        const oa = TX_ORDER[normalizeInvestmentTransactionType(a.type)] ?? 5;
        const ob = TX_ORDER[normalizeInvestmentTransactionType(b.type)] ?? 5;
        return oa - ob;
    });

    let unitsHeld = 0;
    let costBasis = 0;
    let grossInvested = 0;
    let totalProceeds = 0;
    let realisedPnL = 0;
    let dividendIncome = 0;
    let interestIncome = 0;
    let standaloneFees = 0;
    let totalFees = 0;
    let usesUnits = false;
    let firstTxDate = null;
    const cashFlows = [];

    for (const tx of sortedTx) {
        const type = normalizeInvestmentTransactionType(tx.type);
        const amount = roundMoney(Number(tx.amount || 0));
        const units = roundUnits(Number(tx.units || 0));
        const fees = roundMoney(Number(tx.fees || 0));
        const date = tx.date || todayStr;
        if (!firstTxDate) firstTxDate = date;

        if (type === "buy" || type === "sip" || type === "deposit") {
            if (units > 0) {
                usesUnits = true;
                unitsHeld = roundUnits(unitsHeld + units);
            }
            const derivedAmount = amount > 0
                ? amount
                : roundMoney(units * Number(tx.pricePerUnit || 0));
            const outlay = roundMoney(derivedAmount + fees);
            costBasis = roundMoney(costBasis + outlay);
            grossInvested = roundMoney(grossInvested + outlay);
            totalFees = roundMoney(totalFees + fees);
            if (outlay > 0) {
                cashFlows.push({ date, amount: -outlay });
            }
        } else if (type === "corporate_action") {
            const actionKind = tx.actionType || "bonus";
            if (actionKind === "split" && Number(tx.splitRatio) > 0 && unitsHeld > 0) {
                usesUnits = true;
                unitsHeld = roundUnits(unitsHeld * Number(tx.splitRatio));
            } else if (Number(tx.unitDelta)) {
                usesUnits = true;
                unitsHeld = roundUnits(Math.max(0, unitsHeld + Number(tx.unitDelta)));
            }
            if (amount > 0) {
                // Cash payout in lieu (e.g. fractional split settlement)
                totalProceeds = roundMoney(totalProceeds + amount);
                realisedPnL = roundMoney(realisedPnL + amount);
                cashFlows.push({ date, amount });
            }
        } else if (type === "sell" || type === "withdrawal") {
            const derivedAmount = amount > 0
                ? amount
                : roundMoney(units * Number(tx.pricePerUnit || 0));
            const netProceeds = roundMoney(derivedAmount - fees);
            totalProceeds = roundMoney(totalProceeds + netProceeds);
            totalFees = roundMoney(totalFees + fees);

            if (usesUnits && units > 0 && unitsHeld > 0) {
                const soldUnits = Math.min(unitsHeld, units);
                const avgCost = costBasis / unitsHeld;
                const costSold = soldUnits >= unitsHeld ? costBasis : roundMoney(soldUnits * avgCost);
                realisedPnL = roundMoney(realisedPnL + (netProceeds - costSold));
                unitsHeld = roundUnits(Math.max(0, unitsHeld - soldUnits));
                costBasis = unitsHeld === 0 ? 0 : roundMoney(Math.max(0, costBasis - costSold));
            } else {
                const costRemoved = Math.min(costBasis, derivedAmount);
                realisedPnL = roundMoney(realisedPnL + (netProceeds - costRemoved));
                costBasis = roundMoney(Math.max(0, costBasis - costRemoved));
            }
            if (netProceeds !== 0) {
                cashFlows.push({ date, amount: netProceeds });
            }
        } else if (type === "dividend" || type === "interest") {
            const netIncome = roundMoney(amount - fees);
            totalFees = roundMoney(totalFees + fees);
            if (type === "dividend") dividendIncome = roundMoney(dividendIncome + netIncome);
            else interestIncome = roundMoney(interestIncome + netIncome);

            if (tx.reinvested) {
                // Reinvested income increases costBasis to mirror compounding principal without fake cash inflow
                costBasis = roundMoney(costBasis + netIncome);
            } else if (netIncome > 0) {
                totalProceeds = roundMoney(totalProceeds + netIncome);
                cashFlows.push({ date, amount: netIncome });
            }
        } else if (type === "fee") {
            standaloneFees = roundMoney(standaloneFees + amount);
            totalFees = roundMoney(totalFees + amount);
            if (amount > 0) {
                cashFlows.push({ date, amount: -amount });
            }
        }
    }

    const avgPurchasePrice = usesUnits && unitsHeld > 0
        ? roundMoney(costBasis / unitsHeld)
        : costBasis;

    const isPositionClosed = (usesUnits && unitsHeld === 0 && costBasis === 0) || (!usesUnits && costBasis === 0 && grossInvested > 0);
    const hasManualPrice = valuationMode === "per_unit" && holding?.currentPrice !== null && holding?.currentPrice !== undefined && Number(holding.currentPrice) >= 0;
    const hasManualTotal = holding?.currentValue !== null && holding?.currentValue !== undefined && Number(holding.currentValue) >= 0;
    const hasManualValuation = isPositionClosed || (valuationMode === "per_unit" ? hasManualPrice : hasManualTotal);

    let currentValue = costBasis;
    if (isPositionClosed) {
        currentValue = 0;
    } else if (valuationMode === "per_unit" && hasManualPrice && usesUnits) {
        currentValue = roundMoney(unitsHeld * Number(holding.currentPrice));
    } else if (hasManualTotal) {
        currentValue = roundMoney(Number(holding.currentValue));
    } else if (hasManualPrice && !usesUnits) {
        currentValue = roundMoney(Number(holding.currentPrice));
    }

    const unrealisedPnL = isPositionClosed ? 0 : roundMoney(currentValue - costBasis);
    const totalPnL = roundMoney(realisedPnL + unrealisedPnL + dividendIncome + interestIncome - standaloneFees);
    const absoluteReturnPct = grossInvested > 0 ? roundMoney((totalPnL / grossInvested) * 100) : 0;

    const xirrFlows = [...cashFlows];
    if (currentValue > 0) {
        xirrFlows.push({ date: holding?.lastValuedAt || todayStr, amount: currentValue });
    }
    const xirr = computeXIRR(xirrFlows);
    const cagrPct = firstTxDate && grossInvested > 0 && (currentValue + totalProceeds) > 0
        ? computeCAGR(grossInvested, currentValue + totalProceeds, firstTxDate, todayStr)
        : null;

    return {
        ...holding,
        assetClass,
        assetClassLabel: classMeta.label,
        assetColor: classMeta.color,
        valuationMode,
        usesUnits,
        unitsHeld,
        avgPurchasePrice,
        investedCapital: costBasis,
        grossInvested,
        totalProceeds,
        currentValue,
        hasManualValuation,
        isPositionClosed,
        realisedPnL,
        unrealisedPnL,
        dividendIncome,
        interestIncome,
        totalFees,
        totalPnL,
        absoluteReturnPct,
        xirr,
        cagrPct,
        transactionCount: sortedTx.length,
        cashFlows,
    };
}

/**
 * Aggregate portfolio metrics, asset allocation, monthly contributions,
 * chronological performance history, and portfolio XIRR.
 */
export function calculatePortfolioAnalytics({
    investments = [],
    investmentTransactions = [],
    asOfDate = null,
}) {
    const todayStr = asOfDate || toLocalDateString(new Date());

    const holdingMetrics = (investments || []).map((inv) =>
        computeHoldingMetrics(inv, investmentTransactions, todayStr)
    );

    let totalInvestedCapital = 0;
    let grossInvested = 0;
    let currentPortfolioValue = 0;
    let realisedPnL = 0;
    let unrealisedPnL = 0;
    let dividendIncome = 0;
    let interestIncome = 0;
    let totalFees = 0;
    let unvaluedCount = 0;
    const allPortfolioFlows = [];

    const allocationMap = new Map();

    holdingMetrics.forEach((h) => {
        totalInvestedCapital = roundMoney(totalInvestedCapital + h.investedCapital);
        grossInvested = roundMoney(grossInvested + h.grossInvested);
        currentPortfolioValue = roundMoney(currentPortfolioValue + h.currentValue);
        realisedPnL = roundMoney(realisedPnL + h.realisedPnL);
        unrealisedPnL = roundMoney(unrealisedPnL + h.unrealisedPnL);
        dividendIncome = roundMoney(dividendIncome + h.dividendIncome);
        interestIncome = roundMoney(interestIncome + h.interestIncome);
        totalFees = roundMoney(totalFees + h.totalFees);
        if (!h.hasManualValuation && !h.isPositionClosed) {
            unvaluedCount += 1;
        }
        allPortfolioFlows.push(...h.cashFlows);

        if (h.currentValue > 0 || h.investedCapital > 0) {
            const cur = allocationMap.get(h.assetClass) || {
                assetClass: h.assetClass,
                label: h.assetClassLabel,
                color: h.assetColor,
                value: 0,
                invested: 0,
                pnl: 0,
            };
            cur.value = roundMoney(cur.value + h.currentValue);
            cur.invested = roundMoney(cur.invested + h.investedCapital);
            cur.pnl = roundMoney(cur.pnl + h.unrealisedPnL);
            allocationMap.set(h.assetClass, cur);
        }
    });

    const totalPnL = roundMoney(
        holdingMetrics.reduce((s, h) => s + h.totalPnL, 0)
    );
    const absoluteReturnPct = grossInvested > 0 ? roundMoney((totalPnL / grossInvested) * 100) : 0;

    const portfolioXirrFlows = [...allPortfolioFlows];
    if (currentPortfolioValue > 0) {
        portfolioXirrFlows.push({ date: todayStr, amount: currentPortfolioValue });
    }
    const portfolioXirr = computeXIRR(portfolioXirrFlows);

    const earliestDate = allPortfolioFlows
        .map((f) => f.date)
        .filter(Boolean)
        .sort()[0] || null;

    const totalProceeds = roundMoney(holdingMetrics.reduce((s, h) => s + h.totalProceeds, 0));
    const portfolioCagrPct = earliestDate && grossInvested > 0 && (currentPortfolioValue + totalProceeds) > 0
        ? computeCAGR(grossInvested, currentPortfolioValue + totalProceeds, earliestDate, todayStr)
        : null;

    const assetAllocation = Array.from(allocationMap.values())
        .map((a) => ({
            ...a,
            allocationPct: currentPortfolioValue > 0 ? roundMoney((a.value / currentPortfolioValue) * 100) : 0,
        }))
        .sort((a, b) => b.value - a.value);

    // Monthly investment contributions (buy + sip + deposit)
    const monthlyContribMap = new Map();
    const txSource = (investmentTransactions || []).length > 0
        ? investmentTransactions
        : holdingMetrics.flatMap((h) => h.cashFlows.filter((f) => f.amount < 0).map((f) => ({
            type: "buy",
            date: f.date,
            amount: Math.abs(f.amount),
        })));

    txSource.forEach((tx) => {
        const t = normalizeInvestmentTransactionType(tx?.type);
        if (t !== "buy" && t !== "sip" && t !== "deposit") return;
        const mKey = typeof tx.date === "string" && tx.date.length >= 7 ? tx.date.slice(0, 7) : "";
        if (!mKey) return;
        const entry = monthlyContribMap.get(mKey) || { monthKey: mKey, amount: 0, count: 0 };
        entry.amount = roundMoney(entry.amount + Number(tx.amount || 0) + Number(tx.fees || 0));
        entry.count += 1;
        monthlyContribMap.set(mKey, entry);
    });

    const monthlyContributions = Array.from(monthlyContribMap.values()).sort((a, b) =>
        a.monthKey.localeCompare(b.monthKey)
    );

    // Performance timeline over chronological monthly checkpoints (invested cost basis vs valuation)
    const txByMonth = new Map();
    const effectiveTxs = [];
    (investments || []).forEach((inv) => {
        const linked = (investmentTransactions || []).filter((tx) => tx && tx.holdingId === inv.id);
        if (linked.length === 0 && Number(inv.amount) > 0) {
            effectiveTxs.push({
                holdingId: inv.id,
                type: "buy",
                amount: Number(inv.amount),
                units: Number(inv.units || 0),
                fees: 0,
                date: inv.date || inv.createdAt || todayStr,
            });
        } else {
            effectiveTxs.push(...linked);
        }
    });

    const valByHoldingByMonth = new Map();
    holdingMetrics.forEach((h) => {
        (h.valuationHistory || []).forEach((v) => {
            const mk = String(v.date || "").slice(0, 7);
            if (!mk) return;
            if (!valByHoldingByMonth.has(mk)) valByHoldingByMonth.set(mk, new Map());
            valByHoldingByMonth.get(mk).set(h.id, Number(v.value || 0));
        });
    });

    effectiveTxs.forEach((tx) => {
        const mk = String(tx?.date || "").slice(0, 7);
        if (!mk) return;
        if (!txByMonth.has(mk)) txByMonth.set(mk, []);
        txByMonth.get(mk).push(tx);
    });

    const sortedMonthKeys = Array.from(
        new Set([...txByMonth.keys(), ...valByHoldingByMonth.keys()])
    ).sort();

    const monthlyTimeline = [];
    const costByHolding = new Map();
    const unitsByHolding = new Map();
    const latestKnownVal = new Map();

    sortedMonthKeys.forEach((mk, idx) => {
        const monthTxs = (txByMonth.get(mk) || []).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
        monthTxs.forEach((tx) => {
            const t = normalizeInvestmentTransactionType(tx.type);
            const hId = tx.holdingId;
            const prevCost = costByHolding.get(hId) || 0;
            const prevUnits = unitsByHolding.get(hId) || 0;
            const amt = roundMoney(Number(tx.amount || 0));
            const fees = roundMoney(Number(tx.fees || 0));
            const units = roundUnits(Number(tx.units || 0));

            if (t === "buy" || t === "sip" || t === "deposit") {
                const addCost = roundMoney(amt + fees);
                costByHolding.set(hId, roundMoney(prevCost + addCost));
                if (units > 0) unitsByHolding.set(hId, roundUnits(prevUnits + units));
                latestKnownVal.set(hId, roundMoney((latestKnownVal.get(hId) || 0) + addCost));
            } else if (t === "sell" || t === "withdrawal") {
                const removed = prevUnits > 0 && units > 0
                    ? (units >= prevUnits ? prevCost : roundMoney(units * (prevCost / prevUnits)))
                    : Math.min(prevCost, amt);
                const nextCost = roundMoney(Math.max(0, prevCost - removed));
                costByHolding.set(hId, nextCost);
                if (prevUnits > 0 && units > 0) unitsByHolding.set(hId, roundUnits(Math.max(0, prevUnits - units)));
                latestKnownVal.set(hId, nextCost === 0 ? 0 : roundMoney(Math.max(0, (latestKnownVal.get(hId) || 0) - amt)));
            } else if ((t === "interest" || t === "dividend") && tx.reinvested) {
                const netIncome = roundMoney(amt - fees);
                costByHolding.set(hId, roundMoney(prevCost + netIncome));
                latestKnownVal.set(hId, roundMoney((latestKnownVal.get(hId) || 0) + netIncome));
            }
        });

        const valMap = valByHoldingByMonth.get(mk);
        if (valMap) {
            valMap.forEach((v, hId) => latestKnownVal.set(hId, roundMoney(v)));
        }

        const totalInvestedAtMonth = roundMoney(
            Array.from(costByHolding.values()).reduce((s, v) => s + v, 0)
        );
        const totalValAtMonth = roundMoney(
            Array.from(latestKnownVal.values()).reduce((s, v) => s + v, 0)
        );

        monthlyTimeline.push({
            monthKey: mk,
            invested: idx === sortedMonthKeys.length - 1 ? totalInvestedCapital : totalInvestedAtMonth,
            portfolioValue: idx === sortedMonthKeys.length - 1 ? currentPortfolioValue : totalValAtMonth,
        });
    });

    return {
        holdings: holdingMetrics,
        totalInvestedCapital,
        grossInvested,
        currentPortfolioValue,
        realisedPnL,
        unrealisedPnL,
        dividendIncome,
        interestIncome,
        totalFees,
        totalPnL,
        absoluteReturnPct,
        portfolioXirr,
        portfolioCagrPct,
        assetAllocation,
        monthlyContributions,
        performanceTimeline: monthlyTimeline,
        unvaluedCount,
    };
}

// ═════════════════════════════════════════════════════════════
// 3. ASSETS & LIABILITIES SUMMARY
// ═════════════════════════════════════════════════════════════

/**
 * Aggregate liquid/bank account assets, investment portfolio, other physical assets,
 * and all liabilities (loan accounts, standalone liabilities, active credit card dues).
 */
export function summarizeAssetsAndLiabilities({
    accountAssets = 0,
    accountLiabilities = 0,
    portfolioValue = 0,
    assets = [],
    liabilities = [],
    creditCards = [],
}) {
    const manualAssetsTotal = roundMoney(
        (assets || []).reduce((sum, a) => sum + Number(a?.currentValue || 0), 0)
    );
    const standaloneLiabilitiesTotal = roundMoney(
        (liabilities || []).reduce((sum, l) => sum + Math.max(0, Number(l?.outstandingBalance || 0)), 0)
    );
    const creditCardsOutstanding = roundMoney(
        (creditCards || [])
            .filter((c) => c?.status !== "deleted")
            .reduce((sum, c) => sum + Math.max(0, Number(c?.outstandingBalance || 0)), 0)
    );

    const totalAssets = roundMoney(Number(accountAssets || 0) + Number(portfolioValue || 0) + manualAssetsTotal);
    const totalLiabilities = roundMoney(Number(accountLiabilities || 0) + standaloneLiabilitiesTotal + creditCardsOutstanding);
    const netWorth = roundMoney(totalAssets - totalLiabilities);

    return {
        accountAssets: roundMoney(accountAssets),
        portfolioValue: roundMoney(portfolioValue),
        manualAssetsTotal,
        totalAssets,
        accountLiabilities: roundMoney(accountLiabilities),
        standaloneLiabilitiesTotal,
        creditCardsOutstanding,
        totalLiabilities,
        netWorth,
    };
}
