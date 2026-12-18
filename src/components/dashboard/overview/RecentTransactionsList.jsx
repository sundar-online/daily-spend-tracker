import { LuActivity, LuArrowRight } from "react-icons/lu";
import { CATEGORY_COLORS } from "../../../utils/constants";
import { isSavingsEntry, normalizeTransactionType } from "../../../utils/financeCalculations";
import { toLocalDateString } from "../../../utils/formatters";
import ChartCard from "../../ui/ChartCard";
import EmptyState from "../../ui/EmptyState";
import CategoryIcon from "../../CategoryIcon";

function formatRecentDate(dateStr) {
    const now = new Date();
    const todayStr = toLocalDateString(now);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = toLocalDateString(yesterday);

    if (dateStr === todayStr) return "Today";
    if (dateStr === yesterdayStr) return "Yesterday";

    try {
        return new Date(dateStr + "T00:00:00").toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short"
        });
    } catch {
        return dateStr;
    }
}

export default function RecentTransactionsList({
    expenses = [],
    cats = {},
    currencySymbol,
    onNavigateToTransactions
}) {
    const recentTransactions = [...(expenses || [])]
        .sort((a, b) => new Date(b.date + 'T00:00:00') - new Date(a.date + 'T00:00:00'))
        .slice(0, 5);

    return (
        <ChartCard
            title="Recent Transactions"
            icon={<LuActivity size={15} />}
            height="auto"
            action={
                <div
                    onClick={onNavigateToTransactions}
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 700,
                        color: "var(--primary)",
                        cursor: "pointer"
                    }}
                >
                    View All <LuArrowRight size={14} />
                </div>
            }
        >
            {recentTransactions.length === 0 ? (
                <EmptyState message="No recent transactions." />
            ) : (
                <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 500 }}>
                        <thead>
                            <tr style={{
                                borderBottom: "1px solid var(--card-border)",
                                color: "var(--text-tertiary)",
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: "uppercase",
                                textAlign: "left"
                            }}>
                                <th style={{ padding: "12px 16px 12px 8px" }}>Category</th>
                                <th style={{ padding: "12px 16px" }}>Description</th>
                                <th style={{ padding: "12px 16px" }}>Date</th>
                                <th style={{ padding: "12px 16px", textAlign: "right" }}>Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {recentTransactions.map((item, idx) => {
                                const catInfo = cats[item.category] || { icon: "LuCreditCard", color: "#64748B" };
                                const formattedDate = formatRecentDate(item.date);
                                const txType = normalizeTransactionType(item);
                                const isSaving = isSavingsEntry(item);
                                const isRefund = txType === "refund";
                                const isTransfer = txType === "transfer" || txType === "debt_repayment" || txType === "investment_contribution";
                                const displayColor = CATEGORY_COLORS[item.category] || catInfo.color;
                                const sign = isSaving ? "+" : isRefund ? "+" : isTransfer ? "⇄ " : "-";
                                const amtColor = isRefund
                                    ? "var(--success)"
                                    : isSaving
                                        ? "var(--fin-savings)"
                                        : isTransfer
                                            ? "var(--primary)"
                                            : "var(--fin-expense)";

                                return (
                                    <tr
                                        key={item.id || idx}
                                        className="table-hover-row"
                                        style={{
                                            borderBottom: idx !== recentTransactions.length - 1 ? "1px solid var(--card-border)" : "none",
                                            fontSize: 13,
                                            height: 48,
                                            transition: "background 0.2s ease"
                                        }}
                                    >
                                        {/* Icon & Category */}
                                        <td style={{ padding: "12px 16px 12px 8px" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                <div style={{
                                                    width: 32,
                                                    height: 32,
                                                    borderRadius: "50%",
                                                    background: displayColor + "12",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    color: displayColor,
                                                    flexShrink: 0
                                                }}>
                                                    <CategoryIcon icon={catInfo.icon} size={15} />
                                                </div>
                                                <span style={{ fontWeight: 700, color: "var(--text-primary)" }}>
                                                    {item.category}
                                                </span>
                                            </div>
                                        </td>

                                        {/* Description */}
                                        <td style={{ padding: "12px 16px", color: "var(--text-secondary)", fontWeight: 500 }}>
                                            {item.name || "—"}
                                        </td>

                                        {/* Date */}
                                        <td style={{ padding: "12px 16px", color: "var(--text-tertiary)", fontWeight: 500 }}>
                                            {formattedDate}
                                        </td>

                                        {/* Amount */}
                                        <td style={{
                                            padding: "12px 16px",
                                            textAlign: "right",
                                            fontSize: 14,
                                            fontWeight: 800,
                                            fontFamily: "var(--mono-family)",
                                            color: amtColor
                                        }}>
                                            {sign}{currencySymbol}{item.amount.toLocaleString()}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </ChartCard>
    );
}
