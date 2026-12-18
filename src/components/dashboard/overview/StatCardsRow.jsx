import { LuWallet, LuTrendingUp, LuTrendingDown, LuPiggyBank } from "react-icons/lu";
import StatCard from "../../ui/StatCard";

const C = {
    income: "var(--fin-income)",
    expense: "var(--fin-expense)",
    savings: "var(--fin-savings)",
    purple: "var(--primary)",
    danger: "var(--danger)",
};

export default function StatCardsRow({
    currencySymbol,
    netBalance,
    actualReceived,
    totalSpent,
    totalSavings,
    monthlySavings = 0,
    comparisonStats
}) {
    const savingsSub = monthlySavings > 0
        ? `+${currencySymbol}${Math.round(monthlySavings).toLocaleString()} contributed this month`
        : "Total saved across goals";

    return (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 24 }}>
            <StatCard
                label="Net Balance"
                value={netBalance}
                symbol={currencySymbol}
                icon={<LuWallet size={16} />}
                accentColor={netBalance < 0 ? C.danger : C.purple}
                compLabel={comparisonStats ? `vs ${comparisonStats.prevMonthName}` : undefined}
                compValue={comparisonStats ? comparisonStats.netBalancePct : undefined}
                showSign
            />
            <StatCard
                label="Total Income"
                value={actualReceived}
                symbol={currencySymbol}
                icon={<LuTrendingUp size={16} />}
                accentColor={C.income}
                compLabel={comparisonStats ? `vs ${comparisonStats.prevMonthName}` : undefined}
                compValue={comparisonStats ? comparisonStats.incomePct : undefined}
            />
            <StatCard
                label="Total Expenses"
                value={totalSpent}
                symbol={currencySymbol}
                icon={<LuTrendingDown size={16} />}
                accentColor={C.expense}
                compLabel={comparisonStats ? `vs ${comparisonStats.prevMonthName}` : undefined}
                compValue={comparisonStats ? comparisonStats.expensePct : undefined}
                invertColor
            />
            <StatCard
                label="Total Savings"
                value={totalSavings}
                symbol={currencySymbol}
                icon={<LuPiggyBank size={16} />}
                accentColor={C.savings}
                compLabel={savingsSub}
                compValue={comparisonStats ? comparisonStats.savingsPct : undefined}
            />
        </div>
    );
}
