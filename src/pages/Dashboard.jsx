/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useMemo, useEffect } from "react";
import {
    AreaChart, Area, PieChart, Pie, Cell, BarChart, Bar,
    LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, ReferenceLine
} from "recharts";
import {
    LuChartLine, LuList, LuWallet, LuPiggyBank, LuSettings,
    LuChevronLeft, LuChevronRight, LuPlus, LuLogOut, LuUser,
    LuBell, LuCoins, LuInfo, LuSearch, LuCalendar, LuChevronDown,
    LuArrowUp, LuArrowDown, LuBookOpen, LuFolderOpen, LuTrash2,
    LuFlame, LuTarget, LuHistory, LuMenu, LuX
} from "react-icons/lu";
import { MONTHS, CURRENT_MONTH, CURRENT_YEAR, TODAY, DEFAULT_CATS, DAY_NAMES } from "../utils/constants";
import { monthKey } from "../utils/storage";
import { S, FontLink } from "../styles/shared.jsx";
import MonthNavigator from "../components/MonthNavigator";
import AddExpenseModal from "../components/AddExpenseModal";
import NotesPanel from "../components/NotesPanel";
import RecurringManagerModal from "../components/RecurringManagerModal";
import CategoryManager from "../components/CategoryManager";
import CustomDropdown from "../components/CustomDropdown";
import IncomeEntriesPanel from "../components/IncomeEntriesPanel";

