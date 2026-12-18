import { LuCalendar, LuChartBar } from "react-icons/lu";
import { S } from "../../styles/shared.jsx";
import SectionHeading from "../ui/SectionHeading";
import EmptyState from "../ui/EmptyState";

/**
 * YearlyView — Tab E of the Dashboard.
 *
 * Extracted from Dashboard.jsx lines 1376-1622.
 * Receives pre-computed analytics from useYearlyAnalytics hook.
 *
 * Props:
 *  viewYear     {number}
 *  currencySymbol {string}
 *  monthlyStats {Array}   From useYearlyAnalytics
 *  healthScore  {object}  { score, label, labelColor, positiveMonths }
 *  forecast     {object|null}  { projIncome, projExpense, projSavings }
 */
export default function YearlyView({ viewYear, currencySymbol, monthlyStats, healthScore, forecast }) {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <SectionHeading icon={<LuCalendar size={24} />}>
                Advanced Yearly Analytics — {viewYear}
            </SectionHeading>

            {/* Heatmap + Health Score */}
            <div className="yearly-top-grid">
                {/* 12-month heatmap */}
                <div style={S.card}>
                    <h4 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Monthly Savings Performance</h4>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10 }}>
                        {monthlyStats.map(({ mName, mIdx, income, spent, rate, hasData }) => {
                            let cellBg = "var(--input-bg)";
                            let borderStyle = "1px solid var(--card-border)";
                            if (hasData) {
                                if (spent > income) { cellBg = "rgba(239, 68, 68, 0.15)"; borderStyle = "1px solid rgba(239, 68, 68, 0.4)"; }
                                else if (rate >= 30) { cellBg = "rgba(34, 197, 94, 0.3)"; borderStyle = "1px solid rgba(34, 197, 94, 0.6)"; }
                                else { cellBg = "rgba(34, 197, 94, 0.12)"; borderStyle = "1px solid rgba(34, 197, 94, 0.3)"; }
                            }
                            return (
                                <div
                                    key={mIdx}
                                    className="heatmap-block"
                                    style={{ height: 50, borderRadius: 8, background: cellBg, border: borderStyle, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700 }}
                                >
                                    {mName.slice(0, 3)}
                                    <div className="heatmap-tooltip">
                                        <div style={{ fontWeight: 800, marginBottom: 6 }}>{mName} {viewYear}</div>
                                        <div style={{ display: "flex", justifyContent: "space-between", margin: "2px 0" }}><span>Income:</span><span style={{ fontWeight: 700 }}>{currencySymbol}{income.toLocaleString()}</span></div>
                                        <div style={{ display: "flex", justifyContent: "space-between", margin: "2px 0" }}><span>Spent:</span><span style={{ fontWeight: 700 }}>{currencySymbol}{spent.toLocaleString()}</span></div>
                                        <div style={{ display: "flex", justifyContent: "space-between", margin: "2px 0", color: rate < 0 ? "var(--danger)" : "var(--success)" }}><span>Rate:</span><span style={{ fontWeight: 700 }}>{rate.toFixed(0)}%</span></div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Health Score */}
                <div style={{ ...S.card, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Financial Health Index</h4>
                    <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: 36, fontWeight: 900, color: healthScore.labelColor, fontFamily: "var(--mono-family)" }}>
                            {healthScore.score}
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: healthScore.labelColor, marginTop: 4 }}>
                            {healthScore.label}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 12 }}>
                            Adherence based on {healthScore.positiveMonths} positive months
                        </div>
                    </div>
                </div>
            </div>

            {/* Year-End Forecast */}
            <div style={S.card}>
                <h4 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Year-End Prediction (Forecast)</h4>
                {!forecast ? (
                    <EmptyState
                        icon={<LuChartBar size={28} />}
                        title="No Forecast Available"
                        description="Log income and expenses across multiple months to generate a year-end prediction."
                        height="100px"
                    />
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                        {[
                            { label: "Projected Income",   value: forecast.projIncome,   color: "var(--primary)" },
                            { label: "Projected Expenses", value: forecast.projExpense,  color: "var(--danger)" },
                            { label: "Projected Savings",  value: forecast.projSavings,  color: "var(--success)" }
                        ].map(({ label, value, color }) => (
                            <div key={label} className="ph" style={{ background: "var(--input-bg)", padding: 14, borderRadius: 12, border: "1px solid var(--card-border)" }}>
                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", textTransform: "uppercase" }}>{label}</div>
                                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, fontFamily: "var(--mono-family)", color }}>
                                    {currencySymbol}{Math.round(value).toLocaleString()}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Monthly Summary Table */}
            <div style={S.card}>
                <h4 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Monthly Summary Table</h4>
                <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 500 }}>
                        <thead>
                            <tr style={{ borderBottom: "1px solid var(--card-border)", textAlign: "left", fontSize: 11, color: "var(--text-tertiary)", textTransform: "uppercase" }}>
                                {["Month", "Income", "Expenses", "Savings", "Savings Rate", "Status"].map(h => (
                                    <th key={h} scope="col" style={{ padding: 12 }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {monthlyStats.filter(m => m.hasData).map(({ mName, mIdx, income, spent, savings, rate }) => (
                                <tr key={mIdx} className="table-hover-row" style={{ borderBottom: "1px solid var(--card-border)", fontSize: 13 }}>
                                    <td style={{ padding: 12, fontWeight: 700 }}>{mName}</td>
                                    <td style={{ padding: 12, fontFamily: "var(--mono-family)" }}>{currencySymbol}{income.toLocaleString()}</td>
                                    <td style={{ padding: 12, fontFamily: "var(--mono-family)" }}>{currencySymbol}{spent.toLocaleString()}</td>
                                    <td style={{ padding: 12, fontFamily: "var(--mono-family)", color: savings < 0 ? "var(--danger)" : "var(--success)" }}>
                                        {savings < 0 ? "-" : "+"}{currencySymbol}{Math.abs(savings).toLocaleString()}
                                    </td>
                                    <td style={{ padding: 12, fontFamily: "var(--mono-family)", color: rate < 0 ? "var(--danger)" : "var(--success)" }}>
                                        {rate.toFixed(0)}%
                                    </td>
                                    <td style={{ padding: 12 }}>
                                        <span style={{
                                            fontSize: 10, fontWeight: 700,
                                            background: savings < 0 ? "rgba(239,68,68,0.1)" : "rgba(34,197,94,0.1)",
                                            color: savings < 0 ? "var(--danger)" : "var(--success)",
                                            padding: "2px 8px", borderRadius: 4
                                        }}>
                                            {savings < 0 ? "DEFICIT" : "SURPLUS"}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
