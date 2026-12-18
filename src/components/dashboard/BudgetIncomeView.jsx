import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import {
    LuWallet, LuTarget, LuFlame, LuTriangleAlert, LuTrash2, LuTrendingUp,
    LuCircleCheck, LuShield, LuCalendar
} from "react-icons/lu";
import { S, useGlassTooltip } from "../../styles/shared.jsx";
import SectionHeading from "../ui/SectionHeading";
import ProgressBar from "../ui/ProgressBar";
import EmptyState from "../ui/EmptyState";
import IncomeEntriesPanel from "../IncomeEntriesPanel";
import IncomeSources from "../IncomeSources";
import CategoryIcon from "../CategoryIcon";

const INCOME_PALETTE = ["#059669", "#D4AF37", "#EA580C", "#64748B", "#7C3AED", "#85BB65"];

/**
 * BudgetIncomeView — Tab C of the Dashboard.
 *
 * Extracted from Dashboard.jsx lines 835-1190.
 * Two sections:
 *   1. Expense Budget Tracking (SVG dial + summary + over-budget alert)
 *   2. Monthly Income Hub (stat cards, goals, comparison, breakdown chart, history)
 */
export default function BudgetIncomeView({
    currencySymbol,
    viewMonth, viewYear,
    budget, hasBudget, usedPct, remaining, availableBudget, expectedIncome,
    actualReceived, incomeEntries,
    incomeStreak, incomeSourceComparison,
    isEditingGoalSources, setIsEditingGoalSources,
    onSaveBudget, onOpenRecurring, onOpenBudgetModal, onOpenAddMoney,
    onAddIncomeEntry, onDeleteIncomeEntry,
    savingsGoals = [], onSaveSavingsGoal, onContributeToGoal, onDeleteSavingsGoal,
    budgetAnalytics = null,
    budgetSettings = { annualBudgets: {}, enable503020: true, alertThresholdPct: 80 },
    onSaveBudgetSettings,
    showToast, askConfirm
}) {
    const glassTooltip = useGlassTooltip();

    const [showGoalModal, setShowGoalModal] = useState(false);
    const [goalForm, setGoalForm] = useState({ name: "", emoji: "🎯", targetAmount: "", deadline: "" });
    const [contributions, setContributions] = useState({});
    const [editingAnnual, setEditingAnnual] = useState(false);
    const [annualInput, setAnnualInput] = useState("");

    const createGoal = () => {
        const target = Number(goalForm.targetAmount);
        if (!goalForm.name.trim() || !target || target <= 0) {
            if (showToast) showToast("Enter a goal name and valid target amount.", "warning");
            return;
        }
        onSaveSavingsGoal({
            name: goalForm.name.trim(),
            emoji: goalForm.emoji.trim() || "LuTarget",
            targetAmount: target,
            deadline: goalForm.deadline || null,
        });
        setGoalForm({ name: "", emoji: "🎯", targetAmount: "", deadline: "" });
        setShowGoalModal(false);
    };

    const addContribution = (goal) => {
        const raw = contributions[goal.id];
        const amount = Number(raw);
        if (!amount || amount <= 0) {
            if (showToast) showToast("Enter a valid contribution amount.", "warning");
            return;
        }
        onContributeToGoal(goal.id, amount, goal.savedAmount, goal.name);
        setContributions((prev) => ({ ...prev, [goal.id]: "" }));
    };

    const avgWeeklyIncome = Math.round(actualReceived / (30 / 7));

    const topSourceEntry = (() => {
        const totals = {};
        incomeEntries.forEach(e => { totals[e.source] = (totals[e.source] || 0) + e.amount; });
        const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
        return sorted.length > 0 ? sorted[0] : null;
    })();

    const incomeGoalPct = expectedIncome > 0 ? Math.min(100, (actualReceived / expectedIncome) * 100) : 0;

    const incomePieData = useMemo(() => {
        const totals = {};
        (incomeEntries || []).forEach(e => {
            const cat = e.category || "Other";
            totals[cat] = (totals[cat] || 0) + (Number(e.amount) || 0);
        });
        return Object.entries(totals).map(([name, value], idx) => ({
            name,
            value,
            color: INCOME_PALETTE[idx % INCOME_PALETTE.length],
        }));
    }, [incomeEntries]);

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>

            {/* ── Section 1: Expense Budget ── */}
            <div>
                <SectionHeading icon={<LuWallet size={24} />} style={{ marginBottom: 20 }}>
                    Expense Budget Tracking
                </SectionHeading>

                <div className="money-workspace-grid">
                    {/* SVG Dial */}
                    <div style={{ ...S.card, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 280 }}>
                        <svg width="180" height="180" viewBox="0 0 100 100">
                            <circle cx="50" cy="50" r="42" stroke="var(--card-border)" strokeWidth="8" fill="transparent" />
                            <circle
                                cx="50" cy="50" r="42"
                                stroke="var(--primary)" strokeWidth="8" fill="transparent"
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
                        <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                            {onOpenAddMoney && (
                                <button
                                    type="button"
                                    onClick={() => (hasBudget ? onOpenAddMoney() : onOpenBudgetModal())}
                                    className="ph-btn"
                                    style={{ ...S.btn, padding: "8px 16px", fontSize: 12, background: "var(--primary-gradient)", color: "#FFFFFF" }}
                                >
                                    {hasBudget ? "+ Add Money" : "Set Up Budget"}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={onOpenBudgetModal}
                                className="ph-btn"
                                style={{ ...S.btn, padding: "8px 16px", fontSize: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--text-primary)" }}
                            >
                                Adjust Budget
                            </button>
                            <button
                                type="button"
                                onClick={onOpenRecurring}
                                className="ph-btn"
                                style={{ ...S.btn, padding: "8px 16px", fontSize: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--text-primary)" }}
                            >
                                Recurring Rules
                            </button>
                        </div>
                    </div>

                    {/* Summary + Alert */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        <div style={S.card}>
                            <h4 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 800, color: "var(--text-secondary)" }}>Budget Summary</h4>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {[
                                    ["Base Limit", `${currencySymbol}${expectedIncome.toLocaleString()}`, null],
                                    ["Carry Forward", `+${currencySymbol}${(budget?.carryForwardFromPrevMonth || 0).toLocaleString()}`, "var(--success)"],
                                    ["Available Limit", `${currencySymbol}${availableBudget.toLocaleString()}`, "var(--primary)"]
                                ].map(([label, val, color], i, arr) => (
                                    <div key={label}>
                                        {i === arr.length - 1 && <div style={{ height: 1, background: "var(--card-border)", margin: "4px 0" }} />}
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: i === arr.length - 1 ? 14 : 13, fontWeight: i === arr.length - 1 ? 800 : 400 }}>
                                            <span>{label}</span>
                                            <span style={{ fontFamily: "var(--mono-family)", color: color || "inherit" }}>{val}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {remaining < 0 && (
                            <div style={{ ...S.card, border: "1px solid var(--danger)", background: "rgba(239,68,68,0.04)", display: "flex", gap: 14, alignItems: "center" }}>
                                <LuTriangleAlert size={24} style={{ color: "var(--danger)", flexShrink: 0 }} />
                                <div>
                                    <h5 style={{ margin: 0, fontWeight: 800, color: "var(--danger)" }}>Over-Budget Alert</h5>
                                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
                                        Expenses exceed available budget limits by {currencySymbol}{Math.abs(remaining).toLocaleString()}. Cut back on non-essential spending.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Phase 2 Budget Intelligence Controls & Comparisons ── */}
                {budgetAnalytics && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 22 }}>
                        {/* Spending Alerts & Rollover Status Strip */}
                        {budgetAnalytics.alerts.length > 0 && (
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {budgetAnalytics.alerts.map((al) => (
                                    <div
                                        key={al.id}
                                        style={{
                                            padding: "11px 14px",
                                            borderRadius: 12,
                                            border: `1px solid ${al.level === "danger" ? "var(--danger)" : "var(--warning)"}`,
                                            background: al.level === "danger" ? "rgba(239,68,68,0.05)" : "rgba(245,158,11,0.06)",
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 10,
                                            fontSize: 12,
                                        }}
                                    >
                                        <LuTriangleAlert size={16} style={{ color: al.level === "danger" ? "var(--danger)" : "var(--warning)", flexShrink: 0 }} />
                                        <div>
                                            <strong style={{ color: al.level === "danger" ? "var(--danger)" : "var(--warning)" }}>{al.title}:</strong>{" "}
                                            <span style={{ color: "var(--text-secondary)" }}>{al.message}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* 3-Column Metrics: Essential vs Non-Essential, Annual Budget, Weekly Summary */}
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16 }}>
                            {/* Essential vs Non-Essential */}
                            <div style={S.card}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Essential vs Discretionary</h4>
                                    <span style={{
                                        fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 12,
                                        background: budgetAnalytics.overallStatus === "exceeded" ? "rgba(239,68,68,0.12)" : budgetAnalytics.overallStatus === "approaching" ? "rgba(245,158,11,0.12)" : "rgba(16,185,129,0.12)",
                                        color: budgetAnalytics.overallStatus === "exceeded" ? "var(--danger)" : budgetAnalytics.overallStatus === "approaching" ? "var(--warning)" : "var(--success)",
                                    }}>
                                        {budgetAnalytics.overallStatus === "exceeded" ? "Budget Exceeded" : budgetAnalytics.overallStatus === "approaching" ? "Approaching Limit" : "Normal"}
                                    </span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
                                    <span style={{ color: "var(--success)", fontWeight: 700 }}>
                                        Essential: {currencySymbol}{Math.round(budgetAnalytics.essentialSpent).toLocaleString()} ({budgetAnalytics.essentialPct.toFixed(0)}%)
                                    </span>
                                    <span style={{ color: "var(--warning)", fontWeight: 700 }}>
                                        Wants: {currencySymbol}{Math.round(budgetAnalytics.nonEssentialSpent).toLocaleString()} ({budgetAnalytics.nonEssentialPct.toFixed(0)}%)
                                    </span>
                                </div>
                                <div style={{ height: 8, borderRadius: 999, background: "var(--input-bg)", overflow: "hidden", display: "flex" }}>
                                    <div style={{ width: `${budgetAnalytics.essentialPct}%`, background: "var(--success)" }} />
                                    <div style={{ width: `${budgetAnalytics.nonEssentialPct}%`, background: "var(--warning)" }} />
                                </div>
                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                    <span>Rollover: <strong>{budgetAnalytics.rolloverEnabled ? "Enabled" : "Disabled"}</strong></span>
                                    <button type="button" onClick={onOpenBudgetModal} style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, fontSize: 11, cursor: "pointer", padding: 0 }}>
                                        Configure
                                    </button>
                                </div>
                            </div>

                            {/* Annual Budget Tracker */}
                            <div style={S.card}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                                        <LuCalendar size={14} style={{ color: "var(--primary)" }} /> {viewYear} Annual Budget
                                    </h4>
                                    {onSaveBudgetSettings && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (editingAnnual) {
                                                    setEditingAnnual(false);
                                                } else {
                                                    setAnnualInput(String(budgetAnalytics.annualSummary.limit || ""));
                                                    setEditingAnnual(true);
                                                }
                                            }}
                                            style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, fontSize: 11, cursor: "pointer", padding: 0 }}
                                        >
                                            {editingAnnual ? "Cancel" : (budgetAnalytics.annualSummary.limit > 0 ? "Edit" : "Set Limit")}
                                        </button>
                                    )}
                                </div>
                                {editingAnnual ? (
                                    <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                                        <input
                                            type="number"
                                            min="0"
                                            placeholder={`Annual ${viewYear} limit`}
                                            value={annualInput}
                                            onChange={e => setAnnualInput(e.target.value)}
                                            style={{ ...S.input, flex: 1, padding: "6px 10px", fontSize: 12, fontFamily: "var(--mono-family)" }}
                                        />
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                const nextVal = Math.max(0, Number(annualInput) || 0);
                                                const nextAnnual = {
                                                    ...(budgetSettings?.annualBudgets || {}),
                                                    [viewYear]: {
                                                        ...(budgetSettings?.annualBudgets?.[viewYear] || {}),
                                                        totalLimit: nextVal,
                                                    },
                                                };
                                                await onSaveBudgetSettings({
                                                    ...budgetSettings,
                                                    annualBudgets: nextAnnual,
                                                });
                                                setEditingAnnual(false);
                                            }}
                                            className="ss-btn ss-btn-primary ss-btn-sm"
                                        >
                                            Save
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div style={{ fontSize: 18, fontWeight: 900, fontFamily: "var(--mono-family)" }}>
                                            {currencySymbol}{Math.round(budgetAnalytics.annualSummary.ytdSpent).toLocaleString()}
                                            {budgetAnalytics.annualSummary.limit > 0 && (
                                                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-tertiary)" }}>
                                                    {" "}/ {currencySymbol}{Math.round(budgetAnalytics.annualSummary.limit).toLocaleString()}
                                                </span>
                                            )}
                                        </div>
                                        {budgetAnalytics.annualSummary.limit > 0 ? (
                                            <ProgressBar
                                                value={Math.min(100, budgetAnalytics.annualSummary.pct)}
                                                colorVar={budgetAnalytics.annualSummary.status === "exceeded" ? "var(--danger)" : budgetAnalytics.annualSummary.status === "approaching" ? "var(--warning)" : "var(--primary)"}
                                                height={6}
                                                style={{ marginTop: 10 }}
                                            />
                                        ) : (
                                            <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 6 }}>
                                                No annual spending cap set for {viewYear}.
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            {/* Optional 50 / 30 / 20 Rule Card */}
                            <div style={S.card}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                                        <LuShield size={14} style={{ color: "var(--primary)" }} /> 50 / 30 / 20 Planner
                                    </h4>
                                    {onSaveBudgetSettings && (
                                        <button
                                            type="button"
                                            onClick={() => onSaveBudgetSettings({
                                                ...budgetSettings,
                                                enable503020: !(budgetSettings?.enable503020 !== false),
                                            })}
                                            style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, fontSize: 11, cursor: "pointer", padding: 0 }}
                                        >
                                            {budgetSettings?.enable503020 !== false ? "Hide" : "Enable"}
                                        </button>
                                    )}
                                </div>
                                {budgetSettings?.enable503020 === false ? (
                                    <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>50/30/20 rule planning is disabled.</div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11 }}>
                                        {[
                                            { label: "50% Needs", actual: budgetAnalytics.rule503020.needsActual, target: budgetAnalytics.rule503020.needsTarget, color: "var(--success)" },
                                            { label: "30% Wants", actual: budgetAnalytics.rule503020.wantsActual, target: budgetAnalytics.rule503020.wantsTarget, color: "var(--warning)" },
                                            { label: "20% Save/Inv", actual: budgetAnalytics.rule503020.savingsActual, target: budgetAnalytics.rule503020.savingsTarget, color: "var(--primary)" },
                                        ].map(row => (
                                            <div key={row.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                <span style={{ fontWeight: 700, color: row.color }}>{row.label}</span>
                                                <span style={{ fontFamily: "var(--mono-family)", color: "var(--text-secondary)" }}>
                                                    {currencySymbol}{Math.round(row.actual).toLocaleString()} / {currencySymbol}{Math.round(row.target).toLocaleString()}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Category Budgets & Weekly Spending Limits */}
                        <div className="money-workspace-grid">
                            <div style={S.card}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Category Budgets vs Actual</h4>
                                    <button type="button" onClick={onOpenBudgetModal} style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, fontSize: 11, cursor: "pointer" }}>
                                        Set Category Limits
                                    </button>
                                </div>
                                {budgetAnalytics.categoryBudgets.length === 0 ? (
                                    <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>No category spending or limits recorded this month.</div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                        {budgetAnalytics.categoryBudgets.map((cb) => {
                                            const barColor = cb.status === "exceeded" ? "var(--danger)" : cb.status === "approaching" ? "var(--warning)" : "var(--success)";
                                            return (
                                                <div key={cb.category} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12 }}>
                                                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                            <CategoryIcon icon={cb.icon} size={14} />
                                                            <span style={{ fontWeight: 700 }}>{cb.category}</span>
                                                            {cb.limit > 0 && (
                                                                <span style={{ fontSize: 9, fontWeight: 800, padding: "1px 6px", borderRadius: 4, background: cb.status === "exceeded" ? "rgba(239,68,68,0.12)" : cb.status === "approaching" ? "rgba(245,158,11,0.12)" : "rgba(16,185,129,0.12)", color: barColor }}>
                                                                    {cb.status === "exceeded" ? "EXCEEDED" : cb.status === "approaching" ? "APPROACHING" : "NORMAL"}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span style={{ fontFamily: "var(--mono-family)", fontWeight: 700 }}>
                                                            {currencySymbol}{Math.round(cb.spent).toLocaleString()}
                                                            {cb.limit > 0 ? ` / ${currencySymbol}${Math.round(cb.limit).toLocaleString()}` : ""}
                                                        </span>
                                                    </div>
                                                    {cb.limit > 0 && (
                                                        <ProgressBar value={Math.min(100, Math.max(0, cb.pct))} colorVar={barColor} height={6} />
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div style={S.card}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Weekly Spending Limits</h4>
                                    <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                        {budgetAnalytics.weeklyLimit > 0
                                            ? `Cap: ${currencySymbol}${budgetAnalytics.weeklyLimit.toLocaleString()}/wk`
                                            : `Avg target: ${currencySymbol}${budgetAnalytics.weeklyBenchmark.toLocaleString()}/wk`}
                                    </span>
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                    {budgetAnalytics.weeklyAnalysis.map((w) => {
                                        const color = w.status === "exceeded" ? "var(--danger)" : w.status === "approaching" ? "var(--warning)" : "var(--success)";
                                        return (
                                            <div key={w.week} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                                                    <span style={{ fontWeight: 700 }}>
                                                        {w.week}
                                                        {w.limit > 0 && w.status !== "normal" && (
                                                            <span style={{ marginLeft: 6, fontSize: 9, fontWeight: 800, color }}>
                                                                {w.status === "exceeded" ? "EXCEEDED" : "APPROACHING"}
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span style={{ fontFamily: "var(--mono-family)" }}>
                                                        {currencySymbol}{Math.round(w.spent).toLocaleString()}
                                                        {w.limit > 0 ? ` / ${currencySymbol}${w.limit.toLocaleString()}` : ""}
                                                    </span>
                                                </div>
                                                {w.limit > 0 && (
                                                    <ProgressBar value={Math.min(100, Math.max(0, w.pct))} colorVar={color} height={6} />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Historical Budget Comparison */}
                        {budgetAnalytics.historicalComparison.length > 0 && (
                            <div style={S.card}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                                    <LuCircleCheck size={16} style={{ color: "var(--primary)" }} />
                                    <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Historical Budget vs Actual</h4>
                                </div>
                                <div style={{ overflowX: "auto" }}>
                                    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 480 }}>
                                        <thead>
                                            <tr style={{ borderBottom: "1px solid var(--card-border)", textAlign: "left", fontSize: 11, color: "var(--text-tertiary)", textTransform: "uppercase" }}>
                                                {["Month", "Available Budget", "Actual Spent", "Remaining", "Utilization", "Status"].map((h) => (
                                                    <th key={h} scope="col" style={{ padding: "8px 10px" }}>{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {budgetAnalytics.historicalComparison.map((row) => {
                                                const stColor = row.status === "exceeded" ? "var(--danger)" : row.status === "approaching" ? "var(--warning)" : "var(--success)";
                                                return (
                                                    <tr key={row.monthKey} style={{ borderBottom: "1px solid var(--card-border)", fontSize: 12 }}>
                                                        <td style={{ padding: "9px 10px", fontWeight: 700 }}>{row.label}</td>
                                                        <td style={{ padding: "9px 10px", fontFamily: "var(--mono-family)" }}>{currencySymbol}{Math.round(row.budgeted).toLocaleString()}</td>
                                                        <td style={{ padding: "9px 10px", fontFamily: "var(--mono-family)" }}>{currencySymbol}{Math.round(row.spent).toLocaleString()}</td>
                                                        <td style={{ padding: "9px 10px", fontFamily: "var(--mono-family)", color: row.remaining < 0 ? "var(--danger)" : "var(--success)" }}>
                                                            {row.remaining < 0 ? "-" : "+"}{currencySymbol}{Math.abs(Math.round(row.remaining)).toLocaleString()}
                                                        </td>
                                                        <td style={{ padding: "9px 10px", fontFamily: "var(--mono-family)" }}>{row.utilizationPct.toFixed(0)}%</td>
                                                        <td style={{ padding: "9px 10px" }}>
                                                            <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 4, background: row.status === "exceeded" ? "rgba(239,68,68,0.12)" : row.status === "approaching" ? "rgba(245,158,11,0.12)" : "rgba(16,185,129,0.12)", color: stColor }}>
                                                                {row.status === "exceeded" ? "EXCEEDED" : row.status === "approaching" ? "APPROACHING" : "NORMAL"}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ── Section 2: Monthly Income Hub ── */}
            <div>
                <hr style={{ border: "none", borderTop: "1px solid var(--sidebar-border)", marginBottom: 28 }} />
                <SectionHeading icon={<LuTrendingUp size={24} />} style={{ marginBottom: 20 }}>
                    Monthly Income Hub
                </SectionHeading>

                {/* Summary cards */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
                    {/* Income Goal Progress */}
                    <div className="ph" style={S.card}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>Income Goal Progress</div>
                        <div style={{ fontSize: 22, fontWeight: 900, fontFamily: "var(--mono-family)" }}>{incomeGoalPct.toFixed(0)}%</div>
                        <ProgressBar value={incomeGoalPct} colorVar="var(--success)" height={6} style={{ margin: "10px 0" }} />
                        <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                            Received {currencySymbol}{actualReceived.toLocaleString()} of {currencySymbol}{expectedIncome.toLocaleString()} Goal
                        </div>
                    </div>

                    {/* Avg Weekly Income */}
                    <div className="ph" style={S.card}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Avg Weekly Income</div>
                        <div style={{ fontSize: 22, fontWeight: 900, fontFamily: "var(--mono-family)", color: "var(--success)" }}>
                            {currencySymbol}{avgWeeklyIncome.toLocaleString()}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 16 }}>Normalized over 4.28 weeks</div>
                    </div>

                    {/* Top Income Source */}
                    <div className="ph" style={S.card}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Top Income Source</div>
                        {topSourceEntry ? (
                            <>
                                <div style={{ fontSize: 20, fontWeight: 900, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{topSourceEntry[0]}</div>
                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 8 }}>
                                    {currencySymbol}{topSourceEntry[1].toLocaleString()} ({actualReceived > 0 ? ((topSourceEntry[1] / actualReceived) * 100).toFixed(0) : 0}% Share)
                                </div>
                            </>
                        ) : (
                            <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text-tertiary)", marginTop: 12 }}>No income logged</div>
                        )}
                    </div>

                    {/* Goal Streak */}
                    <div className="ph" style={S.card}>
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

                {/* Two-column workspace */}
                <div className="money-workspace-grid">
                    {/* Left column */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                        {/* Income Goal Sources */}
                        <div style={S.card}>
                            {/* Card header row: title + toggle button only */}
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                                <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Monthly Income Goal</h4>
                                <button
                                    onClick={() => setIsEditingGoalSources(!isEditingGoalSources)}
                                    className="ph-btn"
                                    style={{ ...S.btn, padding: "6px 14px", fontSize: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", color: "var(--text-primary)" }}
                                >
                                    {isEditingGoalSources ? "Done" : "Configure Goal"}
                                </button>
                            </div>
                            {/* Income sources list — below header, full card width */}
                            <IncomeSources
                                sources={budget?.sources || []}
                                onAdd={async ({ name, amount }) => {
                                    const updated = [...(budget?.sources || []), { name, amount }];
                                    const total = updated.reduce((s, x) => s + Number(x.amount || 0), 0);
                                    await onSaveBudget({
                                        ...(budget || {}),
                                        month: budget?.month ?? viewMonth,
                                        year: budget?.year ?? viewYear,
                                        sources: updated,
                                        total,
                                    });
                                }}
                                onDelete={(idx) => {
                                    askConfirm(`Delete income source "${budget.sources[idx].name}"?`, async () => {
                                        const updated = (budget?.sources || []).filter((_, i) => i !== idx);
                                        const total = updated.reduce((s, x) => s + Number(x.amount || 0), 0);
                                        await onSaveBudget({
                                            ...(budget || {}),
                                            month: budget?.month ?? viewMonth,
                                            year: budget?.year ?? viewYear,
                                            sources: updated,
                                            total,
                                        });
                                    });
                                }}
                                readOnly={!isEditingGoalSources}
                                currencySymbol={currencySymbol}
                            />
                        </div>

                        {/* Expected vs Actual */}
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
                                                    <span style={{ fontFamily: "var(--mono-family)" }}>{currencySymbol}{item.actual.toLocaleString()} / {currencySymbol}{item.expected.toLocaleString()}</span>
                                                    {surplus > 0 && <span style={{ fontSize: 9, background: "rgba(34,197,94,0.12)", color: "var(--success)", padding: "2px 6px", borderRadius: 4, fontWeight: 700 }}>SURPLUS</span>}
                                                </div>
                                            </div>
                                            <ProgressBar value={item.progressPct} colorVar="var(--success)" height={8} />
                                        </div>
                                    );
                                })}
                                {incomeSourceComparison.unplannedTotal > 0 && (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                                            <span style={{ fontWeight: 600, color: "var(--primary)" }}>Other Unplanned Sources</span>
                                            <span style={{ fontFamily: "var(--mono-family)", color: "var(--success)", fontWeight: 700 }}>+{currencySymbol}{incomeSourceComparison.unplannedTotal.toLocaleString()}</span>
                                        </div>
                                        <ProgressBar value={100} colorVar="var(--primary)" height={8} trackBg="rgba(168,85,247,0.12)" />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Income Breakdown Pie */}
                        <div style={S.card}>
                            <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Income Breakdown</h4>
                            <div style={{ width: "100%", height: 200 }}>
                                {incomeEntries.length === 0 ? (
                                    <EmptyState message="No income breakdown data." />
                                ) : (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={incomePieData}
                                                cx="50%" cy="50%"
                                                innerRadius={45} outerRadius={65}
                                                paddingAngle={3} dataKey="value"
                                            >
                                                {incomePieData.map((entry, idx) => (
                                                    <Cell key={`cell-${idx}`} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip contentStyle={glassTooltip} formatter={v => [`${currencySymbol}${v.toLocaleString()}`, "Amount"]} />
                                            <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 10 }} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                )}
                            </div>
                        </div>

                        {/* Savings Goals Widget */}
                        <div style={S.card}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                                <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Savings Goals</h4>
                                <button
                                    onClick={() => setShowGoalModal(true)}
                                    className="ph-btn"
                                    style={{ ...S.btn, padding: "6px 14px", fontSize: 12, background: "var(--primary-gradient)", color: "#FFFFFF" }}
                                >
                                    + New Goal
                                </button>
                            </div>

                            {(savingsGoals || []).length === 0 ? (
                                <div style={{ color: "var(--text-tertiary)", fontSize: 13, textAlign: "center", padding: "16px 0" }}>
                                    No savings goals defined yet.
                                </div>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                    {savingsGoals.map((goal) => {
                                        const pct = goal.targetAmount > 0 ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100) : 0;
                                        return (
                                            <div key={goal.id} className="ph-row" style={{ padding: 12, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
                                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                                                    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                                                        <div style={{ display: "inline-flex", color: "var(--primary)" }}>
                                                            <CategoryIcon icon={goal.emoji || "LuTarget"} size={16} />
                                                        </div>
                                                        <div style={{ minWidth: 0, textAlign: "left" }}>
                                                            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--text-primary)" }}>{goal.name}</div>
                                                            {goal.deadline && <div style={{ fontSize: 10, color: "var(--text-tertiary)", marginTop: 2 }}>Due {goal.deadline}</div>}
                                                        </div>
                                                    </div>
                                                    <button
                                                        aria-label={`Delete savings goal: ${goal.name}`}
                                                        onClick={() => askConfirm(
                                                            `Delete savings goal "${goal.name}"? This action cannot be undone.`,
                                                            () => onDeleteSavingsGoal(goal.id),
                                                            { title: "Delete Savings Goal", confirmText: "Delete", isDestructive: true }
                                                        )}
                                                        style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.25)", color: "#f87171", width: 28, height: 28, borderRadius: 8, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                                                    >
                                                        <LuTrash2 size={12} />
                                                    </button>
                                                </div>
                                                <div style={{ background: "var(--card-border)", borderRadius: 999, height: 6, overflow: "hidden", marginBottom: 7 }}>
                                                    <div style={{ width: `${pct}%`, height: "100%", background: pct >= 80 ? "linear-gradient(90deg,#10b981,#059669)" : "var(--primary-gradient)", transition: "width .4s ease" }} />
                                                </div>
                                                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 8, textAlign: "left" }}>
                                                    {currencySymbol}{goal.savedAmount.toLocaleString()} of {currencySymbol}{goal.targetAmount.toLocaleString()} ({pct.toFixed(0)}%)
                                                </div>
                                                <div style={{ display: "flex", gap: 6 }}>
                                                    <input
                                                        type="number"
                                                        placeholder={`Add ${currencySymbol}`}
                                                        value={contributions[goal.id] || ""}
                                                        onChange={(e) => setContributions((prev) => ({ ...prev, [goal.id]: e.target.value }))}
                                                        onKeyDown={(e) => { if (e.key === "Enter") addContribution(goal); }}
                                                        style={{ ...S.input, flex: 1, fontSize: 12, padding: "8px 12px", border: "1px solid var(--card-border)" }}
                                                    />
                                                    <button onClick={() => addContribution(goal)} style={{ ...S.btn, border: "1px solid transparent", padding: "8px 16px", fontSize: 12, fontWeight: 800, background: "var(--primary-gradient)", color: "#FFFFFF", whiteSpace: "nowrap" }}>+ Add</button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right column: history + timeline */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                        <IncomeEntriesPanel
                            incomeEntries={incomeEntries}
                            onAdd={onAddIncomeEntry}
                            onDelete={onDeleteIncomeEntry}
                            showToast={showToast}
                            askConfirm={askConfirm}
                            currencySymbol={currencySymbol}
                        />

                        {/* Income Timeline */}
                        <div style={S.card}>
                            <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Income Timeline</h4>
                            {incomeEntries.length === 0 ? (
                                <div style={{ color: "var(--text-tertiary)", fontSize: 13, textAlign: "center", padding: "16px 0" }}>No history for this month.</div>
                            ) : (
                                <div className="income-timeline">
                                    {[...incomeEntries]
                                        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                                        .map((entry, idx) => (
                                        <div key={entry.id || idx} className="income-timeline-item">
                                            <div className="income-timeline-dot" />
                                            <div className="income-timeline-card">
                                                <div>
                                                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>{entry.source}</div>
                                                    <div style={{ fontSize: 10, color: "var(--text-tertiary)", marginTop: 2 }}>{entry.category} • {entry.date}</div>
                                                </div>
                                                <span style={{ fontSize: 14, fontWeight: 800, color: "var(--success)", fontFamily: "var(--mono-family)" }}>
                                                    +{currencySymbol}{entry.amount.toLocaleString()}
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

            {showGoalModal && createPortal(
                <div
                    className="ss-modal-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Create Savings Goal"
                    onClick={() => setShowGoalModal(false)}
                    style={{ zIndex: 10000, alignItems: "flex-start", padding: "40px 16px", overflowY: "auto" }}
                >
                    <div
                        className="ss-modal-panel"
                        onClick={(e) => e.stopPropagation()}
                        style={{ maxWidth: 440, zIndex: 10001, overflow: "visible" }}
                    >
                        <div className="ss-modal-header" style={{ marginBottom: 20 }}>
                            <h3 className="ss-modal-title">
                                <LuTarget style={{ color: "var(--primary)" }} /> Create Savings Goal
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowGoalModal(false)}
                                aria-label="Close savings goal modal"
                                className="ss-modal-close"
                            >
                                ×
                            </button>
                        </div>

                        <label style={{ ...S.label, marginBottom: 6 }}>Goal Name</label>
                        <input
                            placeholder="e.g. New Laptop, Euro Trip..."
                            value={goalForm.name}
                            onChange={(e) => setGoalForm((p) => ({ ...p, name: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") createGoal(); }}
                            style={{ ...S.input, marginBottom: 16 }}
                        />

                        <label style={{ ...S.label, marginBottom: 6 }}>Goal Icon</label>
                        <div style={{ display: "flex", gap: 12, marginBottom: 16, alignItems: "center" }}>
                            <div
                                style={{
                                    width: 48, height: 48, borderRadius: 12,
                                    background: "var(--input-bg)", border: "1px solid var(--card-border)",
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    color: "var(--primary)", flexShrink: 0,
                                }}
                            >
                                <CategoryIcon icon={goalForm.emoji || "LuTarget"} size={22} />
                            </div>

                            <input
                                placeholder="Custom Icon Name"
                                value={goalForm.emoji}
                                onChange={(e) => setGoalForm((p) => ({ ...p, emoji: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === "Enter") createGoal(); }}
                                style={{ ...S.input, flex: 1, padding: "10px 12px", textAlign: "center", fontSize: 14 }}
                            />
                        </div>

                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
                            {["🎯", "💰", "🏠", "🚗", "✈️", "💻", "🎁", "🎓", "🏥", "🍔"].map((em) => (
                                <button
                                    key={em}
                                    type="button"
                                    onClick={() => setGoalForm((p) => ({ ...p, emoji: em }))}
                                    style={{
                                        background: goalForm.emoji === em ? "rgba(99,102,241,0.16)" : "var(--input-bg)",
                                        border: `1px solid ${goalForm.emoji === em ? "var(--primary)" : "var(--card-border)"}`,
                                        borderRadius: 8, width: 34, height: 34, cursor: "pointer",
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        transition: "all 0.15s ease",
                                        fontSize: 16
                                    }}
                                >
                                    {em}
                                </button>
                            ))}
                        </div>

                        <label style={{ ...S.label, marginBottom: 6 }}>Target Amount</label>
                        <div style={{ position: "relative", marginBottom: 16 }}>
                            <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 14, fontWeight: 700 }}>{currencySymbol}</span>
                            <input
                                type="number"
                                placeholder="0"
                                value={goalForm.targetAmount}
                                onChange={(e) => setGoalForm((p) => ({ ...p, targetAmount: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === "Enter") createGoal(); }}
                                style={{ ...S.input, paddingLeft: 30, fontFamily: "var(--mono-family)", fontSize: 15 }}
                            />
                        </div>

                        <label style={{ ...S.label, marginBottom: 6 }}>Target Date (optional)</label>
                        <input
                            type="date"
                            value={goalForm.deadline}
                            onChange={(e) => setGoalForm((p) => ({ ...p, deadline: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") createGoal(); }}
                            style={{ ...S.input, marginBottom: 24 }}
                        />

                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                            <button type="button" onClick={() => setShowGoalModal(false)} className="ss-btn ss-btn-secondary ss-btn-sm">
                                Cancel
                            </button>
                            <button type="button" onClick={createGoal} className="ss-btn ss-btn-primary ss-btn-sm">
                                Create Goal
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
