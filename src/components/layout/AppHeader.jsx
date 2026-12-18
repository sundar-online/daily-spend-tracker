import { LuUser, LuBookOpen } from "react-icons/lu";
import MonthNavigator from "../MonthNavigator";

const TAB_LABELS = {
    dashboard:        "Dashboard",
    transactions:     "Transactions",
    accounts:         "Accounts",
    budget:           "Budget & Income",
    savings_goals:    "Savings & Goals",
    investments:      "Investments",
    financial_health: "Financial Health",
    money_dist:       "Money Distribution",
    credit_cards:     "Credit Cards",
    yearly:           "Yearly Overview",
    settings:         "Settings",
};

/**
 * AppHeader — Sticky top bar with month navigator + tab title + avatar.
 */
export default function AppHeader({ viewMonth, viewYear, onMonthChange, showDrawer, setShowDrawer, onNavigateSettings, tab, username }) {
    return (
        <header className="app-header">
            {/* Left: month navigator */}
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <MonthNavigator
                    viewMonth={viewMonth}
                    viewYear={viewYear}
                    onMonthChange={onMonthChange}
                />
                {/* Tab title — desktop only */}
                {tab && (
                    <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                    }}>
                        <span style={{
                            width: 1,
                            height: 20,
                            background: "var(--card-border)",
                            display: "block",
                        }} />
                        <span style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: "var(--text-tertiary)",
                            letterSpacing: 0.2,
                        }}>
                            {TAB_LABELS[tab] || tab}
                        </span>
                    </div>
                )}
            </div>

            {/* Right: notes drawer + avatar/settings button */}
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {setShowDrawer && (
                    <button
                        type="button"
                        onClick={() => setShowDrawer(!showDrawer)}
                        className="ph-btn"
                        style={{
                            background: showDrawer ? "var(--accent-glow)" : "var(--input-bg)",
                            border: "1px solid var(--card-border)",
                            color: showDrawer ? "var(--primary)" : "var(--text-primary)",
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "0 14px",
                            height: 34,
                            borderRadius: 10,
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                            fontFamily: "inherit",
                        }}
                    >
                        <LuBookOpen size={14} />
                        <span>Notes &amp; Goals</span>
                    </button>
                )}
                <button
                    onClick={onNavigateSettings}
                    className="ph-btn"
                    title="Settings"
                    aria-label="Go to Settings"
                    style={{
                        width: 34,
                        height: 34,
                        borderRadius: "var(--radius-md)",
                        background: "var(--primary-gradient)",
                        color: "#FFFFFF",
                        border: "none",
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        boxShadow: "0 4px 12px rgba(168, 85, 247, 0.2)",
                        fontFamily: "var(--heading-family)",
                    }}
                >
                    {username ? username.slice(0, 1).toUpperCase() : <LuUser size={16} />}
                </button>
            </div>
        </header>
    );
}
