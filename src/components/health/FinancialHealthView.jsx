import { useState, useMemo } from "react";
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
    PieChart,
    Pie,
    Cell,
} from "recharts";
import {
    LuHeartPulse,
    LuTriangleAlert,
    LuInfo,
    LuCircleCheck,
    LuTrendingUp,
    LuLandmark,
    LuScale,
    LuShieldCheck,
} from "react-icons/lu";
import { S, useThemeTooltip } from "../../styles/shared.jsx";
import { generateFinancialInsights } from "../../utils/financialIntelligence";
import SectionHeading from "../ui/SectionHeading";
import EmptyState from "../ui/EmptyState";

const COMPLETENESS_META = {
    complete: { label: "Complete", bg: "rgba(16,185,129,0.12)", color: "var(--success)" },
    partial: { label: "Partial Data", bg: "rgba(245,158,11,0.14)", color: "var(--warning)" },
    missing: { label: "Missing Data", bg: "rgba(100,116,139,0.15)", color: "var(--text-tertiary)" },
};

const INSIGHT_COLORS = {
    positive: { border: "rgba(16,185,129,0.35)", bg: "rgba(16,185,129,0.06)", text: "var(--success)" },
    warning: { border: "rgba(245,158,11,0.35)", bg: "rgba(245,158,11,0.06)", text: "var(--warning)" },
    danger: { border: "rgba(239,68,68,0.35)", bg: "rgba(239,68,68,0.06)", text: "var(--danger)" },
    info: { border: "rgba(99,102,241,0.3)", bg: "rgba(99,102,241,0.05)", text: "var(--primary)" },
};

