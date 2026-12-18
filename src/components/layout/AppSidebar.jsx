import { LuChartLine, LuList, LuTarget, LuPiggyBank, LuCalendar, LuSettings, LuWallet, LuChevronLeft, LuCreditCard, LuLandmark, LuTrophy, LuTrendingUp, LuHeartPulse } from "react-icons/lu";

const NAV_GROUPS = [
    {
        label: "Overview",
        items: [
            { id: "dashboard", label: "Dashboard", icon: <LuChartLine size={17} /> },
            { id: "transactions", label: "Transactions", icon: <LuList size={17} /> },
            { id: "financial_health", label: "Financial Health", icon: <LuHeartPulse size={17} /> },
            { id: "yearly", label: "Yearly Overview", icon: <LuCalendar size={17} /> },
        ],
    },
    {
        label: "Money",
        items: [
            { id: "accounts", label: "Accounts", icon: <LuLandmark size={17} /> },
            { id: "budget", label: "Budget & Income", icon: <LuTarget size={17} /> },
            { id: "savings_goals", label: "Savings & Goals", icon: <LuTrophy size={17} /> },
            { id: "investments", label: "Investments", icon: <LuTrendingUp size={17} /> },
            { id: "money_dist", label: "Money Distribution", icon: <LuPiggyBank size={17} /> },
            { id: "credit_cards", label: "Credit Cards", icon: <LuCreditCard size={17} /> },
        ],
    },
    {
        label: "Account",
        items: [
            { id: "settings", label: "Settings", icon: <LuSettings size={17} /> },
        ],
    },
];

export default function AppSidebar({ tab, setTab, isSidebarCollapsed, setIsSidebarCollapsed }) {
    return (
        <aside className={`desktop-sidebar ${isSidebarCollapsed ? "sidebar-collapsed" : "sidebar-expanded"}`}>
            {/* Brand */}
            <div style={{
                padding: isSidebarCollapsed ? "24px 0" : "22px 20px",
                display: "flex", alignItems: "center",
                justifyContent: isSidebarCollapsed ? "center" : "flex-start",
                gap: 12, borderBottom: "1px solid var(--sidebar-border)",
            }}>
                <div style={{
                    width: 34, height: 34, borderRadius: "var(--radius-md)",
                    background: "var(--primary-gradient)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    flexShrink: 0, boxShadow: "0 4px 12px rgba(168,85,247,0.25)",
                }}>
                    <LuWallet size={18} color="#FFFFFF" />
                </div>
                {!isSidebarCollapsed && (
                    <span style={{
                        fontFamily: "var(--heading-family)", fontSize: 19, fontWeight: 900,
                        background: "var(--primary-gradient)",
                        WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
                        letterSpacing: -0.3,
                    }}>
                        SpendSmart
                    </span>
                )}
            </div>

            {/* Nav groups */}
            <nav style={{ flex: 1, padding: "16px 10px", display: "flex", flexDirection: "column", gap: 4, overflowY: "auto" }}>
                {NAV_GROUPS.map((group, gi) => (
                    <div key={group.label}>
                        {/* Group label — only when expanded */}
                        {!isSidebarCollapsed && (
                            <div style={{
                                fontSize: 10, fontWeight: 700, letterSpacing: 1,
                                color: "var(--text-tertiary)", textTransform: "uppercase",
                                padding: "8px 8px 6px",
                                marginTop: gi > 0 ? 8 : 0,
                            }}>
                                {group.label}
                            </div>
                        )}
                        {/* Divider when collapsed */}
                        {isSidebarCollapsed && gi > 0 && (
                            <div style={{ height: 1, background: "var(--sidebar-border)", margin: "8px 8px" }} />
                        )}

                        {group.items.map(item => {
                            const isActive = tab === item.id;
                            return (
                                <div key={item.id} className="nav-item-wrapper">
                                    <button
                                        onClick={() => setTab(item.id)}
                                        className="ph-btn"
                                        aria-label={item.label}
                                        aria-current={isActive ? "page" : undefined}
                                        style={{
                                            display: "flex", alignItems: "center",
                                            gap: 12, width: "100%",
                                            padding: isSidebarCollapsed ? "11px 0" : "10px 12px",
                                            justifyContent: isSidebarCollapsed ? "center" : "flex-start",
                                            border: "none",
                                            borderRadius: "var(--radius-md)",
                                            cursor: "pointer",
                                            color: isActive ? "var(--primary)" : "var(--text-secondary)",
                                            background: isActive
                                                ? "rgba(168,85,247,0.10)"
                                                : "transparent",
                                            transition: "var(--transition-fast)",
                                            textAlign: "left",
                                            position: "relative",
                                        }}
                                    >
                                        {/* Active indicator */}
                                        {isActive && (
                                            <span style={{
                                                position: "absolute", left: 0, top: "50%",
                                                transform: "translateY(-50%)",
                                                width: 3, height: 18, borderRadius: "0 3px 3px 0",
                                                background: "var(--primary)",
                                            }} />
                                        )}
                                        <span style={{
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            width: 20, height: 20, flexShrink: 0,
                                            color: isActive ? "var(--primary)" : "var(--text-secondary)",
                                        }}>
                                            {item.icon}
                                        </span>
                                        {!isSidebarCollapsed && (
                                            <span className="nav-item-text" style={{ fontSize: 13, fontWeight: isActive ? 700 : 500, lineHeight: 1.2 }}>
                                                {item.label}
                                            </span>
                                        )}
                                    </button>
                                    {isSidebarCollapsed && (
                                        <div className="sidebar-tooltip">{item.label}</div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ))}
            </nav>

            {/* Collapse toggle */}
            <div style={{ padding: "12px 10px", borderTop: "1px solid var(--sidebar-border)" }}>
                <button
                    onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                    className="ph-btn"
                    aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                    style={{
                        display: "flex", alignItems: "center",
                        justifyContent: isSidebarCollapsed ? "center" : "flex-start",
                        gap: 12, width: "100%",
                        padding: isSidebarCollapsed ? "11px 0" : "10px 12px",
                        border: "none", borderRadius: "var(--radius-md)",
                        background: "var(--input-bg)", color: "var(--text-secondary)",
                        cursor: "pointer", transition: "var(--transition-fast)",
                    }}
                >
                    <LuChevronLeft
                        size={15}
                        style={{ transition: "transform 0.25s ease", transform: isSidebarCollapsed ? "rotate(180deg)" : "rotate(0deg)", flexShrink: 0 }}
                    />
                    {!isSidebarCollapsed && (
                        <span className="collapse-text" style={{ fontSize: 13, fontWeight: 600 }}>Collapse Menu</span>
                    )}
                </button>
            </div>
        </aside>
    );
}
