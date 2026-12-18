import { useMemo } from "react";
import {
    LuCalendar, LuPlus, LuArrowDown, LuPencil, LuTag, LuRefreshCw, LuBookOpen,
    LuTrophy, LuActivity, LuChevronRight
} from "react-icons/lu";
import {
    ResponsiveContainer, AreaChart, Area, Line, BarChart, Bar, XAxis, YAxis,
    Tooltip, Cell, PieChart, Pie
} from "recharts";
import { useThemeTooltip } from "../../styles/shared.jsx";
import { getSignedExpenseAmount } from "../../utils/financeCalculations";
import ChartCard from "../ui/ChartCard";
import StatCardsRow from "./overview/StatCardsRow";
import FinancialInsights from "./overview/FinancialInsights";
import RecentTransactionsList from "./overview/RecentTransactionsList";
import EmptyState from "../ui/EmptyState";

// ── Custom Spline Tooltip ───────────────────────────────────────────────────
function CustomTrendTooltip({ active, payload, currencySymbol }) {
    const { tooltipStyle } = useThemeTooltip();
    if (!active || !payload || !payload.length) return null;
    const data = payload[0].payload;
    return (
        <div style={tooltipStyle}>
            <div style={{ fontWeight: 800, color: "var(--text-primary)", marginBottom: 6 }}>
                Day {data.day}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--primary)" }} />
                    <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>This Month:</span>
                    <strong style={{ color: "var(--text-primary)", fontFamily: "var(--mono-family)" }}>
                        {currencySymbol}{data.total !== null ? Math.round(data.total).toLocaleString() : "0"}
                    </strong>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--text-tertiary)" }} />
                    <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>Last Month:</span>
                    <strong style={{ color: "var(--text-secondary)", fontFamily: "var(--mono-family)" }}>
                        {currencySymbol}{data.prevTotal !== null ? Math.round(data.prevTotal).toLocaleString() : "0"}
                    </strong>
                </div>
            </div>
        </div>
    );
}

// ── Daily Bar Chart Tooltip ──────────────────────────────────────────────────
function BarTooltip({ active, payload, label, currencySymbol }) {
    const { tooltipStyle } = useThemeTooltip();
    if (!active || !payload?.length) return null;
    return (
        <div style={tooltipStyle}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <LuCalendar size={14} style={{ color: "var(--primary)" }} />
                <span style={{ fontWeight: 700 }}>{label}</span>
            </div>
            <div style={{ fontFamily: "var(--mono-family)", fontWeight: 800, fontSize: 16 }}>
                {currencySymbol}{Math.round(payload[0].value).toLocaleString()}
            </div>
            <div style={{ fontSize: 11, opacity: 0.65, marginTop: 2 }}>Spending</div>
        </div>
    );
}

// ── Category Donut Tooltip ───────────────────────────────────────────────────
function PieTooltip({ active, payload, currencySymbol }) {
    const { tooltipStyle } = useThemeTooltip();
    if (!active || !payload || !payload.length) return null;
    const data = payload[0];
    return (
        <div style={tooltipStyle}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: data.payload.color }} />
                <span style={{ fontWeight: 700 }}>{data.name}</span>
            </div>
            <div style={{ fontFamily: "var(--mono-family)", fontWeight: 800, fontSize: 15 }}>
                {currencySymbol}{data.value.toLocaleString()}
            </div>
        </div>
    );
}