function HealthMetricCard({ metric, valueText, subText, accent = "var(--primary)", icon }) {
    const comp = COMPLETENESS_META[metric?.completeness || "missing"] || COMPLETENESS_META.missing;

    return (
        <div
            className="ph"
            style={{
                ...S.card,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 10,
                minHeight: 150,
            }}
        >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)" }}>{metric.label}</span>
                <span style={{ fontSize: 9, fontWeight: 800, padding: "2px 7px", borderRadius: 12, background: comp.bg, color: comp.color, whiteSpace: "nowrap" }}>
                    {comp.label}
                </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span style={{
                    fontSize: metric.completeness === "missing" ? 16 : 24,
                    fontWeight: 900,
                    fontFamily: metric.completeness === "missing" ? "inherit" : "var(--mono-family)",
                    color: metric.completeness === "missing" ? "var(--text-tertiary)" : accent,
                }}>
                    {valueText}
                </span>
                {icon && (
                    <div style={{ width: 30, height: 30, borderRadius: "50%", background: "var(--input-bg)", color: accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        {icon}
                    </div>
                )}
            </div>

            <div style={{ fontSize: 11, color: "var(--text-tertiary)", lineHeight: 1.4 }}>
                <div style={{ fontWeight: 700, color: "var(--text-secondary)", marginBottom: 2 }}>
                    Period: {metric.periodLabel}
                </div>
                <div>{subText || metric.completenessReason}</div>
            </div>
        </div>
    );
}

export default function FinancialHealthView({
    allUserData,
    creditCards = [],
    viewYear,
    viewMonth,
    budgetAnalytics = null,
    currencySymbol = "₹",
    onNavigateToAccounts,
    onNavigateToInvestments,
    onNavigateToBudget,
}) {
    const { tooltipStyle } = useThemeTooltip();
    const [periodType, setPeriodType] = useState("month"); // "month" | "six_month" | "year"
    const [showInflationAdjusted, setShowInflationAdjusted] = useState(false);
    const [inflationPct, setInflationPct] = useState("6");

    const report = useMemo(
        () => generateFinancialInsights({
            allUserData,
            creditCards,
            viewYear,
            viewMonth,
            periodType,
            budgetAnalytics,
            currencySymbol,
        }),
        [allUserData, creditCards, viewYear, viewMonth, periodType, budgetAnalytics, currencySymbol]
    );

    const { health, insights } = report;
    const { metrics, currentFlow, prevFlow, periodInfo } = health;

    const timelineWithReal = useMemo(() => {
        if (!showInflationAdjusted) return health.timeline;
        const rate = Math.max(0, Number(inflationPct) || 0) / 100;
        const list = health.timeline;
        if (list.length === 0) return list;
        const latestKey = list[list.length - 1].monthKey;
        const [ly, lm] = latestKey.split("-").map(Number);
        const latestOrd = ly * 12 + (lm - 1);
        return list.map((pt) => {
            const [py, pm] = pt.monthKey.split("-").map(Number);
            const yearsBack = Math.max(0, (latestOrd - (py * 12 + (pm - 1))) / 12);
            return {
                ...pt,
                realNetWorth: Math.round(pt.netWorth * Math.pow(1 + rate, yearsBack) * 100) / 100,
            };
        });
    }, [health.timeline, showInflationAdjusted, inflationPct]);

    const formatMoneyOrMissing = (m, showSign = false) => {
        if (!m || m.value === null || m.value === undefined) return "Needs Data";
        const abs = Math.abs(Math.round(m.value)).toLocaleString();
        const sign = showSign ? (m.value >= 0 ? "+" : "-") : (m.value < 0 ? "-" : "");
        return `${sign}${currencySymbol}${abs}`;
    };

    const formatPctOrMissing = (m) => {
        if (!m || m.value === null || m.value === undefined) return "Needs Data";
        return `${m.value.toFixed(1)}%`;
    };

    const nwGrowthText = (() => {
        const g = metrics.netWorthGrowth;
        if (g.value === null) return "Needs >= 2 mo";
        const sign = g.value >= 0 ? "+" : "-";
        const pctStr = g.pctValue !== null ? ` (${g.pctValue >= 0 ? "+" : ""}${g.pctValue.toFixed(1)}%)` : "";
        return `${sign}${currencySymbol}${Math.abs(Math.round(g.value)).toLocaleString()}${pctStr}`;
    })();

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {/* Header & Comparison Mode Switcher */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <SectionHeading icon={<LuHeartPulse size={24} />}>
                    Financial Health &amp; Intelligence
                </SectionHeading>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <div style={{ display: "inline-flex", padding: 4, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
                        {[
                            { id: "month", label: "Month vs Prev" },
                            { id: "six_month", label: "6-Month vs Prev" },
                            { id: "year", label: "Year vs Prev" },
                        ].map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => setPeriodType(p.id)}
                                style={{
                                    padding: "6px 12px",
                                    borderRadius: 9,
                                    border: "none",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    fontFamily: "inherit",
                                    background: periodType === p.id ? "var(--primary-gradient)" : "transparent",
                                    color: periodType === p.id ? "#FFFFFF" : "var(--text-secondary)",
                                }}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Net Worth Hero Banner & 10 Financial Health Metrics */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(225px, 1fr))", gap: 16 }}>
                <HealthMetricCard
                    metric={metrics.netWorth}
                    valueText={formatMoneyOrMissing(metrics.netWorth)}
                    accent={metrics.netWorth.value !== null && metrics.netWorth.value < 0 ? "var(--danger)" : "var(--primary)"}
                    icon={<LuLandmark size={15} />}
                />
                <HealthMetricCard
                    metric={metrics.totalAssets}
                    valueText={formatMoneyOrMissing(metrics.totalAssets)}
                    accent="var(--success)"
                    icon={<LuTrendingUp size={15} />}
                    subText={metrics.totalAssets.completenessReason}
                />
                <HealthMetricCard
                    metric={metrics.totalLiabilities}
                    valueText={formatMoneyOrMissing(metrics.totalLiabilities)}
                    accent="var(--danger)"
                    icon={<LuScale size={15} />}
                />
                <HealthMetricCard
                    metric={metrics.netWorthGrowth}
                    valueText={nwGrowthText}
                    accent={metrics.netWorthGrowth.value !== null && metrics.netWorthGrowth.value < 0 ? "var(--danger)" : "var(--success)"}
                    icon={<LuTrendingUp size={15} />}
                />
                <HealthMetricCard
                    metric={metrics.monthlyCashFlow}
                    valueText={formatMoneyOrMissing(metrics.monthlyCashFlow, true)}
                    accent={metrics.monthlyCashFlow.value !== null && metrics.monthlyCashFlow.value < 0 ? "var(--danger)" : "var(--success)"}
                    subText={`In: ${currencySymbol}${Math.round(currentFlow.income).toLocaleString()} · Out: ${currencySymbol}${Math.round(currentFlow.expenses).toLocaleString()}`}
                />
                <HealthMetricCard
                    metric={metrics.monthlySavingsRate}
                    valueText={formatPctOrMissing(metrics.monthlySavingsRate)}
                    accent={metrics.monthlySavingsRate.status === "healthy" ? "var(--success)" : metrics.monthlySavingsRate.status === "watch" ? "var(--warning)" : "var(--danger)"}
                />
                <HealthMetricCard
                    metric={metrics.expenseToIncomeRatio}
                    valueText={formatPctOrMissing(metrics.expenseToIncomeRatio)}
                    accent={metrics.expenseToIncomeRatio.status === "healthy" ? "var(--success)" : metrics.expenseToIncomeRatio.status === "watch" ? "var(--warning)" : "var(--danger)"}
                />
                <HealthMetricCard
                    metric={metrics.debtToAssetRatio}
                    valueText={formatPctOrMissing(metrics.debtToAssetRatio)}
                    accent={metrics.debtToAssetRatio.status === "healthy" ? "var(--success)" : metrics.debtToAssetRatio.status === "watch" ? "var(--warning)" : "var(--danger)"}
                />
                <HealthMetricCard
                    metric={metrics.emergencyFundCoverage}
                    valueText={metrics.emergencyFundCoverage.value !== null ? `${metrics.emergencyFundCoverage.value.toFixed(1)} mo` : "Needs Data"}
                    accent={metrics.emergencyFundCoverage.status === "healthy" ? "var(--success)" : metrics.emergencyFundCoverage.status === "watch" ? "var(--warning)" : "var(--danger)"}
                    icon={<LuShieldCheck size={15} />}
                    subText={metrics.emergencyFundCoverage.value !== null
                        ? `Liquid: ${currencySymbol}${Math.round(metrics.emergencyFundCoverage.liquidReserve).toLocaleString()} / ${currencySymbol}${Math.round(metrics.emergencyFundCoverage.essentialMonthlyBaseline).toLocaleString()} mo`
                        : metrics.emergencyFundCoverage.completenessReason}
                />
                <HealthMetricCard
                    metric={metrics.investmentAllocation}
                    valueText={formatPctOrMissing(metrics.investmentAllocation)}
                    accent="var(--primary)"
                    subText={metrics.investmentAllocation.value !== null
                        ? `Portfolio: ${currencySymbol}${Math.round(metrics.investmentAllocation.portfolioValue).toLocaleString()}`
                        : metrics.investmentAllocation.completenessReason}
                />
            </div>

            {/* Deterministic Financial Insights */}
            <div className="ss-card">
                <div className="section-header" style={{ flexWrap: "wrap", gap: 8 }}>
                    <h4 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <LuCircleCheck size={16} style={{ color: "var(--primary)" }} />
                        Deterministic Financial Insights ({periodInfo.currentLabel} vs {periodInfo.prevLabel})
                    </h4>
                    <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>Computed directly from recorded ledgers</span>
                </div>

                {insights.length === 0 ? (
                    <EmptyState
                        icon={<LuInfo size={26} />}
                        title="Not enough recorded history for comparative insights"
                        description="Log income, expenses, accounts, and investments across two periods to unlock deterministic spending, savings, and net-worth insights."
                        height="140px"
                    />
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 12 }}>
                        {insights.map((ins) => {
                            const palette = INSIGHT_COLORS[ins.severity] || INSIGHT_COLORS.info;
                            return (
                                <div
                                    key={ins.id}
                                    style={{
                                        padding: "12px 14px",
                                        borderRadius: 12,
                                        border: `1px solid ${palette.border}`,
                                        background: palette.bg,
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 4,
                                    }}
                                >
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                        <span style={{ fontSize: 12, fontWeight: 800, color: palette.text }}>
                                            {ins.severity === "warning" || ins.severity === "danger" ? <LuTriangleAlert size={12} style={{ marginRight: 5, verticalAlign: "middle" }} /> : null}
                                            {ins.title}
                                        </span>
                                        <span style={{ fontSize: 10, color: "var(--text-tertiary)", whiteSpace: "nowrap" }}>{ins.periodLabel}</span>
                                    </div>
                                    <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                                        {ins.detail}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Net-Worth Timeline + Investment Allocation Charts */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
                <div className="ss-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Net-Worth Timeline</h4>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11 }}>
                            <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", fontWeight: 700, color: "var(--text-secondary)" }}>
                                <input
                                    type="checkbox"
                                    checked={showInflationAdjusted}
                                    onChange={(e) => setShowInflationAdjusted(e.target.checked)}
                                />
                                Inflation-Adjusted
                            </label>
                            {showInflationAdjusted && (
                                <input
                                    type="number"
                                    min="0"
                                    max="30"
                                    step="0.5"
                                    value={inflationPct}
                                    onChange={(e) => setInflationPct(e.target.value)}
                                    aria-label="Annual inflation percentage"
                                    style={{ ...S.input, width: 58, padding: "3px 6px", fontSize: 11, textAlign: "center" }}
                                />
                            )}
                        </div>
                    </div>

                    {timelineWithReal.length === 0 ? (
                        <EmptyState title="No timeline data yet" description="Add transactions or account balances to chart Net Worth." height="200px" />
                    ) : (
                        <div style={{ width: "100%", height: 240 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={timelineWithReal}>
                                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} width={56} />
                                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${currencySymbol}${Number(v).toLocaleString()}`, undefined]} />
                                    <Legend wrapperStyle={{ fontSize: 11 }} />
                                    <Area type="monotone" dataKey="netWorth" name="Nominal Net Worth" stroke="#6366f1" fill="rgba(99,102,241,0.18)" strokeWidth={2} />
                                    {showInflationAdjusted && (
                                        <Area type="monotone" dataKey="realNetWorth" name={`Today's Purchasing Power (${inflationPct}% CPI)`} stroke="#f59e0b" fill="rgba(245,158,11,0.10)" strokeWidth={2} strokeDasharray="4 4" />
                                    )}
                                    <Area type="monotone" dataKey="totalAssets" name="Total Assets" stroke="#10b981" fill="transparent" strokeWidth={1.5} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                {/* Portfolio Asset Mix & Cash Flow History */}
                <div className="ss-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Investment Allocation &amp; Actions</h4>
                        <div style={{ display: "flex", gap: 6 }}>
                            {onNavigateToAccounts && <button type="button" onClick={onNavigateToAccounts} className="ss-btn ss-btn-secondary ss-btn-sm" style={{ fontSize: 11, padding: "4px 9px" }}>Accounts</button>}
                            {onNavigateToInvestments && <button type="button" onClick={onNavigateToInvestments} className="ss-btn ss-btn-secondary ss-btn-sm" style={{ fontSize: 11, padding: "4px 9px" }}>Portfolio</button>}
                        </div>
                    </div>

                    {(metrics.investmentAllocation.assetMix || []).length === 0 ? (
                        <EmptyState title="No active investments" description="Add holdings in Investments to view allocation breakdown." height="200px" />
                    ) : (
                        <div style={{ width: "100%", height: 240 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={metrics.investmentAllocation.assetMix} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={48} outerRadius={74} paddingAngle={3}>
                                        {metrics.investmentAllocation.assetMix.map((a) => (
                                            <Cell key={a.assetClass} fill={a.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip contentStyle={tooltipStyle} formatter={(v, _n, item) => [`${currencySymbol}${Number(v).toLocaleString()} (${item?.payload?.allocationPct || 0}%)`, item?.payload?.label]} />
                                    <Legend wrapperStyle={{ fontSize: 11 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>
            </div>

            {/* Historical Period Comparison Table & Cash Flow Bar Chart */}
            <div className="money-workspace-grid">
                <div className="ss-card">
                    <h4 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 800 }}>
                        Historical Comparison ({periodInfo.currentLabel} vs {periodInfo.prevLabel})
                    </h4>
                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse" }}>
                            <thead>
                                <tr style={{ borderBottom: "1px solid var(--card-border)", textAlign: "left", fontSize: 11, color: "var(--text-tertiary)", textTransform: "uppercase" }}>
                                    <th style={{ padding: "8px 8px" }}>Metric</th>
                                    <th style={{ padding: "8px 8px" }}>{periodInfo.currentLabel}</th>
                                    <th style={{ padding: "8px 8px" }}>{periodInfo.prevLabel}</th>
                                    <th style={{ padding: "8px 8px" }}>Change</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[
                                    { label: "Total Income", cur: currentFlow.income, prev: prevFlow.income, goodUp: true },
                                    { label: "Net Expenses", cur: currentFlow.expenses, prev: prevFlow.expenses, goodUp: false },
                                    { label: "Essential Spend", cur: currentFlow.essentialExpenses, prev: prevFlow.essentialExpenses, goodUp: false },
                                    { label: "Net Cash Flow", cur: currentFlow.cashFlow, prev: prevFlow.cashFlow, goodUp: true },
                                    { label: "Savings Transfers", cur: currentFlow.savingsTransfers, prev: prevFlow.savingsTransfers, goodUp: true },
                                    { label: "Investments", cur: currentFlow.investmentContributions, prev: prevFlow.investmentContributions, goodUp: true },
                                    { label: "Debt Repayments", cur: currentFlow.debtRepayments, prev: prevFlow.debtRepayments, goodUp: true },
                                ].map((row) => {
                                    const delta = row.cur - row.prev;
                                    const isPositive = row.goodUp ? delta >= 0 : delta <= 0;
                                    return (
                                        <tr key={row.label} style={{ borderBottom: "1px solid var(--card-border)", fontSize: 12 }}>
                                            <td style={{ padding: "8px 8px", fontWeight: 700 }}>{row.label}</td>
                                            <td style={{ padding: "8px 8px", fontFamily: "var(--mono-family)" }}>{currencySymbol}{Math.round(row.cur).toLocaleString()}</td>
                                            <td style={{ padding: "8px 8px", fontFamily: "var(--mono-family)", color: "var(--text-tertiary)" }}>{currencySymbol}{Math.round(row.prev).toLocaleString()}</td>
                                            <td style={{ padding: "8px 8px", fontFamily: "var(--mono-family)", color: delta === 0 ? "var(--text-tertiary)" : isPositive ? "var(--success)" : "var(--danger)" }}>
                                                {delta >= 0 ? "+" : "-"}{currencySymbol}{Math.abs(Math.round(delta)).toLocaleString()}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="ss-card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Monthly Cash Flow Trend</h4>
                        {onNavigateToBudget && (
                            <button type="button" onClick={onNavigateToBudget} style={{ background: "none", border: "none", color: "var(--primary)", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                                Open Budgets →
                            </button>
                        )}
                    </div>
                    {timelineWithReal.length === 0 ? (
                        <EmptyState title="No cash flow trend yet" description="Log monthly income and expenses." height="200px" />
                    ) : (
                        <div style={{ width: "100%", height: 220 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={timelineWithReal.slice(-12)}>
                                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 10, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} width={48} />
                                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${currencySymbol}${Number(v).toLocaleString()}`, undefined]} />
                                    <Legend wrapperStyle={{ fontSize: 11 }} />
                                    <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                                    <Bar dataKey="expenses" name="Expenses" fill="#f97316" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