export default function Dashboard({
    username, allUserData, currentBudget,
    onAddExpense, onDeleteExpense, onLogout,
    onEditBudget, onSaveCategories, onSaveNotes,
    onSaveSavingsGoal, onContributeToGoal, onDeleteSavingsGoal,
    onEnsureMonthInitialized,
    onAddIncomeEntry, onDeleteIncomeEntry,
    onSaveAccountBalances, onSaveMoneyDistribution,
    onSaveRecurringRule, onDeleteRecurringRule,
    showToast, askConfirm
}) {
    // ── Navigation & Views ───────────────────────────────────────────────────
    const [tab, setTab] = useState("dashboard"); // "dashboard", "transactions", "budget", "money_dist", "yearly", "settings"
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [showDrawer, setShowDrawer] = useState(false); // Notes & Savings goals
    const [showModal, setShowModal] = useState(false); // Add Expense
    const [showCatManager, setShowCatManager] = useState(false);
    const [showRecurringModal, setShowRecurringModal] = useState(false);
    const [showQuickActions, setShowQuickActions] = useState(false);

    // ── Filters & Search ─────────────────────────────────────────────────────
    const [filterCat, setFilterCat] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");

    // ── Month Selection ──────────────────────────────────────────────────────
    const [viewMonth, setViewMonth] = useState(CURRENT_MONTH);
    const [viewYear, setViewYear] = useState(CURRENT_YEAR);

    // ── App Settings / Theme & Currency ──────────────────────────────────────
    const [darkMode, setDarkMode] = useState(() => {
        return localStorage.getItem("spendsmart_theme") === "dark";
    });
    const [currency, setCurrency] = useState(() => {
        return localStorage.getItem("spendsmart_currency") || "INR";
    });
    const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
        return localStorage.getItem("spendsmart_notifications") !== "false";
    });

    // ── Money Distribution Planner Local State ──────────────────────────────
    const [distIncome, setDistIncome] = useState("");
    const [selectedDistCat, setSelectedDistCat] = useState("Food");
    const [customCatName, setCustomCatName] = useState("");
    const [distAmount, setDistAmount] = useState("");

    // ── Income Goal Sources Local State ─────────────────────────────────────
    const [newSourceName, setNewSourceName] = useState("");
    const [newSourceAmount, setNewSourceAmount] = useState("");
    const [isEditingGoalSources, setIsEditingGoalSources] = useState(false);

    // ── Account Balances Local State ────────────────────────────────────────
    const [isEditingBalances, setIsEditingBalances] = useState(false);
    const [tempBalances, setTempBalances] = useState({ Slice: 0, Cash: 0, Bank: 0 });

    // Sync theme with DOM
    useEffect(() => {
        document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
        localStorage.setItem("spendsmart_theme", darkMode ? "dark" : "light");
    }, [darkMode]);

    // Ensure month metadata is initialized in Firestore
    useEffect(() => {
        if (viewMonth !== null && viewYear !== null && onEnsureMonthInitialized) {
            onEnsureMonthInitialized(viewMonth, viewYear);
        }
    }, [viewMonth, viewYear]);

    // ── Memoized Data Bindings ───────────────────────────────────────────────
    const viewedMonthKey = useMemo(() => monthKey(viewMonth, viewYear), [viewMonth, viewYear]);
    const viewedMonthData = useMemo(() => allUserData?.months?.[viewedMonthKey] || {}, [allUserData, viewedMonthKey]);

    // Core Collections
    const expenses = useMemo(() => viewedMonthData.expenses || [], [viewedMonthData]);
    const budget = useMemo(() => viewedMonthData.budget || null, [viewedMonthData]);
    const cats = useMemo(() => allUserData?.customCategories || DEFAULT_CATS, [allUserData]);
    const allMonthKeys = useMemo(() => Object.keys(allUserData?.months || {}).sort(), [allUserData]);

    // Filter income history entries for the viewed month
    const incomeEntries = useMemo(() => {
        const allInc = allUserData?.incomeEntries || [];
        const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
        return allInc.filter(e => e.date.startsWith(monthPrefix));
    }, [allUserData?.incomeEntries, viewMonth, viewYear]);

    const accounts = useMemo(() => allUserData?.accounts || { Slice: 0, Cash: 0, Bank: 0 }, [allUserData]);

    // Currency Formatting
    const currencySymbol = useMemo(() => {
        if (currency === "USD") return "$";
        if (currency === "EUR") return "€";
        if (currency === "GBP") return "£";
        return "₹";
    }, [currency]);

    // Summary calculations
    const totalSpent = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
    const actualReceived = useMemo(() => incomeEntries.reduce((s, e) => s + e.amount, 0), [incomeEntries]);
    const expectedIncome = useMemo(() => budget ? budget.total : 0, [budget]);
    const availableBudget = useMemo(() => budget ? (budget.availableBudget || budget.total) : 0, [budget]);
    const remaining = useMemo(() => availableBudget - totalSpent, [availableBudget, totalSpent]);
    const usedPct = useMemo(() => availableBudget > 0 ? Math.min(100, (totalSpent / availableBudget) * 100) : 0, [availableBudget, totalSpent]);

    const activeDaysCount = useMemo(() => new Set(expenses.map(e => e.date)).size, [expenses]);
    const avgDailySpend = useMemo(() => activeDaysCount > 0 ? totalSpent / activeDaysCount : 0, [totalSpent, activeDaysCount]);

    const totalSavings = useMemo(() => {
        const goals = allUserData?.savingsGoals || [];
        return goals.reduce((sum, g) => sum + (Number(g.savedAmount) || 0), 0);
    }, [allUserData?.savingsGoals]);

    // Initialize/sync balances state editor
    useEffect(() => {
        setTempBalances({
            Slice: accounts.Slice ?? 0,
            Cash: accounts.Cash ?? 0,
            Bank: accounts.Bank ?? 0
        });
    }, [accounts]);

    // Initialize/sync money distribution planner values
    useEffect(() => {
        if (budget?.moneyDistribution) {
            setDistIncome(String(budget.moneyDistribution.totalReceived || availableBudget || 0));
        } else {
            setDistIncome(String(availableBudget || 0));
        }
    }, [budget, availableBudget]);

    // ── Income Streaks Calculation ──────────────────────────────────────────
    const incomeStreak = useMemo(() => {
        let currentStreak = 0;
        let maxStreak = 0;

        // Loop chronologically through months
        for (const key of allMonthKeys) {
            const mData = allUserData.months?.[key] || {};
            const mBudget = mData.budget || null;
            const expected = mBudget ? mBudget.total : 0;

            // Received income for this month key
            const [yStr, mStr] = key.split("-");
            const incPrefix = `${yStr}-${mStr}`;
            const monthlyInc = (allUserData.incomeEntries || []).filter(e => e.date.startsWith(incPrefix));
            const received = monthlyInc.reduce((sum, item) => sum + item.amount, 0);

            if (expected > 0 && received >= expected) {
                currentStreak += 1;
                if (currentStreak > maxStreak) maxStreak = currentStreak;
            } else {
                currentStreak = 0;
            }

            // Break if we reach viewedMonthKey
            if (key === viewedMonthKey) break;
        }

        return { current: currentStreak, max: maxStreak };
    }, [allMonthKeys, allUserData, viewedMonthKey]);

    // ── Expected vs Actual Comparison Calculations ──────────────────────────
    const incomeSourceComparison = useMemo(() => {
        const expectedList = budget?.sources || [];
        const compared = expectedList.map(exp => {
            // Find received income entries that match this expected source (case-insensitive contains)
            const matched = incomeEntries.filter(e => e.source.toLowerCase().includes(exp.name.toLowerCase()));
            const actualSum = matched.reduce((s, item) => s + item.amount, 0);
            const progressPct = exp.amount > 0 ? Math.min(100, (actualSum / exp.amount) * 100) : 0;
            return {
                name: exp.name,
                expected: exp.amount,
                actual: actualSum,
                progressPct
            };
        });

        // Unplanned / Other Received entries that didn't match any expected sources
        const matchedIds = new Set();
        expectedList.forEach(exp => {
            incomeEntries.forEach(e => {
                if (e.source.toLowerCase().includes(exp.name.toLowerCase())) {
                    matchedIds.add(e.id);
                }
            });
        });

        const unplannedEntries = incomeEntries.filter(e => !matchedIds.has(e.id));
        const unplannedTotal = unplannedEntries.reduce((s, e) => s + e.amount, 0);

        return { compared, unplannedTotal, unplannedEntries };
    }, [budget, incomeEntries]);

    // ── Recharts Chart Formatters & Groupers ─────────────────────────────────

    // 1. Daily trend grouping
    const dailyTrendData = useMemo(() => {
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const data = [];
        let cumulative = 0;

        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            const daySpent = expenses.filter(e => e.date === dateStr).reduce((s, e) => s + e.amount, 0);
            cumulative += daySpent;
            data.push({
                day: d,
                date: dateStr,
                spent: daySpent,
                total: cumulative
            });
        }
        return data;
    }, [viewYear, viewMonth, expenses]);

    // 2. Category Pie Chart Grouping
    const categoryPieData = useMemo(() => {
        const group = {};
        expenses.forEach(e => {
            if (e.category !== "Savings") {
                group[e.category] = (group[e.category] || 0) + e.amount;
            }
        });
        return Object.entries(group).map(([name, value]) => ({
            name,
            value,
            color: cats[name]?.color || "#6366F1"
        })).sort((a, b) => b.value - a.value);
    }, [expenses, cats]);

    // 3. Weekly Bar Chart Grouping
    const weeklyBarData = useMemo(() => {
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const weeks = [{ week: "W1", spent: 0 }, { week: "W2", spent: 0 }, { week: "W3", spent: 0 }, { week: "W4", spent: 0 }, { week: "W5", spent: 0 }];
        expenses.forEach(e => {
            const day = parseInt(e.date.split("-")[2], 10);
            const wIdx = Math.min(4, Math.floor((day - 1) / 7));
            weeks[wIdx].spent += e.amount;
        });
        return weeks.filter((w, i) => i < 4 || (i === 4 && daysInMonth > 28));
    }, [expenses, viewYear, viewMonth]);

    // 4. Money Distribution Allocations donut chart data
    const distAllocationsList = useMemo(() => {
        return budget?.moneyDistribution?.allocations || [];
    }, [budget]);

    const distPieData = useMemo(() => {
        const allocs = distAllocationsList;
        const totalAllocated = allocs.reduce((sum, item) => sum + item.amount, 0);
        const incomeVal = Number(distIncome) || availableBudget || 0;
        const remainingCash = Math.max(0, incomeVal - totalAllocated);

        const data = allocs.map(item => {
            let color = "#64748B"; // custom / gray
            const cat = item.category;
            if (cat === "Food" || cat === "Travel") color = "#F97316";
            else if (cat === "Savings") color = "#22C55E";
            else if (cat === "Emergency Fund") color = "#EF4444";
            else if (cat === "Investment" || cat === "Gold") color = "#3B82F6";
            else if (cat === "Bills") color = "#8B5CF6";

            return {
                name: item.customName || item.category,
                value: item.amount,
                color
            };
        });

        if (remainingCash > 0) {
            data.push({
                name: "Unallocated Cash",
                value: remainingCash,
                color: "rgba(99, 102, 241, 0.15)"
            });
        }
        return data;
    }, [distAllocationsList, distIncome, availableBudget]);

    // ── Save/Delete Action Wrappers ──────────────────────────────────────────

    // Save monthly money distribution
    const handleSaveDistribution = async () => {
        const totalAlloc = distAllocationsList.reduce((sum, i) => sum + i.amount, 0);
        const incomeVal = Number(distIncome) || 0;
        if (totalAlloc > incomeVal) {
            showToast("Allocated total exceeds monthly income!", "error");
            return;
        }

        try {
            await onSaveMoneyDistribution(viewedMonthKey, {
                totalReceived: incomeVal,
                allocations: distAllocationsList
            });
        } catch (err) {
            console.error("Failed to save distribution:", err);
        }
    };

    // Add planned money allocation category
    const handleAddDistAllocation = async () => {
        if (!distAmount || Number(distAmount) <= 0) {
            showToast("Please enter a valid amount.", "warning");
            return;
        }
        const name = selectedDistCat === "Custom" ? (customCatName.trim() || "Custom") : selectedDistCat;

        // Check duplicate category allocation
        const exists = distAllocationsList.some(item => (item.category === selectedDistCat && selectedDistCat !== "Custom") || (selectedDistCat === "Custom" && item.customName === name));
        if (exists) {
            showToast("Allocation for this category already exists.", "warning");
            return;
        }

        const updated = [...distAllocationsList, {
            category: selectedDistCat,
            amount: Number(distAmount),
            customName: selectedDistCat === "Custom" ? name : null
        }];

        try {
            await onSaveMoneyDistribution(viewedMonthKey, {
                totalReceived: Number(distIncome) || availableBudget || 0,
                allocations: updated
            });
            setDistAmount("");
            setCustomCatName("");
        } catch (err) {
            console.error("Failed to add allocation:", err);
        }
    };

    // Remove allocation category
    const handleRemoveDistAllocation = async (index) => {
        const updated = distAllocationsList.filter((_, idx) => idx !== index);
        try {
            await onSaveMoneyDistribution(viewedMonthKey, {
                totalReceived: Number(distIncome) || availableBudget || 0,
                allocations: updated
            });
        } catch (err) {
            console.error("Failed to remove allocation:", err);
        }
    };



    // Add planned income source
    const handleAddIncomeSource = async () => {
        if (!newSourceName.trim() || !newSourceAmount || Number(newSourceAmount) <= 0) {
            showToast("Enter a valid name and amount.", "warning");
            return;
        }
        const existingSources = budget?.sources || [];
        const updatedSources = [...existingSources, {
            name: newSourceName.trim(),
            amount: Number(newSourceAmount)
        }];

        const updatedTotal = updatedSources.reduce((s, item) => s + item.amount, 0);

        try {
            await onEditBudget({
                ...budget,
                sources: updatedSources,
                total: updatedTotal,
                availableBudget: updatedTotal + (budget.carryForwardFromPrevMonth || 0)
            });
            setNewSourceName("");
            setNewSourceAmount("");
            showToast("Income goal source added!", "success");
        } catch (err) {
            console.error("Failed to add income source:", err);
        }
    };

    // Remove planned income source
    const handleRemoveIncomeSource = async (index) => {
        const existingSources = budget?.sources || [];
        const updatedSources = existingSources.filter((_, idx) => idx !== index);
        const updatedTotal = updatedSources.reduce((s, item) => s + item.amount, 0);

        try {
            await onEditBudget({
                ...budget,
                sources: updatedSources,
                total: updatedTotal,
                availableBudget: updatedTotal + (budget.carryForwardFromPrevMonth || 0)
            });
            showToast("Income goal source removed.", "info");
        } catch (err) {
            console.error("Failed to remove income source:", err);
        }
    };

    // Save account balances
    const handleSaveBalances = async () => {
        try {
            await onSaveAccountBalances(tempBalances);
            setIsEditingBalances(false);
        } catch (err) {
            console.error("Failed to save balances:", err);
        }
    };

    // ── Navigation Link Mapping ──────────────────────────────────────────────
    const navItems = [
        { id: "dashboard", label: "Dashboard", icon: <LuChartLine size={18} /> },
        { id: "transactions", label: "Transactions", icon: <LuList size={18} /> },
        { id: "budget", label: "Budget & Income", icon: <LuTarget size={18} /> },
        { id: "money_dist", label: "Money Dist.", icon: <LuPiggyBank size={18} /> },
        { id: "yearly", label: "Yearly Overview", icon: <LuCalendar size={18} /> },
        { id: "settings", label: "Settings", icon: <LuSettings size={18} /> }
    ];

    // Mobile Navigation item layouts
    const mobileItems = [
        { id: "dashboard", label: "Dashboard", icon: <LuChartLine size={20} /> },
        { id: "transactions", label: "Txns", icon: <LuList size={20} /> },
        { id: "fab-spacer", label: "", icon: null },
        { id: "budget", label: "Income", icon: <LuTarget size={20} /> },
        { id: "settings", label: "Settings", icon: <LuSettings size={20} /> }
    ];

    return (
        <div style={{ ...S.app }} className="app-layout">
            <FontLink />

            {/* ── DESKTOP COLLAPSIBLE SIDEBAR ── */}
            <aside
                className={`desktop-sidebar ${isSidebarCollapsed ? "sidebar-collapsed" : "sidebar-expanded"}`}
            >
                <div style={{ padding: "24px 20px", display: "flex", alignItems: "center", gap: 12, borderBottom: "1px solid var(--sidebar-border)" }}>
                    <div style={{ fontSize: 28, flexShrink: 0 }}>💸</div>
                    {!isSidebarCollapsed && (
                        <span style={{ fontFamily: "var(--heading-family)", fontSize: 20, fontWeight: 900, background: "var(--primary-gradient)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                            SpendSmart
                        </span>
                    )}
                </div>

                <nav style={{ flex: 1, padding: "24px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
                    {navItems.map(item => {
                        const isActive = tab === item.id;
                        return (
                            <div key={item.id} className="nav-item-wrapper">
                                <button
                                    onClick={() => { setTab(item.id); }}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 14,
                                        width: "100%",
                                        padding: "14px 16px",
                                        border: "none",
                                        borderLeft: isActive ? "4px solid var(--primary)" : "4px solid transparent",
                                        borderRadius: isActive ? "0 12px 12px 0" : "12px",
                                        cursor: "pointer",
                                        color: isActive ? "var(--primary)" : "var(--text-secondary)",
                                        background: isActive ? "var(--accent-glow)" : "transparent",
                                        transition: "all 0.2s ease",
                                        textAlign: "left"
                                    }}
                                    onMouseEnter={e => {
                                        if (!isActive) e.currentTarget.style.background = "var(--input-bg)";
                                    }}
                                    onMouseLeave={e => {
                                        if (!isActive) e.currentTarget.style.background = "transparent";
                                    }}
                                >
                                    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, color: isActive ? "var(--primary)" : "var(--text-secondary)" }}>
                                        {item.icon}
                                    </span>
                                    {!isSidebarCollapsed && (
                                        <span className="nav-item-text" style={{ fontSize: 14, fontWeight: isActive ? 700 : 500 }}>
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
                </nav>

                {/* Sidebar Collapse Toggle at Footer */}
                <div style={{ padding: "16px 12px", borderTop: "1px solid var(--sidebar-border)" }}>
                    <button
                        onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: isSidebarCollapsed ? "center" : "flex-start",
                            gap: 14,
                            width: "100%",
                            padding: "12px",
                            border: "none",
                            borderRadius: 12,
                            background: "var(--input-bg)",
                            color: "var(--text-secondary)",
                            cursor: "pointer",
                            transition: "all 0.2s ease"
                        }}
                    >
                        <LuChevronLeft
                            size={16}
                            style={{
                                transition: "transform 0.25s ease",
                                transform: isSidebarCollapsed ? "rotate(180deg)" : "rotate(0deg)"
                            }}
                        />
                        {!isSidebarCollapsed && <span className="collapse-text" style={{ fontSize: 13, fontWeight: 600 }}>Collapse Menu</span>}
                    </button>
                </div>
            </aside>

            {/* ── MAIN CONTENT WORKSPACE ── */}
            <main
                className="main-content-wrap"
                style={{ paddingLeft: isSidebarCollapsed ? 80 : 240 }}
            >
                {/* ── STICKY HEADER ── */}
                <header className="app-header">
                    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                        <MonthNavigator
                            viewMonth={viewMonth}
                            viewYear={viewYear}
                            onMonthChange={(m, y) => { setViewMonth(m); setViewYear(y); }}
                        />
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                        <button
                            onClick={() => setShowDrawer(!showDrawer)}
                            style={{
                                ...S.btn,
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
                                fontWeight: 700
                            }}
                        >
                            <LuBookOpen size={14} />
                            <span style={{ display: "inline-block" }}>Notes &amp; Goals</span>
                        </button>

                        {/* Profile Avatar Trigger */}
                        <div style={{ position: "relative" }}>
                            <button
                                onClick={() => setTab("settings")}
                                style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 10,
                                    background: "var(--primary-gradient)",
                                    color: "#FFFFFF",
                                    border: "none",
                                    fontWeight: 800,
                                    fontSize: 12,
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    boxShadow: "0 4px 10px rgba(99, 102, 241, 0.15)"
                                }}
                            >
                                <LuUser size={16} />
                            </button>
                        </div>
                    </div>
                </header>

                {/* ── MAIN CONTENT TABBED VIEWPORTS ── */}
                <div style={{ padding: "24px 24px 100px" }}>

                    {/* A. DASHBOARD VIEWPORT */}
                    {tab === "dashboard" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                            {/* Stats Grid */}
                            <div className="stats-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                                {[
                                    { label: "Net Balance", val: availableBudget - totalSpent, color: "var(--primary)", gradient: "var(--primary-gradient)", icon: <LuCoins size={22} /> },
                                    { label: "Total Income", val: actualReceived, color: "var(--success)", gradient: "var(--success-gradient)", icon: <LuArrowUp size={22} /> },
                                    { label: "Total Expenses", val: totalSpent, color: "var(--danger)", gradient: "var(--danger-gradient)", icon: <LuArrowDown size={22} /> },
                                    { label: "Total Savings", val: totalSavings, color: "var(--success)", gradient: "var(--success-gradient)", icon: <LuPiggyBank size={22} /> },
                                    { label: "Avg Daily Spend", val: avgDailySpend, color: "var(--warning)", gradient: "var(--warning-gradient)", icon: <LuChartLine size={22} />, sub: `Based on ${activeDaysCount} active days` }
                                ].map((stat, i) => (
                                    <div key={i} style={{ ...S.card, position: "relative", overflow: "hidden", boxShadow: "var(--shadow-sm)" }}>
                                        <div style={{ position: "absolute", top: 12, right: 12, color: "var(--text-tertiary)", opacity: 0.8 }}>
                                            {stat.icon}
                                        </div>
                                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                                            {stat.label}
                                        </div>
                                        <div style={{ fontSize: 24, fontWeight: 900, color: stat.val < 0 ? "var(--danger)" : "var(--text-primary)", fontFamily: "var(--mono-family)" }}>
                                            {stat.val < 0 ? "-" : ""}{currencySymbol}{Math.abs(Math.round(stat.val)).toLocaleString()}
                                        </div>
                                        <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 6 }}>
                                            {stat.sub || "Tracked for viewed period"}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Budget Progress usage dial */}
                            <div style={S.card}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                                    <span style={{ fontWeight: 800, fontSize: 14, fontFamily: "var(--heading-family)" }}>Budget Utilization Goal</span>
                                    <span style={{ fontFamily: "var(--mono-family)", fontSize: 14, color: usedPct > 90 ? "var(--danger)" : usedPct > 70 ? "var(--warning)" : "var(--success)", fontWeight: 700 }}>
                                        {usedPct.toFixed(1)}%
                                    </span>
                                </div>
                                <div style={{ background: "var(--input-bg)", borderRadius: 8, height: 10, overflow: "hidden" }}>
                                    <div style={{ height: "100%", width: `${usedPct}%`, background: usedPct > 90 ? "var(--danger)" : usedPct > 70 ? "var(--warning)" : "var(--primary)", borderRadius: 8, transition: "width 0.4s ease" }} />
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-tertiary)", marginTop: 8 }}>
                                    <span>Spent: {currencySymbol}{totalSpent.toLocaleString()}</span>
                                    <span>Limit: {currencySymbol}{availableBudget.toLocaleString()}</span>
                                    {remaining < 0 && <span style={{ color: "var(--danger)", fontWeight: 700 }}>Over budget by {currencySymbol}{Math.abs(remaining).toLocaleString()}!</span>}
                                </div>
                            </div>

                            {/* Charts & Graphs section */}
                            <div className="charts-grid" style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 20 }}>
                                <div style={S.card}>
                                    <h4 style={{ margin: "0 0 16px", fontWeight: 800, fontSize: 14, fontFamily: "var(--heading-family)" }}>📊 Monthly Spending Trend</h4>
                                    <div style={{ width: "100%", height: 260 }}>
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={dailyTrendData}>
                                                <defs>
                                                    <linearGradient id="chartGlow" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.2} />
                                                        <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                                                    </linearGradient>
                                                </defs>
                                                <XAxis dataKey="day" stroke="var(--text-tertiary)" fontSize={10} axisLine={false} tickLine={false} />
                                                <YAxis stroke="var(--text-tertiary)" fontSize={10} axisLine={false} tickLine={false} />
                                                <Tooltip
                                                    contentStyle={{ background: "var(--sidebar-bg)", border: "1px solid var(--card-border)", borderRadius: 10, fontFamily: "inherit" }}
                                                    labelFormatter={d => `Day ${d}`}
                                                    formatter={v => [`₹${v.toLocaleString()}`, "Cumulative spent"]}
                                                />
                                                <Area type="monotone" dataKey="total" stroke="var(--primary)" strokeWidth={2.5} fillOpacity={1} fill="url(#chartGlow)" />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>

                                <div style={S.card}>
                                    <h4 style={{ margin: "0 0 16px", fontWeight: 800, fontSize: 14, fontFamily: "var(--heading-family)" }}>🍕 Expenditures by Category</h4>
                                    <div style={{ width: "100%", height: 260, position: "relative" }}>
                                        {categoryPieData.length === 0 ? (
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-tertiary)", fontSize: 14 }}>
                                                No expenses logged.
                                            </div>
                                        ) : (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={categoryPieData}
                                                        cx="50%"
                                                        cy="50%"
                                                        innerRadius={60}
                                                        outerRadius={80}
                                                        paddingAngle={4}
                                                        dataKey="value"
                                                    >
                                                        {categoryPieData.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={entry.color} />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip
                                                        contentStyle={{ background: "var(--sidebar-bg)", border: "1px solid var(--card-border)", borderRadius: 10, fontFamily: "inherit" }}
                                                        formatter={v => [`₹${v.toLocaleString()}`, "Spent"]}
                                                    />
                                                    <Legend layout="horizontal" verticalAlign="bottom" align="center" iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 10 }} />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Weekly Spending BarChart */}
                            <div style={S.card}>
                                <h4 style={{ margin: "0 0 16px", fontWeight: 800, fontSize: 14, fontFamily: "var(--heading-family)" }}>📅 Weekly Spending breakdown</h4>
                                <div style={{ width: "100%", height: 180 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={weeklyBarData}>
                                            <XAxis dataKey="week" stroke="var(--text-tertiary)" fontSize={10} axisLine={false} tickLine={false} />
                                            <YAxis stroke="var(--text-tertiary)" fontSize={10} axisLine={false} tickLine={false} />
                                            <Tooltip
                                                contentStyle={{ background: "var(--sidebar-bg)", border: "1px solid var(--card-border)", borderRadius: 10, fontFamily: "inherit" }}
                                                formatter={v => [`₹${v.toLocaleString()}`, "Spent"]}
                                            />
                                            <Bar dataKey="spent" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* B. TRANSACTIONS VIEWPORT */}
                    {tab === "transactions" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                            <div style={{ ...S.card, padding: 18, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                                <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={e => setSearchQuery(e.target.value)}
                                        placeholder="Search transactions..."
                                        style={{ ...S.input, paddingLeft: 40 }}
                                    />
                                    <LuSearch size={16} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)" }} />
                                </div>

                                <div style={{ width: 140 }}>
                                    <CustomDropdown
                                        value={filterCat}
                                        onChange={setFilterCat}
                                        options={["All", ...Object.keys(cats)]}
                                    />
                                </div>
                            </div>

                            <div style={S.card}>
                                <h4 style={{ margin: "0 0 16px", fontWeight: 800, fontSize: 15, fontFamily: "var(--heading-family)" }}>Transaction Log</h4>
                                {expenses.length === 0 ? (
                                    <div style={{ textAlign: "center", padding: "40px 0", color: "var(--text-tertiary)" }}>No records found.</div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                        {expenses
                                            .filter(e => filterCat === "All" || e.category === filterCat)
                                            .filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()) || e.note.toLowerCase().includes(searchQuery.toLowerCase()))
                                            .map((e, idx) => (
                                                <div
                                                    key={e.id || idx}
                                                    style={{
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        alignItems: "center",
                                                        padding: "12px 16px",
                                                        background: "var(--input-bg)",
                                                        border: "1px solid var(--card-border)",
                                                        borderRadius: 12
                                                    }}
                                                >
                                                    <div>
                                                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>{e.name}</div>
                                                        <div style={{ display: "flex", gap: 8, fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>
                                                            <span style={{ color: cats[e.category]?.color || "var(--primary)", fontWeight: 700 }}>{e.category}</span>
                                                            <span>•</span>
                                                            <span>{e.date}</span>
                                                            {e.note && (
                                                                <>
                                                                    <span>•</span>
                                                                    <span style={{ fontStyle: "italic" }}>{e.note}</span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                                                        <span style={{ fontSize: 15, fontWeight: 800, fontFamily: "var(--mono-family)", color: e.category === "Savings" ? "var(--success)" : "var(--text-primary)" }}>
                                                            {e.category === "Savings" ? "+" : "-"}{currencySymbol}{e.amount.toLocaleString()}
                                                        </span>
                                                        <button
                                                            onClick={() => {
                                                                askConfirm(`Delete transaction "${e.name}"?`, () => onDeleteExpense(e.id));
                                                            }}
                                                            style={{
                                                                background: "rgba(239, 68, 68, 0.08)",
                                                                border: "none",
                                                                borderRadius: 8,
                                                                width: 32,
                                                                height: 32,
                                                                display: "flex",
                                                                alignItems: "center",
                                                                justifyContent: "center",
                                                                color: "var(--danger)",
                                                                cursor: "pointer",
                                                                transition: "all 0.15s ease"
                                                            }}
                                                        >
                                                            <LuTrash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* C. BUDGET SETUP & INCOME HUB VIEWPORT */}
                    {tab === "budget" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
                            {/* Expense Budget Section */}
                            <div>
                                <h3 style={{ margin: "0 0 20px", fontWeight: 900, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 10 }}>
                                    <LuWallet size={24} style={{ color: "var(--primary)" }} /> Expense Budget Tracking
                                </h3>

                                <div className="money-workspace-grid">
                                    {/* svg dials */}
                                    <div style={{ ...S.card, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 280 }}>
                                        <svg width="180" height="180" viewBox="0 0 100 100">
                                            <circle cx="50" cy="50" r="42" stroke="var(--card-border)" strokeWidth="8" fill="transparent" />
                                            <circle
                                                cx="50"
                                                cy="50"
                                                r="42"
                                                stroke="var(--primary)"
                                                strokeWidth="8"
                                                fill="transparent"
                                                strokeDasharray="264"
                                                strokeDashoffset={264 - (264 * Math.min(100, usedPct)) / 100}
                                                strokeLinecap="round"
                                                style={{ transition: "stroke-dashoffset 0.5s ease" }}
                                            />
                                            <text x="50" y="52" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--text-primary)" fontFamily="var(--heading-family)">
                                                {usedPct.toFixed(0)}%
                                            </text>
                                            <text x="50" y="65" textAnchor="middle" fontSize="6" fontWeight="700" fill="var(--text-tertiary)">
                                                UTILIZED
                                            </text>
                                        </svg>
                                        <div style={{ marginTop: 16, display: "flex", gap: 12 }}>
                                            <button
                                                onClick={onEditBudget}
                                                className="btn-primary"
                                                style={{ ...S.btn, padding: "8px 16px", fontSize: 12, background: "var(--primary-gradient)", color: "#FFFFFF" }}
                                            >
                                                Adjust Budget
                                            </button>
                                            <button
                                                onClick={() => setShowRecurringModal(true)}
                                                style={{ ...S.btn, padding: "8px 16px", fontSize: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--text-primary)" }}
                                            >
                                                Recurring Rules
                                            </button>
                                        </div>
                                    </div>

                                    {/* Limits & warnings cards */}
                                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                        <div style={S.card}>
                                            <h4 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 800, color: "var(--text-secondary)" }}>Budget Summary</h4>
                                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                                                    <span>Base Limit</span>
                                                    <span style={{ fontWeight: 700, fontFamily: "var(--mono-family)" }}>₹{expectedIncome.toLocaleString()}</span>
                                                </div>
                                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                                                    <span>Carry Forward</span>
                                                    <span style={{ fontWeight: 700, fontFamily: "var(--mono-family)", color: "var(--success)" }}>+₹{(budget?.carryForwardFromPrevMonth || 0).toLocaleString()}</span>
                                                </div>
                                                <div style={{ height: 1, background: "var(--card-border)", margin: "4px 0" }} />
                                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 800 }}>
                                                    <span>Available Limit</span>
                                                    <span style={{ color: "var(--primary)", fontFamily: "var(--mono-family)" }}>₹{availableBudget.toLocaleString()}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {remaining < 0 && (
                                            <div style={{ ...S.card, border: "1px solid var(--danger)", background: "rgba(239,68,68,0.04)", display: "flex", gap: 14, alignItems: "center" }}>
                                                <div style={{ fontSize: 24 }}>⚠️</div>
                                                <div>
                                                    <h5 style={{ margin: 0, fontWeight: 800, color: "var(--danger)" }}>Over-Budget Alert</h5>
                                                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
                                                        Expenses exceed available budget limits by ₹{Math.abs(remaining).toLocaleString()}. Cut back on non-essential spending.
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Monthly Income Hub Section */}
                            <div>
                                <hr style={{ border: "none", borderTop: "1px solid var(--sidebar-border)", marginBottom: 28 }} />
                                <h3 style={{ margin: "0 0 20px", fontWeight: 900, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 10 }}>
                                    <LuTarget size={24} style={{ color: "var(--primary)" }} /> Monthly Income Hub
                                </h3>

                                {/* Income Summary Cards Grid */}
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
                                    {/* 1. Progress Card */}
                                    <div style={S.card}>
                                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>Income Goal Progress</div>
                                        <div style={{ fontSize: 22, fontWeight: 900, fontFamily: "var(--mono-family)" }}>
                                            {((actualReceived / (expectedIncome || 1)) * 100).toFixed(0)}%
                                        </div>
                                        <div style={{ background: "var(--input-bg)", borderRadius: 4, height: 6, margin: "10px 0", overflow: "hidden" }}>
                                            <div style={{ height: "100%", width: `${Math.min(100, (actualReceived / (expectedIncome || 1)) * 100)}%`, background: "var(--success)", borderRadius: 4 }} />
                                        </div>
                                        <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                            Received ₹{actualReceived.toLocaleString()} of ₹{expectedIncome.toLocaleString()} Goal
                                        </div>
                                    </div>

                                    {/* 2. Avg Weekly Income */}
                                    <div style={S.card}>
                                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Avg Weekly Income</div>
                                        <div style={{ fontSize: 22, fontWeight: 900, fontFamily: "var(--mono-family)", color: "var(--success)" }}>
                                            ₹{Math.round(actualReceived / (30 / 7)).toLocaleString()}
                                        </div>
                                        <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 16 }}>Normalized over 4.28 weeks</div>
                                    </div>

                                    {/* 3. Top Income Source */}
                                    <div style={S.card}>
                                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Top Income Source</div>
                                        {(() => {
                                            const sourceTotals = {};
                                            incomeEntries.forEach(e => {
                                                sourceTotals[e.source] = (sourceTotals[e.source] || 0) + e.amount;
                                            });
                                            const sorted = Object.entries(sourceTotals).sort((a, b) => b[1] - a[1]);
                                            if (sorted.length === 0) {
                                                return <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text-tertiary)", marginTop: 12 }}>No income logged</div>;
                                            }
                                            const topSource = sorted[0];
                                            const share = actualReceived > 0 ? ((topSource[1] / actualReceived) * 100).toFixed(0) : 0;
                                            return (
                                                <>
                                                    <div style={{ fontSize: 20, fontWeight: 900, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                        {topSource[0]}
                                                    </div>
                                                    <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 8 }}>
                                                        ₹{topSource[1].toLocaleString()} ({share}% Share)
                                                    </div>
                                                </>
                                            );
                                        })()}
                                    </div>

                                    {/* 4. Goal Streak */}
                                    <div style={S.card}>
                                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Goal Streak</div>
                                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                            <LuFlame size={28} style={{ color: incomeStreak.current > 0 ? "var(--warning)" : "var(--text-tertiary)", fill: incomeStreak.current > 0 ? "var(--warning)" : "transparent" }} />
                                            <div>
                                                <div style={{ fontSize: 20, fontWeight: 900, fontFamily: "var(--mono-family)" }}>{incomeStreak.current} months</div>
                                                <div style={{ fontSize: 10, color: "var(--text-tertiary)", marginTop: 2 }}>Longest: {incomeStreak.max} months</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Goals & Breakdown details columns */}
                                <div className="money-workspace-grid">

                                    {/* Left Column: Goals, comparison & chart */}
                                    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                                        {/* expected sources */}
                                        <div style={S.card}>
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                                                <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Monthly Income Goal</h4>
                                                <button
                                                    onClick={() => setIsEditingGoalSources(!isEditingGoalSources)}
                                                    style={{ ...S.btn, padding: "6px 14px", fontSize: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--text-primary)" }}
                                                >
                                                    {isEditingGoalSources ? "Done" : "Configure Goal"}
                                                </button>
                                            </div>

                                            {isEditingGoalSources ? (
                                                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                                    <div style={{ display: "flex", gap: 10 }}>
                                                        <input
                                                            type="text"
                                                            value={newSourceName}
                                                            onChange={e => setNewSourceName(e.target.value)}
                                                            placeholder="Source Name (e.g. Job)"
                                                            style={{ ...S.input, flex: 1.2 }}
                                                        />
                                                        <input
                                                            type="number"
                                                            value={newSourceAmount}
                                                            onChange={e => setNewSourceAmount(e.target.value)}
                                                            placeholder="₹ Amount"
                                                            style={{ ...S.input, flex: 0.8 }}
                                                        />
                                                        <button
                                                            onClick={handleAddIncomeSource}
                                                            style={{ ...S.btn, padding: "0 16px", background: "var(--primary-gradient)", color: "#FFFFFF" }}
                                                        >
                                                            Add
                                                        </button>
                                                    </div>
                                                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                                                        {(budget?.sources || []).map((src, i) => (
                                                            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", background: "var(--input-bg)", borderRadius: 10 }}>
                                                                <span style={{ fontSize: 13, fontWeight: 600 }}>{src.name}</span>
                                                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                                                    <span style={{ fontSize: 13, fontFamily: "var(--mono-family)" }}>₹{src.amount.toLocaleString()}</span>
                                                                    <button
                                                                        onClick={() => handleRemoveIncomeSource(i)}
                                                                        style={{ background: "transparent", border: "none", color: "var(--danger)", cursor: "pointer" }}
                                                                    >
                                                                        <LuX size={16} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                                    {(budget?.sources || []).length === 0 ? (
                                                        <div style={{ textAlign: "center", color: "var(--text-tertiary)", fontSize: 13, padding: "16px 0" }}>No expected income sources defined.</div>
                                                    ) : (
                                                        (budget.sources || []).map((src, i) => (
                                                            <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                                                                <span>{src.name}</span>
                                                                <span style={{ fontWeight: 700, fontFamily: "var(--mono-family)" }}>₹{src.amount.toLocaleString()}</span>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Expected vs Actual source list progress bar */}
                                        <div style={S.card}>
                                            <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Expected vs Actual</h4>
                                            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                                {incomeSourceComparison.compared.map((item, i) => {
                                                    const surplus = item.actual - item.expected;
                                                    return (
                                                        <div key={i} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                                                                <span style={{ fontWeight: 600 }}>{item.name}</span>
                                                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                                    <span style={{ fontFamily: "var(--mono-family)" }}>₹{item.actual.toLocaleString()} / ₹{item.expected.toLocaleString()}</span>
                                                                    {surplus > 0 && <span style={{ fontSize: 9, background: "rgba(34,197,94,0.12)", color: "var(--success)", padding: "2px 6px", borderRadius: 4, fontWeight: 700 }}>SURPLUS</span>}
                                                                </div>
                                                            </div>
                                                            <div style={{ background: "var(--input-bg)", height: 8, borderRadius: 4, overflow: "hidden" }}>
                                                                <div style={{ height: "100%", width: `${item.progressPct}%`, background: "var(--success)", borderRadius: 4 }} />
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                                {incomeSourceComparison.unplannedTotal > 0 && (
                                                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                                                            <span style={{ fontWeight: 600, color: "var(--primary)" }}>Other Unplanned Sources</span>
                                                            <span style={{ fontFamily: "var(--mono-family)", color: "var(--success)", fontWeight: 700 }}>+₹{incomeSourceComparison.unplannedTotal.toLocaleString()}</span>
                                                        </div>
                                                        <div style={{ background: "rgba(99,102,241,0.12)", height: 8, borderRadius: 4, overflow: "hidden" }}>
                                                            <div style={{ height: "100%", width: "100%", background: "var(--primary)", borderRadius: 4 }} />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Pie distribution chart */}
                                        <div style={S.card}>
                                            <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Income Breakdown</h4>
                                            <div style={{ width: "100%", height: 200 }}>
                                                {incomeEntries.length === 0 ? (
                                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-tertiary)", fontSize: 13 }}>
                                                        No income breakdown data.
                                                    </div>
                                                ) : (
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <PieChart>
                                                            <Pie
                                                                data={(() => {
                                                                    const sourceTotals = {};
                                                                    incomeEntries.forEach(e => {
                                                                        sourceTotals[e.category] = (sourceTotals[e.category] || 0) + e.amount;
                                                                    });
                                                                    const PALETTE = ["#6366F1", "#22C55E", "#3B82F6", "#F97316", "#8B5CF6", "#64748B"];
                                                                    return Object.entries(sourceTotals).map(([name, value], idx) => ({
                                                                        name,
                                                                        value,
                                                                        color: PALETTE[idx % PALETTE.length]
                                                                    }));
                                                                })()}
                                                                cx="50%"
                                                                cy="50%"
                                                                innerRadius={45}
                                                                outerRadius={65}
                                                                paddingAngle={3}
                                                                dataKey="value"
                                                            >
                                                                {incomeEntries.length > 0 && [0, 1, 2, 3, 4, 5].map((idx) => (
                                                                    <Cell key={`cell-${idx}`} fill={["#6366F1", "#22C55E", "#3B82F6", "#F97316", "#8B5CF6", "#64748B"][idx]} />
                                                                ))}
                                                            </Pie>
                                                            <Tooltip
                                                                contentStyle={{ background: "var(--sidebar-bg)", border: "1px solid var(--card-border)", borderRadius: 10, fontFamily: "inherit" }}
                                                                formatter={v => [`₹${v.toLocaleString()}`, "Amount"]}
                                                            />
                                                            <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 10 }} />
                                                        </PieChart>
                                                    </ResponsiveContainer>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right Column: History panel & Timeline */}
                                    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                                        {/* history logger */}
                                        <IncomeEntriesPanel
                                            incomeEntries={incomeEntries}
                                            onAdd={onAddIncomeEntry}
                                            onDelete={onDeleteIncomeEntry}
                                            showToast={showToast}
                                            askConfirm={askConfirm}
                                        />

                                        {/* Timeline */}
                                        <div style={S.card}>
                                            <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Income Timeline</h4>
                                            {incomeEntries.length === 0 ? (
                                                <div style={{ color: "var(--text-tertiary)", fontSize: 13, textAlign: "center", padding: "16px 0" }}>No history for this month.</div>
                                            ) : (
                                                <div className="income-timeline">
                                                    {incomeEntries.map((entry, idx) => (
                                                        <div key={entry.id || idx} className="income-timeline-item">
                                                            <div className="income-timeline-dot" />
                                                            <div className="income-timeline-card">
                                                                <div>
                                                                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>{entry.source}</div>
                                                                    <div style={{ fontSize: 10, color: "var(--text-tertiary)", marginTop: 2 }}>{entry.category} • {entry.date}</div>
                                                                </div>
                                                                <span style={{ fontSize: 14, fontWeight: 800, color: "var(--success)", fontFamily: "var(--mono-family)" }}>
                                                                    +₹{entry.amount.toLocaleString()}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* D. MONTHLY MONEY DISTRIBUTION VIEWPORT */}
                    {tab === "money_dist" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
                            <h3 style={{ margin: 0, fontWeight: 900, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 10 }}>
                                <LuPiggyBank size={24} style={{ color: "var(--primary)" }} /> Monthly Money Distribution
                            </h3>

                            {/* Allocation Planner summary metrics */}
                            <div className="stats-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
                                {(() => {
                                    const totalAlloc = distAllocationsList.reduce((sum, item) => sum + item.amount, 0);
                                    const incomeVal = Number(distIncome) || availableBudget || 0;
                                    const remainingCash = Math.max(0, incomeVal - totalAlloc);

                                    // Investments sum (allocations for Investment / Gold)
                                    const investVal = distAllocationsList.filter(i => i.category === "Investment" || i.category === "Gold").reduce((s, i) => s + i.amount, 0);

                                    // Savings sum (allocations for Savings / Emergency Fund)
                                    const saveVal = distAllocationsList.filter(i => i.category === "Savings" || i.category === "Emergency Fund").reduce((s, i) => s + i.amount, 0);

                                    return [
                                        { label: "Total Income", val: incomeVal, color: "var(--primary)" },
                                        { label: "Planned Allocations", val: totalAlloc, color: totalAlloc > incomeVal ? "var(--danger)" : "var(--primary)" },
                                        { label: "Remaining Cash", val: remainingCash, color: "var(--success)" },
                                        { label: "Savings Planned", val: saveVal, color: "var(--success)" },
                                        { label: "Investments Planned", val: investVal, color: "var(--primary)" }
                                    ].map((stat, i) => (
                                        <div key={i} style={S.card}>
                                            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>
                                                {stat.label}
                                            </div>
                                            <div style={{ fontSize: 20, fontWeight: 900, color: stat.color, fontFamily: "var(--mono-family)" }}>
                                                {currencySymbol}{Math.round(stat.val).toLocaleString()}
                                            </div>
                                        </div>
                                    ));
                                })()}
                            </div>

                            {/* Planner workspace grid */}
                            <div className="money-workspace-grid">

                                {/* Left workspace panel: allocation items */}
                                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                                    <div style={S.card}>
                                        <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Income Allocation Planner</h4>
                                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                            <div>
                                                <label style={S.label}>Total Income Received This Month</label>
                                                <input
                                                    type="number"
                                                    value={distIncome}
                                                    onChange={e => setDistIncome(e.target.value)}
                                                    placeholder="Income Received Amount"
                                                    style={S.input}
                                                />
                                            </div>

                                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                                                <div>
                                                    <label style={S.label}>Category Type</label>
                                                    <CustomDropdown
                                                        value={selectedDistCat}
                                                        onChange={setSelectedDistCat}
                                                        options={["Food", "Savings", "Emergency Fund", "Investment", "Gold", "Travel", "Bills", "Custom"]}
                                                    />
                                                </div>
                                                <div>
                                                    <label style={S.label}>Planned Amount</label>
                                                    <input
                                                        type="number"
                                                        value={distAmount}
                                                        onChange={e => setDistAmount(e.target.value)}
                                                        placeholder="₹ Amount"
                                                        style={S.input}
                                                    />
                                                </div>
                                            </div>

                                            {selectedDistCat === "Custom" && (
                                                <div>
                                                    <label style={S.label}>Custom Category Label</label>
                                                    <input
                                                        type="text"
                                                        value={customCatName}
                                                        onChange={e => setCustomCatName(e.target.value)}
                                                        placeholder="e.g. Rent, Subscriptions"
                                                        style={S.input}
                                                    />
                                                </div>
                                            )}

                                            <button
                                                onClick={handleAddDistAllocation}
                                                className="btn-primary"
                                                style={{ ...S.btn, background: "var(--primary-gradient)", color: "#FFFFFF", fontWeight: 700 }}
                                            >
                                                Add Allocation
                                            </button>
                                        </div>
                                    </div>

                                    {/* Allocations table card */}
                                    <div style={S.card}>
                                        <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Planning Allocations</h4>
                                        {distAllocationsList.length === 0 ? (
                                            <div style={{ textAlign: "center", color: "var(--text-tertiary)", padding: "16px 0", fontSize: 13 }}>No allocations planned yet.</div>
                                        ) : (
                                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                                {distAllocationsList.map((item, idx) => (
                                                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", background: "var(--input-bg)", border: "1px solid var(--card-border)", borderRadius: 12 }}>
                                                        <div>
                                                            <span style={{ fontSize: 14, fontWeight: 700 }}>{item.customName || item.category}</span>
                                                            <span style={{ fontSize: 10, color: "var(--text-tertiary)", marginLeft: 8, background: "var(--card-border)", padding: "2px 6px", borderRadius: 4 }}>
                                                                {item.category}
                                                            </span>
                                                        </div>
                                                        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                                                            <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--mono-family)" }}>₹{item.amount.toLocaleString()}</span>
                                                            <button
                                                                onClick={() => handleRemoveDistAllocation(idx)}
                                                                style={{ background: "transparent", border: "none", color: "var(--danger)", cursor: "pointer" }}
                                                            >
                                                                <LuTrash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {distAllocationsList.length > 0 && (
                                            <button
                                                onClick={handleSaveDistribution}
                                                className="btn-primary"
                                                style={{ ...S.btn, width: "100%", background: "var(--success-gradient)", color: "#FFFFFF", fontWeight: 700, marginTop: 16 }}
                                            >
                                                Save Allocation Plan
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Right workspace panel: Recharts donut chart */}
                                <div style={S.card}>
                                    <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Distribution Visualization</h4>
                                    <div style={{ width: "100%", height: 260, position: "relative" }}>
                                        {distAllocationsList.length === 0 ? (
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-tertiary)", fontSize: 13 }}>
                                                Configure plan entries to generate layout.
                                            </div>
                                        ) : (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={distPieData}
                                                        cx="50%"
                                                        cy="50%"
                                                        innerRadius={60}
                                                        outerRadius={80}
                                                        paddingAngle={3}
                                                        dataKey="value"
                                                    >
                                                        {distPieData.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={entry.color} />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip
                                                        contentStyle={{ background: "var(--sidebar-bg)", border: "1px solid var(--card-border)", borderRadius: 10, fontFamily: "inherit" }}
                                                        formatter={(v, name) => {
                                                            const total = Number(distIncome) || availableBudget || 1;
                                                            const pct = ((v / total) * 100).toFixed(0);
                                                            return [`₹${v.toLocaleString()} (${pct}%)`, name];
                                                        }}
                                                    />
                                                    <Legend layout="horizontal" verticalAlign="bottom" align="center" iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 10 }} />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* E. ADVANCED YEARLY ANALYTICS VIEWPORT */}
                    {tab === "yearly" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
                            <h3 style={{ margin: 0, fontWeight: 900, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 10 }}>
                                <LuCalendar size={24} style={{ color: "var(--primary)" }} /> Advanced Yearly Analytics — {viewYear}
                            </h3>

                            {/* Heatmap block and financial health dials */}
                            <div className="yearly-top-grid">

                                {/* 12 month block heatmap grid */}
                                <div style={S.card}>
                                    <h4 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Monthly Savings Performance</h4>
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10 }}>
                                        {MONTHS.map((mName, mIdx) => {
                                            const mKey = monthKey(mIdx, viewYear);
                                            const mData = allUserData.months?.[mKey] || {};
                                            const mSpent = (mData.expenses || []).reduce((s, e) => s + e.amount, 0);

                                            // Find income entries for this month key
                                            const monthPrefix = `${viewYear}-${String(mIdx + 1).padStart(2, "0")}`;
                                            const monthlyInc = (allUserData.incomeEntries || []).filter(e => e.date.startsWith(monthPrefix));
                                            const mIncome = monthlyInc.reduce((sum, item) => sum + item.amount, 0);

                                            const hasData = mSpent > 0 || mIncome > 0;
                                            const rate = mIncome > 0 ? ((mIncome - mSpent) / mIncome) * 100 : 0;

                                            let cellBg = "var(--input-bg)"; // empty / gray
                                            let borderStyle = "1px solid var(--card-border)";
                                            if (hasData) {
                                                if (mSpent > mIncome) {
                                                    cellBg = "rgba(239, 68, 68, 0.15)"; // deficit
                                                    borderStyle = "1px solid rgba(239, 68, 68, 0.4)";
                                                } else if (rate >= 30) {
                                                    cellBg = "rgba(34, 197, 94, 0.3)"; // solid savings
                                                    borderStyle = "1px solid rgba(34, 197, 94, 0.6)";
                                                } else {
                                                    cellBg = "rgba(34, 197, 94, 0.12)"; // light savings
                                                    borderStyle = "1px solid rgba(34, 197, 94, 0.3)";
                                                }
                                            }

                                            return (
                                                <div
                                                    key={mIdx}
                                                    className="heatmap-block"
                                                    style={{
                                                        height: 50,
                                                        borderRadius: 8,
                                                        background: cellBg,
                                                        border: borderStyle,
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        fontSize: 12,
                                                        fontWeight: 700
                                                    }}
                                                >
                                                    {mName.slice(0, 3)}

                                                    {/* Tooltip detail block */}
                                                    <div className="heatmap-tooltip">
                                                        <div style={{ fontWeight: 800, color: "#FFFFFF", marginBottom: 6 }}>{mName} {viewYear}</div>
                                                        <div style={{ display: "flex", justifyContent: "space-between", margin: "2px 0" }}>
                                                            <span>Income:</span>
                                                            <span style={{ fontWeight: 700 }}>₹{mIncome.toLocaleString()}</span>
                                                        </div>
                                                        <div style={{ display: "flex", justifyContent: "space-between", margin: "2px 0" }}>
                                                            <span>Spent:</span>
                                                            <span style={{ fontWeight: 700 }}>₹{mSpent.toLocaleString()}</span>
                                                        </div>
                                                        <div style={{ display: "flex", justifyContent: "space-between", margin: "2px 0", color: rate < 0 ? "var(--danger)" : "var(--success)" }}>
                                                            <span>Rate:</span>
                                                            <span style={{ fontWeight: 700 }}>{rate.toFixed(0)}%</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Health Score meter dial */}
                                <div style={{ ...S.card, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                                    <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Financial Health Index</h4>
                                    {(() => {
                                        // Calculate YTD health score based on savings rates
                                        let activeMonths = 0;
                                        let aggregateRate = 0;
                                        let positiveMonths = 0;

                                        for (let m = 0; m < 12; m++) {
                                            const mKey = monthKey(m, viewYear);
                                            const mData = allUserData.months?.[mKey] || {};
                                            const mSpent = (mData.expenses || []).reduce((s, e) => s + e.amount, 0);
                                            const monthPrefix = `${viewYear}-${String(m + 1).padStart(2, "0")}`;
                                            const mIncome = (allUserData.incomeEntries || []).filter(e => e.date.startsWith(monthPrefix)).reduce((s, e) => s + e.amount, 0);

                                            if (mSpent > 0 || mIncome > 0) {
                                                activeMonths += 1;
                                                const rate = mIncome > 0 ? ((mIncome - mSpent) / mIncome) * 100 : 0;
                                                aggregateRate += Math.max(-50, rate); // cap negative impact
                                                if (rate > 0) positiveMonths += 1;
                                            }
                                        }

                                        const scoreBase = activeMonths > 0 ? (aggregateRate / activeMonths) : 0;
                                        const score = Math.max(0, Math.min(100, Math.round(((scoreBase + 30) / 60) * 100))); // normalize -30% to +30% as 0-100

                                        let label = "Needs Attention";
                                        let labelColor = "var(--danger)";
                                        if (score >= 80) { label = "Excellent"; labelColor = "var(--success)"; }
                                        else if (score >= 60) { label = "Good"; labelColor = "var(--primary)"; }
                                        else if (score >= 40) { label = "Fair"; labelColor = "var(--warning)"; }

                                        return (
                                            <div style={{ textAlign: "center" }}>
                                                <div style={{ fontSize: 36, fontWeight: 900, color: labelColor, fontFamily: "var(--mono-family)" }}>
                                                    {score}
                                                </div>
                                                <div style={{ fontSize: 13, fontWeight: 700, color: labelColor, marginTop: 4 }}>
                                                    {label}
                                                </div>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 12 }}>
                                                    Adherence based on {positiveMonths} positive months
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            {/* Extrapolations forecasts */}
                            <div style={S.card}>
                                <h4 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Year-End Prediction (Forecast)</h4>
                                {(() => {
                                    let activeMonths = 0;
                                    let totalInc = 0;
                                    let totalExp = 0;

                                    for (let m = 0; m < 12; m++) {
                                        const mKey = monthKey(m, viewYear);
                                        const mData = allUserData.months?.[mKey] || {};
                                        const mSpent = (mData.expenses || []).reduce((s, e) => s + e.amount, 0);
                                        const monthPrefix = `${viewYear}-${String(m + 1).padStart(2, "0")}`;
                                        const mIncome = (allUserData.incomeEntries || []).filter(e => e.date.startsWith(monthPrefix)).reduce((s, e) => s + e.amount, 0);

                                        if (mSpent > 0 || mIncome > 0) {
                                            activeMonths += 1;
                                            totalInc += mIncome;
                                            totalExp += mSpent;
                                        }
                                    }

                                    if (activeMonths === 0) {
                                        return <div style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Analyze data first to forecast.</div>;
                                    }

                                    const projIncome = (totalInc / activeMonths) * 12;
                                    const projExpense = (totalExp / activeMonths) * 12;
                                    const projSavings = projIncome - projExpense;

                                    return (
                                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                                            <div style={{ background: "var(--input-bg)", padding: 14, borderRadius: 12 }}>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", textTransform: "uppercase" }}>Projected Income</div>
                                                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, fontFamily: "var(--mono-family)", color: "var(--primary)" }}>
                                                    ₹{Math.round(projIncome).toLocaleString()}
                                                </div>
                                            </div>
                                            <div style={{ background: "var(--input-bg)", padding: 14, borderRadius: 12 }}>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", textTransform: "uppercase" }}>Projected Expenses</div>
                                                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, fontFamily: "var(--mono-family)", color: "var(--danger)" }}>
                                                    ₹{Math.round(projExpense).toLocaleString()}
                                                </div>
                                            </div>
                                            <div style={{ background: "var(--input-bg)", padding: 14, borderRadius: 12 }}>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", textTransform: "uppercase" }}>Projected Savings</div>
                                                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4, fontFamily: "var(--mono-family)", color: "var(--success)" }}>
                                                    ₹{Math.round(projSavings).toLocaleString()}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Monthly data grid table comparison */}
                            <div style={S.card}>
                                <h4 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Monthly Summary Table</h4>
                                <div style={{ overflowX: "auto" }}>
                                    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 500 }}>
                                        <thead>
                                            <tr style={{ borderBottom: "1px solid var(--card-border)", textAlign: "left", fontSize: 11, color: "var(--text-tertiary)", textTransform: "uppercase" }}>
                                                <th style={{ padding: 12 }}>Month</th>
                                                <th style={{ padding: 12 }}>Income</th>
                                                <th style={{ padding: 12 }}>Expenses</th>
                                                <th style={{ padding: 12 }}>Savings</th>
                                                <th style={{ padding: 12 }}>Savings Rate</th>
                                                <th style={{ padding: 12 }}>Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {MONTHS.map((mName, mIdx) => {
                                                const mKey = monthKey(mIdx, viewYear);
                                                const mData = allUserData.months?.[mKey] || {};
                                                const mSpent = (mData.expenses || []).reduce((s, e) => s + e.amount, 0);
                                                const monthPrefix = `${viewYear}-${String(mIdx + 1).padStart(2, "0")}`;
                                                const mIncome = (allUserData.incomeEntries || []).filter(e => e.date.startsWith(monthPrefix)).reduce((s, e) => s + e.amount, 0);

                                                const hasData = mSpent > 0 || mIncome > 0;
                                                const savings = mIncome - mSpent;
                                                const rate = mIncome > 0 ? (savings / mIncome) * 100 : 0;

                                                if (!hasData) return null;

                                                return (
                                                    <tr key={mIdx} className="table-hover-row" style={{ borderBottom: "1px solid var(--card-border)", fontSize: 13 }}>
                                                        <td style={{ padding: 12, fontWeight: 700 }}>{mName}</td>
                                                        <td style={{ padding: 12, fontFamily: "var(--mono-family)" }}>₹{mIncome.toLocaleString()}</td>
                                                        <td style={{ padding: 12, fontFamily: "var(--mono-family)" }}>₹{mSpent.toLocaleString()}</td>
                                                        <td style={{ padding: 12, fontFamily: "var(--mono-family)", color: savings < 0 ? "var(--danger)" : "var(--success)" }}>
                                                            {savings < 0 ? "-" : "+"}₹{Math.abs(savings).toLocaleString()}
                                                        </td>
                                                        <td style={{ padding: 12, fontFamily: "var(--mono-family)", color: rate < 0 ? "var(--danger)" : "var(--success)" }}>
                                                            {rate.toFixed(0)}%
                                                        </td>
                                                        <td style={{ padding: 12 }}>
                                                            <span style={{
                                                                fontSize: 10,
                                                                fontWeight: 700,
                                                                background: savings < 0 ? "rgba(239,68,68,0.1)" : "rgba(34,197,94,0.1)",
                                                                color: savings < 0 ? "var(--danger)" : "var(--success)",
                                                                padding: "2px 8px",
                                                                borderRadius: 4
                                                            }}>
                                                                {savings < 0 ? "DEFICIT" : "SURPLUS"}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* F. SETTINGS VIEWPORT */}
                    {tab === "settings" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 600 }}>
                            <h3 style={{ margin: 0, fontWeight: 900, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 10 }}>
                                <LuSettings size={24} style={{ color: "var(--primary)" }} /> Preferences &amp; Settings
                            </h3>

                            {/* Consolidated Card */}
                            <div style={S.card}>
                                <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 24 }}>
                                    <div style={{ width: 50, height: 50, borderRadius: 14, background: "var(--primary-gradient)", display: "flex", alignItems: "center", justifyCenter: "center", color: "#FFFFFF", fontSize: 20, fontWeight: 900, justifyContent: "center" }}>
                                        {username.slice(0, 1).toUpperCase()}
                                    </div>
                                    <div>
                                        <div style={{ fontSize: 16, fontWeight: 800 }}>{username.split("@")[0]}</div>
                                        <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{username}</div>
                                    </div>
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                                    {/* Theme Toggles */}
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <div>
                                            <div style={{ fontSize: 14, fontWeight: 700 }}>Dark Interface Theme</div>
                                            <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>Reduce screen glare in dark rooms</div>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={darkMode}
                                            onChange={e => setDarkMode(e.target.checked)}
                                            style={{ accentColor: "var(--primary)" }}
                                        />
                                    </div>

                                    {/* Currency Selects */}
                                    <div>
                                        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Currency Preference</div>
                                        <CustomDropdown
                                            value={currency}
                                            onChange={setCurrency}
                                            options={[
                                                { value: "INR", label: "INR (₹) - Indian Rupee" },
                                                { value: "USD", label: "USD ($) - US Dollar" },
                                                { value: "EUR", label: "EUR (€) - Euro" },
                                                { value: "GBP", label: "GBP (£) - British Pound" }
                                            ]}
                                        />
                                    </div>

                                    {/* Account Balances Editor */}
                                    <div>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                                            <div style={{ fontSize: 14, fontWeight: 700 }}>Savings Balances</div>
                                            <button
                                                onClick={() => {
                                                    if (isEditingBalances) {
                                                        handleSaveBalances();
                                                    } else {
                                                        setIsEditingBalances(true);
                                                    }
                                                }}
                                                style={{ ...S.btn, padding: "4px 10px", fontSize: 11, background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--text-primary)" }}
                                            >
                                                {isEditingBalances ? "Save" : "Edit"}
                                            </button>
                                        </div>

                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                                            {["Bank", "Cash", "Slice"].map((accName) => (
                                                <div key={accName} style={{ background: "var(--input-bg)", padding: "10px 14px", borderRadius: 10, display: "flex", flexDirection: "column", gap: 4 }}>
                                                    <span style={{ fontSize: 10, color: "var(--text-tertiary)", textTransform: "uppercase" }}>{accName}</span>
                                                    {isEditingBalances ? (
                                                        <input
                                                            type="number"
                                                            value={tempBalances[accName]}
                                                            onChange={e => setTempBalances(p => ({ ...p, [accName]: Number(e.target.value) }))}
                                                            style={{ ...S.input, padding: "4px 8px", fontSize: 12 }}
                                                        />
                                                    ) : (
                                                        <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--mono-family)" }}>
                                                            ₹{(accounts[accName] ?? 0).toLocaleString()}
                                                        </span>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Push Notification Toggle */}
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <div>
                                            <div style={{ fontSize: 14, fontWeight: 700 }}>Push Notifications</div>
                                            <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>Receive alerts for budget warnings</div>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={notificationsEnabled}
                                            onChange={e => {
                                                setNotificationsEnabled(e.target.checked);
                                                localStorage.setItem("spendsmart_notifications", String(e.target.checked));
                                            }}
                                            style={{ accentColor: "var(--primary)" }}
                                        />
                                    </div>

                                    <hr style={{ border: "none", borderTop: "1px solid var(--card-border)", margin: "10px 0" }} />

                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>Version 2.4.2</span>
                                        <button
                                            onClick={() => askConfirm("Log out from SpendSmart?", onLogout)}
                                            style={{
                                                ...S.btn,
                                                background: "var(--danger)",
                                                color: "#FFFFFF",
                                                padding: "10px 20px",
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 8,
                                                fontSize: 13,
                                                fontWeight: 700,
                                                boxShadow: "0 4px 12px rgba(239, 68, 68, 0.2)"
                                            }}
                                        >
                                            <LuLogOut size={14} /> Log Out
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>

            {/* ── MOBILE BOTTOM NAVIGATION BAR ── */}
            <nav className="mobile-nav-bar">
                {mobileItems.map((item, idx) => {
                    if (item.id === "fab-spacer") {
                        return <div key={idx} className="mobile-fab-placeholder" />;
                    }
                    const isActive = tab === item.id;
                    return (
                        <button
                            key={item.id}
                            className={`mobile-nav-item ${isActive ? "active" : ""}`}
                            onClick={() => { setTab(item.id); }}
                        >
                            {item.icon}
                            <span>{item.label}</span>
                        </button>
                    );
                })}
            </nav>

            {/* ── MOBILE FAB OVERLAY BUTTON ── */}
            <button
                className={`mobile-fab ${showQuickActions ? "open" : ""}`}
                onClick={() => setShowQuickActions(!showQuickActions)}
            >
                <LuPlus size={24} />
            </button>

            {/* ── QUICK ACTIONS DRAWER (MOBILE BOTTOM SHEET & DESKTOP POPOVER) ── */}
            {showQuickActions && (
                <>
                    <div className="quick-actions-overlay" onClick={() => setShowQuickActions(false)} />

                    {/* Desktop Hover popover above FAB */}
                    <div className="quick-actions-menu-desktop desktop-only" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {[
                            { label: "Add Expense", action: () => { setShowModal(true); setShowQuickActions(false); } },
                            { label: "Manage Categories", action: () => { setShowCatManager(true); setShowQuickActions(false); } },
                            { label: "Manage Recurring", action: () => { setShowRecurringModal(true); setShowQuickActions(false); } }
                        ].map((act, i) => (
                            <button
                                key={i}
                                onClick={act.action}
                                style={{
                                    border: "none",
                                    background: "transparent",
                                    color: "var(--text-primary)",
                                    padding: "10px 16px",
                                    fontSize: 13,
                                    fontWeight: 600,
                                    textAlign: "left",
                                    cursor: "pointer",
                                    whiteSpace: "nowrap"
                                }}
                            >
                                {act.label}
                            </button>
                        ))}
                    </div>

                    {/* Mobile touch-friendly bottom sheet */}
                    <div className="quick-actions-bottom-sheet mobile-only">
                        <div style={{ width: 40, height: 4, background: "rgba(255,255,255,0.15)", borderRadius: 2, margin: "0 auto 20px" }} />
                        <h4 style={{ margin: "0 0 20px", textAlign: "center", fontWeight: 800, color: "var(--text-primary)" }}>Quick Operations</h4>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                            {[
                                { label: "Add Expense", sub: "Log new spending", action: () => { setShowModal(true); setShowQuickActions(false); } },
                                { label: "Categories", sub: "Define custom tags", action: () => { setShowCatManager(true); setShowQuickActions(false); } },
                                { label: "Recurring", sub: "Set recurring rules", action: () => { setShowRecurringModal(true); setShowQuickActions(false); } },
                                { label: "Adjust Budget", sub: "Modify monthly limit", action: () => { onEditBudget(); setShowQuickActions(false); } }
                            ].map((act, i) => (
                                <button
                                    key={i}
                                    onClick={act.action}
                                    style={{
                                        background: "rgba(255,255,255,0.04)",
                                        border: "1px solid rgba(255,255,255,0.06)",
                                        borderRadius: 14,
                                        padding: 16,
                                        cursor: "pointer",
                                        textAlign: "left",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 4
                                    }}
                                >
                                    <div style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF" }}>{act.label}</div>
                                    <div style={{ fontSize: 10, color: "var(--text-tertiary)" }}>{act.sub}</div>
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}

            {/* ── DRAWERS AND MODALS ── */}

            {/* Slide-out Drawer Panel (Notes & Savings goals) */}
            {showDrawer && (
                <>
                    <div className="quick-actions-overlay" style={{ zIndex: 250 }} onClick={() => setShowDrawer(false)} />
                    <div
                        style={{
                            position: "fixed",
                            top: 0,
                            bottom: 0,
                            right: 0,
                            width: "100%",
                            maxWidth: 380,
                            background: "rgba(24, 24, 27, 0.85)",
                            borderLeft: "1px solid rgba(255, 255, 255, 0.08)",
                            boxShadow: "0 0 40px rgba(0,0,0,0.5)",
                            backdropFilter: "blur(25px)",
                            WebkitBackdropFilter: "blur(25px)",
                            zIndex: 260,
                            padding: 24,
                            display: "flex",
                            flexDirection: "column",
                            gap: 24,
                            overflowY: "auto",
                            animation: "slideInLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards"
                        }}
                    >
                        <style>{`
                            @keyframes slideInLeft {
                                from { transform: translateX(100%); }
                                to { transform: translateX(0); }
                            }
                        `}</style>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <h4 style={{ margin: 0, fontWeight: 800, fontSize: 16, fontFamily: "var(--heading-family)" }}>Notes &amp; Savings Goals</h4>
                            <button
                                onClick={() => setShowDrawer(false)}
                                style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer" }}
                            >
                                <LuX size={20} />
                            </button>
                        </div>

                        {/* Notes Panel */}
                        <NotesPanel
                            notes={allUserData?.notes || []}
                            onSave={onSaveNotes}
                            showToast={showToast}
                            savingsGoals={allUserData?.savingsGoals || []}
                            onSaveSavingsGoal={onSaveSavingsGoal}
                            onContributeToGoal={onContributeToGoal}
                            onDeleteSavingsGoal={onDeleteSavingsGoal}
                        />
                    </div>
                </>
            )}

            {/* Modal AddExpense */}
            {showModal && currentBudget && (
                <AddExpenseModal
                    budget={currentBudget}
                    customCategories={allUserData?.customCategories}
                    onAdd={onAddExpense}
                    onClose={() => setShowModal(false)}
                    showToast={showToast}
                />
            )}

            {/* Modal CategoryManager */}
            {showCatManager && (
                <CategoryManager
                    customCategories={allUserData?.customCategories}
                    onSave={onSaveCategories}
                    onClose={() => setShowCatManager(false)}
                    showToast={showToast}
                    askConfirm={askConfirm}
                />
            )}

            {/* Modal RecurringManager */}
            {showRecurringModal && (
                <RecurringManagerModal
                    recurringExpenses={allUserData?.recurringExpenses || []}
                    onSave={onSaveRecurringRule}
                    onDelete={onDeleteRecurringRule}
                    onClose={() => setShowRecurringModal(false)}
                    showToast={showToast}
                    askConfirm={askConfirm}
                />
            )}
        </div>
    );
}
