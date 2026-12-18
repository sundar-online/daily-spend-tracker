import ProgressBar from "../../ui/ProgressBar";

const C = {
    income: "#85BB65",   // Dollar Green
    expense: "#EA580C",   // Currency Orange
    savings: "#059669",   // Investment Emerald
    slate: "#64748B",   // Neutral / Bills
    purple: "#A855F7",   // Brand / Net Balance
    warning: "#F97316",
    danger: "#EF4444",
};

export default function FinancialInsights({
    currencySymbol,
    usedPct,
    totalSpent,
    availableBudget,
    remaining,
    comparisonStats,
    topInsights = [],
    onNavigateToBudget,
    onNavigateToHealth,
}) {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Row 2: vs Previous Month card */}
            {comparisonStats && (
                <div style={{
                    background: "var(--card-bg)",
                    border: "1px solid var(--card-border)",
                    borderRadius: 20,
                    padding: "24px",
                    backdropFilter: "blur(20px)",
                    boxShadow: "var(--shadow-sm)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 20,
                    transition: "transform 0.25s ease, border-color 0.25s ease"
                }} className="ph">
                    <div style={{ flex: 1, minWidth: 280 }}>
                        <h4 style={{ margin: 0, fontWeight: 800, fontSize: 13, fontFamily: "var(--heading-family)", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 14 }}>
                            Performance vs Previous Month ({comparisonStats.prevMonthName})
                        </h4>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 24px" }}>
                            {/* Income */}
                            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.income }} />
                                    <span style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Income</span>
                                </div>
                                <span style={{ fontSize: 14, fontWeight: 800, color: C.income, fontFamily: "var(--mono-family)" }}>
                                    {comparisonStats.incomeDiff >= 0 ? "+" : ""}{currencySymbol}{Math.round(comparisonStats.incomeDiff).toLocaleString()}
                                    <span style={{ fontSize: 11, fontWeight: 600, marginLeft: 4 }}>({comparisonStats.incomePct >= 0 ? "+" : ""}{comparisonStats.incomePct.toFixed(1)}%)</span>
                                </span>
                            </div>
                            {/* Expense */}
                            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.expense }} />
                                    <span style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Expense</span>
                                </div>
                                <span style={{ fontSize: 14, fontWeight: 800, color: C.expense, fontFamily: "var(--mono-family)" }}>
                                    {comparisonStats.expenseDiff >= 0 ? "+" : ""}{currencySymbol}{Math.round(comparisonStats.expenseDiff).toLocaleString()}
                                    <span style={{ fontSize: 11, fontWeight: 600, marginLeft: 4 }}>({comparisonStats.expensePct >= 0 ? "+" : ""}{comparisonStats.expensePct.toFixed(1)}%)</span>
                                </span>
                            </div>
                            {/* Savings */}
                            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.savings }} />
                                    <span style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Savings</span>
                                </div>
                                <span style={{ fontSize: 14, fontWeight: 800, color: C.savings, fontFamily: "var(--mono-family)" }}>
                                    {currencySymbol}{Math.round(comparisonStats.savingsDiff).toLocaleString()}
                                    <span style={{ fontSize: 11, fontWeight: 600, marginLeft: 4 }}>({comparisonStats.savingsPct.toFixed(1)}%)</span>
                                </span>
                            </div>
                            {/* Net Balance */}
                            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.purple }} />
                                    <span style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Net Balance</span>
                                </div>
                                <span style={{ fontSize: 14, fontWeight: 800, color: C.purple, fontFamily: "var(--mono-family)" }}>
                                    {comparisonStats.netBalanceDiff >= 0 ? "+" : ""}{currencySymbol}{Math.round(comparisonStats.netBalanceDiff).toLocaleString()}
                                    <span style={{ fontSize: 11, fontWeight: 600, marginLeft: 4 }}>({comparisonStats.netBalancePct >= 0 ? "+" : ""}{comparisonStats.netBalancePct.toFixed(1)}%)</span>
                                </span>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={onNavigateToBudget}
                        className="ph-btn"
                        style={{
                            background: "var(--input-bg)",
                            border: "1px solid var(--card-border)",
                            borderRadius: 12,
                            padding: "10px 18px",
                            fontSize: 12,
                            fontWeight: 800,
                            color: "var(--primary)",
                            cursor: "pointer",
                            transition: "all 0.2s ease",
                            fontFamily: "inherit"
                        }}
                    >
                        View Detailed Comparison
                    </button>
                </div>
            )}

            {/* Row 3: Monthly Budget Usage */}
            <div style={{
                background: "var(--card-bg)", border: "1px solid var(--card-border)",
                borderRadius: 20, padding: 24, backdropFilter: "blur(20px)",
                boxShadow: "var(--shadow-sm)",
                transition: "transform 0.25s ease, border-color 0.25s ease"
            }} className="ph">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h4 style={{ margin: 0, fontWeight: 800, fontSize: 13, fontFamily: "var(--heading-family)", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8 }}>
                        Monthly Budget Usage
                    </h4>
                    <span style={{ fontFamily: "var(--mono-family)", fontSize: 18, fontWeight: 900, color: usedPct > 100 ? C.danger : usedPct > 70 ? C.warning : C.savings }}>
                        {usedPct.toFixed(1)}%
                    </span>
                </div>

                <ProgressBar
                    value={usedPct}
                    height={10}
                    colorVar={usedPct > 100 ? C.danger : usedPct > 70 ? C.warning : C.savings}
                />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14, fontSize: 12, color: "var(--text-secondary)", fontWeight: 600 }}>
                    <span>Spent: <strong style={{ color: "var(--text-primary)", fontFamily: "var(--mono-family)" }}>{currencySymbol}{totalSpent.toLocaleString()}</strong></span>
                    <span>Budget: <strong style={{ color: "var(--text-primary)", fontFamily: "var(--mono-family)" }}>{currencySymbol}{availableBudget.toLocaleString()}</strong></span>
                    {remaining < 0 ? (
                        <span style={{ color: C.danger, fontWeight: 800 }}>
                            Over budget by {currencySymbol}{Math.abs(remaining).toLocaleString()}
                        </span>
                    ) : (
                        <span style={{ color: C.savings, fontWeight: 800 }}>
                            Remaining: {currencySymbol}{remaining.toLocaleString()}
                        </span>
                    )}
                </div>
            </div>

            {topInsights && topInsights.length > 0 && (
                <div style={{
                    background: "var(--card-bg)",
                    border: "1px solid var(--card-border)",
                    borderRadius: 20,
                    padding: 20,
                    boxShadow: "var(--shadow-sm)",
                }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
                        <h4 style={{ margin: 0, fontWeight: 800, fontSize: 13, fontFamily: "var(--heading-family)", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8 }}>
                            Key Financial Insights
                        </h4>
                        {onNavigateToHealth && (
                            <button
                                type="button"
                                onClick={onNavigateToHealth}
                                style={{ background: "none", border: "none", color: "var(--primary)", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                            >
                                Financial Health &amp; Net Worth →
                            </button>
                        )}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
                        {topInsights.slice(0, 3).map((ins) => (
                            <div key={ins.id} style={{ padding: "10px 12px", borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
                                <div style={{ fontSize: 12, fontWeight: 800, color: ins.severity === "danger" ? "var(--danger)" : ins.severity === "warning" ? "var(--warning)" : ins.severity === "positive" ? "var(--success)" : "var(--primary)" }}>
                                    {ins.title}
                                </div>
                                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 3 }}>
                                    {ins.detail}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