export default function DashboardOverview({
    currencySymbol,
    availableBudget, totalSpent, actualReceived, totalSavings, monthlySavings = 0,
    usedPct, remaining,
    dailyTrendData, categoryPieData,
    comparisonStats,
    topInsights = [],
    expenses,
    cats,
    accounts,
    onNavigateToBudget,
    onNavigateToTransactions,
    onNavigateToHealth,
    onOpenAddExpense,
    onOpenAddIncome,
    onOpenEditBudget,
    onOpenCatManager,
    onOpenRecurring,
    onOpenNotesGoals,
    onOpenMonthReview
}) {
    const netBalance = availableBudget - totalSpent;

    // Calculate weekly day spending (Sun-Sat), excluding savings transfers
    const weeklyDayData = useMemo(() => {
        const days = [
            { day: "Sun", spent: 0 },
            { day: "Mon", spent: 0 },
            { day: "Tue", spent: 0 },
            { day: "Wed", spent: 0 },
            { day: "Thu", spent: 0 },
            { day: "Fri", spent: 0 },
            { day: "Sat", spent: 0 }
        ];
        (expenses || []).forEach(e => {
            const signed = getSignedExpenseAmount(e);
            if (signed === 0) return;
            if (e.date) {
                const dayIdx = new Date(e.date + "T00:00:00").getDay();
                if (!isNaN(dayIdx)) {
                    days[dayIdx].spent += signed;
                }
            }
        });
        return days;
    }, [expenses]);

    const maxSpentDay = useMemo(() => {
        const values = weeklyDayData.map(d => d.spent);
        return Math.max(...values, 1);
    }, [weeklyDayData]);

    const pieTotal = useMemo(() => categoryPieData.reduce((s, c) => s + c.value, 0), [categoryPieData]);

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

            {/* Top KPI Cards Row */}
            <StatCardsRow
                currencySymbol={currencySymbol}
                netBalance={netBalance}
                actualReceived={actualReceived}
                totalSpent={totalSpent}
                totalSavings={totalSavings}
                monthlySavings={monthlySavings}
                comparisonStats={comparisonStats}
            />

            {/* Responsive Bento Layout */}
            <div className="dashboard-bento-layout">

                {/* ── Main Left Column ── */}
                <div className="dashboard-bento-main">

                    {/* Trend & Cash Flow Main Widget */}
                    <div style={{
                        background: "var(--card-bg)",
                        border: "1px solid var(--card-border)",
                        borderRadius: 20,
                        padding: "22px 20px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 20,
                        boxShadow: "var(--shadow-sm)"
                    }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                            <div>
                                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                                    Total Expenses
                                </span>
                                <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 6, flexWrap: "wrap" }}>
                                    <span style={{ fontSize: 32, fontWeight: 900, fontFamily: "var(--heading-family)", color: "var(--fin-expense)", letterSpacing: "-0.5px" }}>
                                        {currencySymbol}{totalSpent.toLocaleString()}
                                    </span>
                                    {comparisonStats && (
                                        <span style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: 4,
                                            padding: "2px 8px",
                                            borderRadius: 6,
                                            fontSize: 10,
                                            fontWeight: 700,
                                            background: comparisonStats.expensePct > 0 ? "rgba(239, 68, 68, 0.12)" : "rgba(16, 185, 129, 0.12)",
                                            color: comparisonStats.expensePct > 0 ? "var(--danger)" : "var(--success)"
                                        }}>
                                            {comparisonStats.expensePct > 0 ? "▲" : "▼"} {Math.abs(comparisonStats.expensePct).toFixed(1)}%
                                        </span>
                                    )}
                                    <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                        vs. {comparisonStats?.prevMonthName || "last period"}
                                    </span>
                                </div>
                            </div>

                            {/* Legend indicator */}
                            <div style={{ display: "flex", gap: 16, fontSize: 11 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--primary)" }} />
                                    <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>This Month</span>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--text-tertiary)" }} />
                                    <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>Last Month</span>
                                </div>
                            </div>
                        </div>

                        {/* Spline Area Double-Line Chart */}
                        <div style={{ width: "100%", height: 220, position: "relative" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={dailyTrendData} margin={{ top: 12, right: 10, left: -22, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="primaryAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.18} />
                                            <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis
                                        dataKey="day" stroke="var(--text-tertiary)" fontSize={10}
                                        axisLine={false} tickLine={false}
                                        tick={{ fill: "var(--text-tertiary)", fontWeight: 600 }}
                                    />
                                    <YAxis
                                        stroke="var(--text-tertiary)" fontSize={10}
                                        axisLine={false} tickLine={false}
                                        tick={{ fill: "var(--text-tertiary)", fontWeight: 600 }}
                                    />
                                    <Tooltip content={<CustomTrendTooltip currencySymbol={currencySymbol} />} />
                                    <Line
                                        type="monotone" dataKey="prevTotal"
                                        stroke="var(--text-tertiary)" strokeDasharray="4 4"
                                        strokeWidth={1.5} dot={false} activeDot={{ r: 4 }}
                                    />
                                    <Area
                                        type="monotone" dataKey="total"
                                        stroke="var(--primary)" strokeWidth={2.5}
                                        fillOpacity={1} fill="url(#primaryAreaGrad)"
                                        dot={false} activeDot={{ r: 6 }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Accounts horizontal split */}
                        <div style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                            gap: 16,
                            borderTop: "1px solid var(--card-border)",
                            paddingTop: 20,
                            marginTop: 6
                        }}>
                            {[
                                { label: "Bank Account", value: accounts?.Bank ?? 0, color: "var(--primary)" },
                                { label: "Cash Savings", value: accounts?.Cash ?? 0, color: "var(--fin-income)" },
                                { label: "Slice Card", value: accounts?.Slice ?? 0, color: "var(--warning)" }
                            ].map((acc, index) => (
                                <div key={index} style={{
                                    borderLeft: `3px solid ${acc.color}`,
                                    paddingLeft: 14,
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 2
                                }}>
                                    <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase" }}>
                                        {acc.label}
                                    </span>
                                    <span style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)", fontFamily: "var(--mono-family)" }}>
                                        {currencySymbol}{Math.round(acc.value).toLocaleString()}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Sub-grid of charts */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 24 }}>
                        {/* Most Day Active Widget */}
                        <ChartCard title="Most Day Active" icon={<LuCalendar size={15} />} height={230}>
                            <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                                <div style={{ width: "100%", height: 135 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={weeklyDayData} margin={{ top: 20, right: 8, left: -22, bottom: 0 }}>
                                            <XAxis
                                                dataKey="day" stroke="var(--text-tertiary)" fontSize={11}
                                                axisLine={false} tickLine={false}
                                                tick={{ fill: "var(--text-tertiary)", fontWeight: 600 }}
                                            />
                                            <YAxis
                                                stroke="var(--text-tertiary)" fontSize={10}
                                                axisLine={false} tickLine={false}
                                                tick={{ fill: "var(--text-tertiary)" }}
                                            />
                                            <Tooltip content={<BarTooltip currencySymbol={currencySymbol} />} cursor={false} />
                                            <Bar dataKey="spent" radius={[6, 6, 0, 0]} maxBarSize={30}>
                                                {weeklyDayData.map((entry, index) => (
                                                    <Cell
                                                        key={`cell-${index}`}
                                                        fill={entry.spent === maxSpentDay && entry.spent > 0 ? "var(--primary)" : "rgba(99, 102, 241, 0.16)"}
                                                    />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                                <div style={{ borderTop: "1px solid var(--card-border)", paddingTop: 10, fontSize: 11, color: "var(--text-secondary)", fontWeight: 600, display: "flex", justifyContent: "space-between" }}>
                                    <span>Weekly average:</span>
                                    <span style={{ fontFamily: "var(--mono-family)", fontWeight: 800 }}>
                                        {currencySymbol}{Math.round(weeklyDayData.reduce((s, d) => s + d.spent, 0) / 7).toLocaleString()}
                                    </span>
                                </div>
                            </div>
                        </ChartCard>

                        {/* Category Breakdown Donut Chart */}
                        <ChartCard title="Category Breakdown" icon={<LuActivity size={15} />} height={230}>
                            {categoryPieData.length === 0 ? (
                                <EmptyState message="No expense data." />
                            ) : (
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", position: "relative" }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={categoryPieData}
                                                cx="50%" cy="50%"
                                                innerRadius={50} outerRadius={70}
                                                paddingAngle={4} dataKey="value"
                                                cornerRadius={4}
                                            >
                                                {categoryPieData.map((entry, i) => (
                                                    <Cell key={`cell-${i}`} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip content={<PieTooltip currencySymbol={currencySymbol} />} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", pointerEvents: "none" }}>
                                        <span style={{ fontSize: 18, fontWeight: 900, color: "var(--text-primary)", fontFamily: "var(--mono-family)" }}>
                                            {currencySymbol}{Math.round(pieTotal).toLocaleString()}
                                        </span>
                                        <span style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 700, textTransform: "uppercase" }}>
                                            Total Spent
                                        </span>
                                    </div>
                                </div>
                            )}
                        </ChartCard>
                    </div>

                </div>

                {/* ── Sidebar Right Column ── */}
                <div className="dashboard-bento-sidebar">

                    {/* Budget Limit Rate Widget */}
                    <ChartCard title="Budget Used Rate" icon={<LuActivity size={15} />} height={230}>
                        <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative", height: 130 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={[
                                                { name: "Used", value: usedPct },
                                                { name: "Remaining", value: Math.max(0, 100 - usedPct) }
                                            ]}
                                            cx="50%"
                                            cy="90%"
                                            startAngle={180}
                                            endAngle={0}
                                            innerRadius={62}
                                            outerRadius={75}
                                            dataKey="value"
                                        >
                                            <Cell fill={remaining < 0 || usedPct >= 95 ? "var(--danger)" : "var(--primary)"} />
                                            <Cell fill="var(--card-border)" />
                                        </Pie>
                                    </PieChart>
                                </ResponsiveContainer>
                                <div style={{ position: "absolute", bottom: "8%", display: "flex", flexDirection: "column", alignItems: "center" }}>
                                    <span style={{ fontSize: 26, fontWeight: 900, color: "var(--text-primary)", fontFamily: "var(--mono-family)" }}>
                                        {usedPct.toFixed(0)}%
                                    </span>
                                    <span style={{ fontSize: 10, color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 2 }}>
                                        {remaining < 0 ? "Over Limit" : "Used Rate"}
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={onNavigateToBudget}
                                aria-label="Go to Budget Setup"
                                className="ss-btn ss-btn-sm"
                                style={{
                                    width: "100%",
                                    padding: "8px 12px",
                                    fontSize: 11,
                                    borderRadius: 10,
                                    background: "var(--input-bg)",
                                    border: "1px solid var(--card-border)",
                                    color: "var(--text-primary)",
                                    cursor: "pointer",
                                    fontWeight: 700,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 6
                                }}
                            >
                                Budget Setup <LuChevronRight size={14} />
                            </button>
                        </div>
                    </ChartCard>

                    {/* Quick Actions Grid */}
                    <ChartCard title="Quick Actions" height={230}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, height: "100%" }}>
                            {[
                                { label: "Add Expense", icon: <LuPlus size={18} />, color: "var(--primary)", onClick: onOpenAddExpense },
                                { label: "Add Income", icon: <LuArrowDown size={18} />, color: "var(--fin-income)", onClick: onOpenAddIncome },
                                { label: "Edit Budget", icon: <LuPencil size={18} />, color: "var(--warning)", onClick: onOpenEditBudget },
                                { label: "Category Manager", icon: <LuTag size={18} />, color: "var(--primary)", onClick: onOpenCatManager },
                                { label: "Recurring Manager", icon: <LuRefreshCw size={18} />, color: "var(--success)", onClick: onOpenRecurring },
                                { label: "Notes & Goals", icon: <LuBookOpen size={18} />, color: "var(--fin-savings)", onClick: onOpenNotesGoals }
                            ].map((act, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={act.onClick}
                                    className="ph"
                                    style={{
                                        background: "var(--card-bg)",
                                        border: "1px solid var(--card-border)",
                                        borderRadius: 14,
                                        display: "flex",
                                        flexDirection: "column",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 6,
                                        cursor: "pointer",
                                        padding: "8px 4px",
                                        boxShadow: "var(--shadow-sm)",
                                        fontFamily: "inherit",
                                        transition: "transform 0.2s ease, border-color 0.2s ease",
                                    }}
                                >
                                    <div style={{
                                        width: 32,
                                        height: 32,
                                        borderRadius: "50%",
                                        background: "var(--input-bg)",
                                        color: act.color,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}>
                                        {act.icon}
                                    </div>
                                    <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", textAlign: "center" }}>
                                        {act.label}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </ChartCard>

                    {/* Monthly Settlement Banner */}
                    <div style={{
                        position: "relative",
                        overflow: "hidden",
                        background: "var(--primary-gradient)",
                        borderRadius: 20,
                        padding: "20px",
                        color: "#FFFFFF",
                        border: "1px solid var(--card-border)",
                        boxShadow: "var(--shadow-sm)"
                    }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                            <LuTrophy size={18} style={{ color: "#FFFFFF" }} />
                            <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: "#FFFFFF" }}>Rollover &amp; Settlement</span>
                        </div>
                        <h4 style={{ margin: 0, fontWeight: 800, fontSize: 15, lineHeight: 1.3, color: "#FFFFFF" }}>Ready to close this month?</h4>
                        <p style={{ margin: "6px 0 16px", fontSize: 11, color: "rgba(255,255,255,0.85)", lineHeight: 1.4 }}>
                            Review final income logs, verify balances, and rollover limits to next month.
                        </p>
                        <button
                            type="button"
                            onClick={onOpenMonthReview}
                            className="ss-btn ss-btn-sm"
                            style={{
                                background: "#FFFFFF",
                                color: "#4F46E5",
                                border: "none",
                                width: "100%",
                                borderRadius: 10,
                                padding: "8px",
                                fontWeight: 800,
                                fontSize: 12,
                                cursor: "pointer",
                                boxShadow: "0 4px 12px rgba(0,0,0,0.08)"
                            }}
                        >
                            Review Month
                        </button>
                    </div>

                </div>
            </div>

            {/* Financial Insights & Budget Progress */}
            <FinancialInsights
                currencySymbol={currencySymbol}
                usedPct={usedPct}
                totalSpent={totalSpent}
                availableBudget={availableBudget}
                remaining={remaining}
                comparisonStats={comparisonStats}
                topInsights={topInsights}
                onNavigateToBudget={onNavigateToBudget}
                onNavigateToHealth={onNavigateToHealth}
            />

            {/* Recent Transactions List (Table Layout) */}
            <RecentTransactionsList
                expenses={expenses}
                cats={cats}
                currencySymbol={currencySymbol}
                onNavigateToTransactions={onNavigateToTransactions}
            />
        </div>
    );
}
