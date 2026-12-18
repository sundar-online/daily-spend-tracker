import { LuTrendingUp, LuTrendingDown, LuCircleCheck, LuArrowRight, LuX } from "react-icons/lu";
import { MONTHS } from "../utils/constants";
import { monthKey } from "../utils/storage";
import { filterIncomeEntriesForMonth, sumExpenses } from "../utils/financeCalculations";

export default function MonthReviewModal({
    isOpen,
    onClose,
    viewMonth,
    viewYear,
    allUserData,
    onSetupBudget,
    currencySymbol = "₹"
}) {
    if (!isOpen) return null;

    const currentKey = monthKey(viewMonth, viewYear);
    const monthData = allUserData?.months?.[currentKey];

    const expenses = monthData?.expenses || [];
    const incomeEntries = filterIncomeEntriesForMonth(
        allUserData?.incomeEntries || [],
        viewYear,
        viewMonth
    );

    const actualIncome = incomeEntries.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const actualSpent = sumExpenses(expenses);
    const netSavings = actualIncome - actualSpent;
    const savingsRate = actualIncome > 0 ? (netSavings / actualIncome) * 100 : 0;
    const isSurplus = netSavings >= 0;

    return (
        <div className="ss-modal-overlay" onClick={onClose}>
            <div className="ss-modal-panel" onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div className="ss-modal-header">
                    <h3 className="ss-modal-title">
                        <LuCircleCheck size={20} style={{ color: "var(--success)" }} />
                        {MONTHS[viewMonth]} Month Review
                    </h3>
                    <button type="button" className="ss-modal-close" onClick={onClose} aria-label="Close review modal"><LuX size={15} /></button>
                </div>

                <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6, margin: "0 0 20px" }}>
                    Here is a quick summary of your financial performance for <strong>{MONTHS[viewMonth]} {viewYear}</strong>.
                </p>

                {/* Surplus / Deficit indicator */}
                <div style={{
                    display: "flex", alignItems: "center", gap: 14,
                    background: isSurplus ? "rgba(34,197,94,0.07)" : "rgba(239,68,68,0.07)",
                    border: `1px solid ${isSurplus ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}`,
                    padding: "14px 18px", borderRadius: "var(--radius-lg)", marginBottom: 20,
                }}>
                    {isSurplus
                        ? <LuTrendingUp size={22} style={{ color: "var(--success)", flexShrink: 0 }} />
                        : <LuTrendingDown size={22} style={{ color: "var(--danger)", flexShrink: 0 }} />
                    }
                    <div>
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: isSurplus ? "var(--success)" : "var(--danger)" }}>
                            {isSurplus ? "Net Surplus Created" : "Net Deficit Incurred"}
                        </h4>
                        <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
                            {isSurplus
                                ? `You saved ${currencySymbol}${netSavings.toLocaleString()} (${savingsRate.toFixed(0)}% savings rate).`
                                : `You spent ${currencySymbol}${Math.abs(netSavings).toLocaleString()} more than you received.`
                            }
                        </p>
                    </div>
                </div>

                {/* Summary rows */}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 24 }}>
                    {[
                        ["Actual Income Logged", `${currencySymbol}${actualIncome.toLocaleString()}`, "var(--success)"],
                        ["Actual Expenses Logged", `${currencySymbol}${actualSpent.toLocaleString()}`, "var(--danger)"],
                        ["Net Rollover Position", `${isSurplus ? "+" : "-"}${currencySymbol}${Math.abs(netSavings).toLocaleString()}`, isSurplus ? "var(--success)" : "var(--danger)"],
                    ].map(([label, val, color], idx) => (
                        <div key={idx} style={{
                            display: "flex", justifyContent: "space-between", alignItems: "center",
                            padding: "10px 14px", background: "var(--input-bg)",
                            borderRadius: "var(--radius-md)", border: "1px solid var(--card-border)",
                        }}>
                            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{label}</span>
                            <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--mono-family)", color }}>{val}</span>
                        </div>
                    ))}
                </div>

                {/* Actions */}
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <button
                        type="button"
                        onClick={() => { onSetupBudget(); onClose(); }}
                        className="ss-btn ss-btn-primary ph-btn"
                        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                    >
                        Set Up Next Month's Budget <LuArrowRight size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="ss-btn ss-btn-secondary ph-btn"
                        style={{ width: "100%" }}
                    >
                        Dismiss Review
                    </button>
                </div>
            </div>
        </div>
    );
}
