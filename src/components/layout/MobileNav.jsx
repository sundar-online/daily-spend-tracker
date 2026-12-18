import { LuChartLine, LuList, LuTarget, LuPiggyBank, LuCalendar, LuSettings, LuPlus, LuCreditCard, LuLandmark, LuTrophy, LuTrendingUp, LuHeartPulse } from "react-icons/lu";

const MOBILE_ITEMS = [
    { id: "dashboard", label: "Home", icon: <LuChartLine size={20} /> },
    { id: "transactions", label: "Txns", icon: <LuList size={20} /> },
    { id: "accounts", label: "Accts", icon: <LuLandmark size={20} /> },
    { id: "budget", label: "Budget", icon: <LuTarget size={20} /> },
    { id: "savings_goals", label: "Goals", icon: <LuTrophy size={20} /> },
    { id: "investments", label: "Invest", icon: <LuTrendingUp size={20} /> },
    { id: "financial_health", label: "Health", icon: <LuHeartPulse size={20} /> },
    { id: "money_dist", label: "Dist.", icon: <LuPiggyBank size={20} /> },
    { id: "credit_cards", label: "Cards", icon: <LuCreditCard size={20} /> },
    { id: "yearly", label: "Yearly", icon: <LuCalendar size={20} /> },
    { id: "settings", label: "Settings", icon: <LuSettings size={20} /> }
];

/**
 * MobileNav — Bottom navigation bar + FAB + Quick Actions overlay.
 */
export default function MobileNav({
    tab, setTab,
    showQuickActions, setShowQuickActions,
    onAddExpense, onOpenCatManager, onOpenRecurring, onEditBudget,
    hasBudget = true, onOpenAddMoney
}) {
    const desktopActions = [
        { label: "Add Expense", action: () => { onAddExpense(); setShowQuickActions(false); } },
        ...(hasBudget && onOpenAddMoney ? [{ label: "Add Money", action: () => { onOpenAddMoney(); setShowQuickActions(false); } }] : []),
        { label: "Manage Categories", action: () => { onOpenCatManager(); setShowQuickActions(false); } },
        { label: "Manage Recurring", action: () => { onOpenRecurring(); setShowQuickActions(false); } }
    ];

    const mobileActions = [
        { label: "Add Expense", sub: "Log new spending", action: () => { onAddExpense(); setShowQuickActions(false); } },
        { label: "Categories", sub: "Define custom tags", action: () => { onOpenCatManager(); setShowQuickActions(false); } },
        { label: "Recurring", sub: "Set recurring rules", action: () => { onOpenRecurring(); setShowQuickActions(false); } },
        ...(hasBudget && onOpenAddMoney ? [{
            label: "Add Money",
            sub: "Add income to budget",
            action: () => { onOpenAddMoney(); setShowQuickActions(false); }
        }] : []),
        {
            label: hasBudget ? "Adjust Budget" : "Set Up Budget",
            sub: hasBudget ? "Modify monthly limit" : "Configure monthly budget",
            action: () => { onEditBudget(); setShowQuickActions(false); }
        }
    ];

    return (
        <>
            {/* Bottom nav bar — horizontally scrollable for 7 tabs */}
            <nav className="mobile-nav-bar">
                <div className="mobile-nav-scroll">
                    {MOBILE_ITEMS.map((item) => {
                        const isActive = tab === item.id;
                        return (
                            <button
                                key={item.id}
                                className={`mobile-nav-item ${isActive ? "active" : ""}`}
                                onClick={() => setTab(item.id)}
                                aria-label={item.label}
                                aria-current={isActive ? "page" : undefined}
                            >
                                {item.icon}
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </div>
            </nav>

            {/* Floating action button */}
            <button
                className={`mobile-fab ${showQuickActions ? "open" : ""}`}
                onClick={() => setShowQuickActions(!showQuickActions)}
                aria-label={showQuickActions ? "Close quick actions" : "Open quick actions"}
                aria-expanded={showQuickActions}
            >
                <LuPlus size={24} />
            </button>

            {/* Quick actions overlay */}
            {showQuickActions && (
                <>
                    <div className="quick-actions-overlay" onClick={() => setShowQuickActions(false)} aria-hidden="true" />

                    {/* Desktop popover */}
                    <div className="quick-actions-menu-desktop desktop-only" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {desktopActions.map((act, i) => (
                            <button
                                key={i}
                                onClick={act.action}
                                style={{
                                    border: "none", background: "transparent",
                                    color: "var(--text-primary)", padding: "10px 16px",
                                    fontSize: 13, fontWeight: 600, textAlign: "left",
                                    cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit"
                                }}
                            >
                                {act.label}
                            </button>
                        ))}
                    </div>

                    {/* Mobile bottom sheet */}
                    <div className="quick-actions-bottom-sheet mobile-only">
                        <div style={{ width: 40, height: 4, background: "var(--card-border)", borderRadius: 2, margin: "0 auto 20px" }} />
                        <h4 style={{ margin: "0 0 20px", textAlign: "center", fontWeight: 800, color: "var(--text-primary)" }}>
                            Quick Operations
                        </h4>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                            {mobileActions.map((act, i) => (
                                <button
                                    key={i}
                                    onClick={act.action}
                                    style={{
                                        background: "var(--input-bg)", border: "1px solid var(--card-border)",
                                        borderRadius: 14, padding: 16, cursor: "pointer",
                                        textAlign: "left", display: "flex", flexDirection: "column", gap: 4, fontFamily: "inherit"
                                    }}
                                >
                                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>{act.label}</div>
                                    <div style={{ fontSize: 10, color: "var(--text-tertiary)" }}>{act.sub}</div>
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </>
    );
}
