import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
} from "recharts";
import {
    LuTarget,
    LuPlus,
    LuTrophy,
    LuPencil,
    LuTrash2,
    LuHistory,
    LuClock,
    LuX,
    LuCheck,
    LuPause,
    LuPlay,
} from "react-icons/lu";
import { S, useThemeTooltip } from "../../styles/shared.jsx";
import { GOAL_TYPES, GOAL_PRIORITIES, EMOJI_OPTIONS } from "../../utils/constants";
import { toLocalDateString } from "../../utils/formatters";
import SectionHeading from "../ui/SectionHeading";
import StatCard from "../ui/StatCard";
import ProgressBar from "../ui/ProgressBar";
import EmptyState from "../ui/EmptyState";
import CustomDropdown from "../CustomDropdown";
import CategoryIcon from "../CategoryIcon";

const GOAL_TYPE_META = Object.fromEntries(GOAL_TYPES.map((g) => [g.id, g]));
const PRIORITY_META = Object.fromEntries(GOAL_PRIORITIES.map((p) => [p.id, p]));

function GoalModal({ editingGoal, financialAccounts = [], currencySymbol, onSave, onClose, showToast }) {
    const [name, setName] = useState(() => editingGoal?.name || "");
    const [goalType, setGoalType] = useState(() => editingGoal?.goalType || "emergency_fund");
    const [emoji, setEmoji] = useState(() => editingGoal?.emoji || "🎯");
    const [targetAmount, setTargetAmount] = useState(() => (editingGoal ? String(editingGoal.targetAmount || "") : ""));
    const [savedAmount, setSavedAmount] = useState(() => (editingGoal ? String(editingGoal.savedAmount || 0) : "0"));
    const [deadline, setDeadline] = useState(() => editingGoal?.deadline || "");
    const [priority, setPriority] = useState(() => editingGoal?.priority || "medium");
    const [monthlyContribution, setMonthlyContribution] = useState(() => (
        editingGoal?.monthlyContribution ? String(editingGoal.monthlyContribution) : ""
    ));
    const [linkedAccountId, setLinkedAccountId] = useState(() => editingGoal?.linkedAccountId || "");
    const [notes, setNotes] = useState(() => editingGoal?.notes || "");
    const [saving, setSaving] = useState(false);

    const activeAccounts = financialAccounts.filter((a) => a.status !== "closed");

    const submit = async () => {
        const target = Number(targetAmount);
        if (!name.trim() || !target || target <= 0) {
            if (showToast) showToast("Enter a goal name and a valid positive target amount.", "warning");
            return;
        }
        setSaving(true);
        await onSave({
            ...(editingGoal?.id ? { id: editingGoal.id, status: editingGoal.status, completedAt: editingGoal.completedAt } : {}),
            name: name.trim(),
            goalType,
            emoji: emoji.trim() || GOAL_TYPE_META[goalType]?.icon || "🎯",
            targetAmount: target,
            savedAmount: Math.max(0, Number(savedAmount || 0)),
            deadline: deadline || null,
            priority,
            monthlyContribution: Math.max(0, Number(monthlyContribution || 0)),
            linkedAccountId,
            notes: notes.trim(),
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000, alignItems: "flex-start", padding: "32px 16px", overflowY: "auto" }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500, width: "100%", overflow: "visible" }}>
                <div className="ss-modal-header" style={{ marginBottom: 18 }}>
                    <h3 className="ss-modal-title">
                        <LuTarget style={{ color: "var(--primary)" }} />
                        {editingGoal ? "Edit Financial Goal" : "Create Financial Goal"}
                    </h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <label style={S.label}>Goal Name</label>
                <input
                    type="text"
                    placeholder="e.g. 6-Month Emergency Fund, MacBook Pro, Retirement"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    style={{ ...S.input, marginBottom: 14 }}
                />

                <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>Goal Category</label>
                        <CustomDropdown
                            value={goalType}
                            onChange={(val) => {
                                setGoalType(val);
                                if (!editingGoal && GOAL_TYPE_META[val]?.icon) {
                                    setEmoji(GOAL_TYPE_META[val].icon);
                                }
                            }}
                            options={GOAL_TYPES.map((g) => ({ value: g.id, label: g.label }))}
                        />
                    </div>
                    <div>
                        <label style={S.label}>Priority</label>
                        <CustomDropdown
                            value={priority}
                            onChange={setPriority}
                            options={GOAL_PRIORITIES.map((p) => ({ value: p.id, label: p.label }))}
                        />
                    </div>
                </div>

                <label style={S.label}>Icon</label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                    {EMOJI_OPTIONS.slice(0, 14).map((em) => (
                        <button
                            key={em}
                            type="button"
                            onClick={() => setEmoji(em)}
                            style={{
                                width: 32, height: 32, borderRadius: 8, cursor: "pointer",
                                border: emoji === em ? "2px solid var(--primary)" : "1px solid var(--card-border)",
                                background: emoji === em ? "var(--accent-glow)" : "var(--input-bg)",
                                fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center",
                            }}
                        >
                            {em}
                        </button>
                    ))}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>Target Amount ({currencySymbol})</label>
                        <input
                            type="number"
                            min="1"
                            step="0.01"
                            value={targetAmount}
                            onChange={(e) => setTargetAmount(e.target.value)}
                            style={{ ...S.input, fontFamily: "var(--mono-family)" }}
                        />
                    </div>
                    <div>
                        <label style={S.label}>Current Saved ({currencySymbol})</label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={savedAmount}
                            onChange={(e) => setSavedAmount(e.target.value)}
                            style={{ ...S.input, fontFamily: "var(--mono-family)" }}
                        />
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>Target Date (optional)</label>
                        <input
                            type="date"
                            value={deadline}
                            onChange={(e) => setDeadline(e.target.value)}
                            style={S.input}
                        />
                    </div>
                    <div>
                        <label style={S.label}>Planned Monthly ({currencySymbol})</label>
                        <input
                            type="number"
                            min="0"
                            placeholder="Optional"
                            value={monthlyContribution}
                            onChange={(e) => setMonthlyContribution(e.target.value)}
                            style={{ ...S.input, fontFamily: "var(--mono-family)" }}
                        />
                    </div>
                </div>

                {activeAccounts.length > 0 && (
                    <div style={{ marginBottom: 14 }}>
                        <label style={S.label}>Default Source Account (optional)</label>
                        <CustomDropdown
                            value={linkedAccountId}
                            onChange={setLinkedAccountId}
                            options={[
                                { value: "", label: "Ask / Unassigned" },
                                ...activeAccounts.map((a) => ({ value: a.id, label: a.name })),
                            ]}
                        />
                    </div>
                )}

                <label style={S.label}>Notes (optional)</label>
                <input
                    type="text"
                    placeholder="Milestone details or saving rules..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    style={{ ...S.input, marginBottom: 18 }}
                />

                <button type="button" disabled={saving} onClick={submit} className="ss-btn ss-btn-primary" style={{ width: "100%", padding: 13 }}>
                    {saving ? "Saving..." : (editingGoal ? "Save Goal Changes" : "Create Financial Goal")}
                </button>
            </div>
        </div>,
        document.body
    );
}

function ContributeModal({ goal, financialAccounts = [], currencySymbol, onContribute, onClose, showToast }) {
    const [amount, setAmount] = useState(() => (
        goal.requiredMonthlyContribution > 0 ? String(Math.min(goal.remainingAmount, goal.requiredMonthlyContribution)) : ""
    ));
    const [date, setDate] = useState(() => toLocalDateString(new Date()));
    const [accountId, setAccountId] = useState(() => goal.linkedAccountId || "");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);

    const activeAccounts = financialAccounts.filter((a) => a.status !== "closed");

    const submit = async () => {
        const num = Number(amount);
        if (!num || num <= 0) {
            if (showToast) showToast("Enter a positive contribution amount.", "warning");
            return;
        }
        const selectedAcc = activeAccounts.find((a) => a.id === accountId);
        setSaving(true);
        await onContribute(goal.id, num, goal.savedAmount, goal.name, {
            date,
            accountId: selectedAcc?.id || "",
            accountName: selectedAcc?.name || "",
            note: note.trim(),
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420, width: "100%", overflow: "visible" }}>
                <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                    <h3 className="ss-modal-title">Add Contribution — {goal.name}</h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <div style={{ padding: 12, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", marginBottom: 14, fontSize: 12, display: "flex", justifyContent: "space-between" }}>
                    <span>Remaining to target:</span>
                    <strong style={{ fontFamily: "var(--mono-family)", color: "var(--primary)" }}>
                        {currencySymbol}{goal.remainingAmount.toLocaleString()}
                    </strong>
                </div>

                <label style={S.label}>Contribution Amount ({currencySymbol})</label>
                <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    style={{ ...S.input, fontFamily: "var(--mono-family)", marginBottom: 12 }}
                />

                <label style={S.label}>Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                {activeAccounts.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                        <label style={S.label}>Source Account (debited cleanly without expense double-count)</label>
                        <CustomDropdown
                            value={accountId}
                            onChange={setAccountId}
                            options={[
                                { value: "", label: "Unassigned" },
                                ...activeAccounts.map((a) => ({ value: a.id, label: a.name })),
                            ]}
                        />
                    </div>
                )}

                <label style={S.label}>Note (optional)</label>
                <input type="text" placeholder="e.g. Monthly SIP transfer" value={note} onChange={(e) => setNote(e.target.value)} style={{ ...S.input, marginBottom: 16 }} />

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                    <button type="button" onClick={onClose} className="ss-btn ss-btn-secondary ss-btn-sm">Cancel</button>
                    <button type="button" disabled={saving} onClick={submit} className="ss-btn ss-btn-primary ss-btn-sm">
                        {saving ? "Saving..." : "Record Contribution"}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

export default function SavingsGoalsView({
    goalSummary,
    financialAccounts = [],
    currencySymbol = "₹",
    onSaveGoal,
    onContributeToGoal,
    onDeleteGoal,
    askConfirm,
    showToast,
}) {
    const { tooltipStyle } = useThemeTooltip();
    const [filterStatus, setFilterStatus] = useState("all"); // "all" | "active" | "completed"
    const [showGoalModal, setShowGoalModal] = useState(false);
    const [editingGoal, setEditingGoal] = useState(null);
    const [contributingGoal, setContributingGoal] = useState(null);
    const [historyGoal, setHistoryGoal] = useState(null);

    const goals = useMemo(() => goalSummary?.goals || [], [goalSummary]);

    const filteredGoals = useMemo(() => {
        if (filterStatus === "active") return goals.filter((g) => !g.isCompleted);
        if (filterStatus === "completed") return goals.filter((g) => g.isCompleted);
        return goals;
    }, [goals, filterStatus]);

    const completedGoals = useMemo(() => goals.filter((g) => g.isCompleted), [goals]);

    const chartData = useMemo(() => {
        return goals.slice(0, 8).map((g) => ({
            name: g.name.length > 14 ? g.name.slice(0, 12) + "…" : g.name,
            Saved: Math.round(g.savedAmount),
            Remaining: Math.round(g.remainingAmount),
        }));
    }, [goals]);

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <SectionHeading icon={<LuTarget size={24} />}>
                    Savings &amp; Financial Goals
                </SectionHeading>
                <button
                    type="button"
                    onClick={() => { setEditingGoal(null); setShowGoalModal(true); }}
                    className="ss-btn ss-btn-primary ss-btn-sm ph-btn"
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}
                >
                    <LuPlus size={14} /> New Goal
                </button>
            </div>

            {/* KPI Summary Row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
                <StatCard
                    label="Total Goal Savings"
                    value={goalSummary?.totalSaved || 0}
                    symbol={currencySymbol}
                    accentColor="var(--success)"
                    icon={<LuTarget size={16} />}
                    sub={`${(goalSummary?.overallProgressPct || 0).toFixed(0)}% of ${currencySymbol}${Math.round(goalSummary?.totalTarget || 0).toLocaleString()} target`}
                />
                <StatCard
                    label="Total Target Amount"
                    value={goalSummary?.totalTarget || 0}
                    symbol={currencySymbol}
                    accentColor="var(--primary)"
                    icon={<LuTrophy size={16} />}
                    sub={`${goalSummary?.activeCount || 0} active · ${goalSummary?.completedCount || 0} completed`}
                />
                <StatCard
                    label="Required Monthly Pace"
                    value={goalSummary?.totalRequiredMonthly || 0}
                    symbol={currencySymbol}
                    accentColor="var(--warning)"
                    icon={<LuClock size={16} />}
                    sub="Combined monthly pace to hit active deadlines"
                />
            </div>

            {/* Progress Comparison Chart */}
            {chartData.length > 0 && (
                <div className="ss-card">
                    <h4 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 800 }}>Goal Funding Progress</h4>
                    <div style={{ width: "100%", height: 220 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} width={52} />
                                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${currencySymbol}${Number(v).toLocaleString()}`, undefined]} />
                                <Legend wrapperStyle={{ fontSize: 11 }} />
                                <Bar dataKey="Saved" stackId="goal" fill="#10b981" radius={[0, 0, 4, 4]} />
                                <Bar dataKey="Remaining" stackId="goal" fill="rgba(99, 102, 241, 0.25)" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* Status Filter Strip */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {[
                    { id: "all", label: `All (${goals.length})` },
                    { id: "active", label: `Active (${goals.length - completedGoals.length})` },
                    { id: "completed", label: `Completed (${completedGoals.length})` },
                ].map((f) => {
                    const active = filterStatus === f.id;
                    return (
                        <button
                            key={f.id}
                            type="button"
                            onClick={() => setFilterStatus(f.id)}
                            style={{
                                padding: "6px 14px",
                                borderRadius: 20,
                                border: active ? "1px solid var(--primary)" : "1px solid var(--card-border)",
                                background: active ? "var(--accent-glow)" : "var(--card-bg)",
                                color: active ? "var(--primary)" : "var(--text-secondary)",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontFamily: "inherit",
                            }}
                        >
                            {f.label}
                        </button>
                    );
                })}
            </div>

            {/* Goals Cards Grid */}
            {filteredGoals.length === 0 ? (
                <div className="ss-card">
                    <EmptyState
                        icon={<LuTarget size={28} />}
                        title={filterStatus === "all" ? "No financial goals yet" : "No goals in this view"}
                        description="Create savings goals for an emergency fund, laptop, vehicle, house, travel, or retirement to track required monthly contributions."
                        action={filterStatus === "all" ? { label: "Create Goal", onClick: () => { setEditingGoal(null); setShowGoalModal(true); } } : undefined}
                    />
                </div>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
                    {filteredGoals.map((goal) => {
                        const typeMeta = GOAL_TYPE_META[goal.goalType] || GOAL_TYPE_META.custom;
                        const prioMeta = PRIORITY_META[goal.priority] || PRIORITY_META.medium;
                        const statusColor = goal.isCompleted ? "var(--success)" : goal.status === "paused" ? "var(--warning)" : typeMeta.color;

                        return (
                            <div key={goal.id} className="ss-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
                                <div>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                            <div style={{
                                                width: 40, height: 40, borderRadius: 12,
                                                background: typeMeta.color + "18", color: typeMeta.color,
                                                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                                            }}>
                                                <CategoryIcon icon={goal.emoji || typeMeta.icon} size={18} />
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: 800, fontSize: 15, color: "var(--text-primary)" }}>{goal.name}</div>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                                    {typeMeta.label}{goal.deadline ? ` · Target ${goal.deadline}` : ""}
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                                            <span style={{
                                                fontSize: 9, fontWeight: 800, padding: "2px 7px", borderRadius: 12,
                                                background: goal.isCompleted ? "rgba(16,185,129,0.14)" : prioMeta.color + "18",
                                                color: goal.isCompleted ? "var(--success)" : prioMeta.color,
                                                textTransform: "uppercase",
                                            }}>
                                                {goal.isCompleted ? "Completed" : `${prioMeta.label} Priority`}
                                            </span>
                                            {goal.status === "paused" && !goal.isCompleted && (
                                                <span style={{ fontSize: 9, fontWeight: 700, color: "var(--warning)" }}>PAUSED</span>
                                            )}
                                        </div>
                                    </div>

                                    <div style={{ marginTop: 14 }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
                                            <strong style={{ fontFamily: "var(--mono-family)", color: "var(--text-primary)" }}>
                                                {currencySymbol}{goal.savedAmount.toLocaleString()}
                                            </strong>
                                            <span style={{ color: "var(--text-tertiary)", fontFamily: "var(--mono-family)" }}>
                                                of {currencySymbol}{goal.targetAmount.toLocaleString()} ({goal.progressPct.toFixed(1)}%)
                                            </span>
                                        </div>
                                        <ProgressBar value={goal.progressPct} colorVar={statusColor} height={8} />
                                    </div>

                                    {!goal.isCompleted && (
                                        <div style={{ marginTop: 12, padding: 10, borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", fontSize: 11, display: "flex", flexDirection: "column", gap: 4 }}>
                                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                                <span style={{ color: "var(--text-tertiary)" }}>Remaining:</span>
                                                <strong style={{ fontFamily: "var(--mono-family)" }}>{currencySymbol}{goal.remainingAmount.toLocaleString()}</strong>
                                            </div>
                                            {goal.deadline && (
                                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                                    <span style={{ color: goal.isOverdue ? "var(--danger)" : "var(--text-tertiary)" }}>
                                                        {goal.isOverdue ? "Deadline passed — Req. pace:" : `Required (${goal.monthsRemaining} mo left):`}
                                                    </span>
                                                    <strong style={{ fontFamily: "var(--mono-family)", color: goal.isOverdue ? "var(--danger)" : "var(--primary)" }}>
                                                        {currencySymbol}{goal.requiredMonthlyContribution.toLocaleString()}/mo
                                                    </strong>
                                                </div>
                                            )}
                                            {goal.plannedMonthlyContribution > 0 && (
                                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                                    <span style={{ color: "var(--text-tertiary)" }}>Planned monthly:</span>
                                                    <strong style={{ fontFamily: "var(--mono-family)", color: goal.isOnTrack ? "var(--success)" : "var(--warning)" }}>
                                                        {currencySymbol}{goal.plannedMonthlyContribution.toLocaleString()}/mo
                                                    </strong>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                    {!goal.isCompleted && (
                                        <button
                                            type="button"
                                            onClick={() => setContributingGoal(goal)}
                                            className="ss-btn ss-btn-primary ss-btn-sm"
                                            style={{ fontSize: 11, padding: "6px 12px" }}
                                        >
                                            + Contribute
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setHistoryGoal(goal)}
                                        className="ss-btn ss-btn-secondary ss-btn-sm"
                                        style={{ fontSize: 11, padding: "6px 10px", display: "inline-flex", alignItems: "center", gap: 4 }}
                                    >
                                        <LuHistory size={12} /> History ({goal.contributionHistory.length})
                                    </button>
                                    {!goal.isCompleted && (
                                        <button
                                            type="button"
                                            onClick={() => onSaveGoal({
                                                ...goal,
                                                status: goal.status === "paused" ? "active" : "paused",
                                            })}
                                            title={goal.status === "paused" ? "Resume goal" : "Pause goal"}
                                            className="ss-btn ss-btn-secondary ss-btn-sm"
                                            style={{ fontSize: 11, padding: "6px 8px" }}
                                        >
                                            {goal.status === "paused" ? <LuPlay size={12} /> : <LuPause size={12} />}
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => { setEditingGoal(goal); setShowGoalModal(true); }}
                                        aria-label={`Edit goal ${goal.name}`}
                                        className="ss-btn ss-btn-secondary ss-btn-sm"
                                        style={{ fontSize: 11, padding: "6px 8px" }}
                                    >
                                        <LuPencil size={12} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => askConfirm(`Delete financial goal "${goal.name}"?`, () => onDeleteGoal(goal.id), { isDestructive: true })}
                                        aria-label={`Delete goal ${goal.name}`}
                                        style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--danger)", borderRadius: 8, padding: "6px 8px", cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                                    >
                                        <LuTrash2 size={12} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Completion History Section */}
            {completedGoals.length > 0 && (
                <div className="ss-card">
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                        <LuTrophy size={18} style={{ color: "var(--success)" }} />
                        <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Goal Completion History</h4>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {completedGoals.map((g) => (
                            <div key={g.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", fontSize: 13 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <LuCheck size={16} style={{ color: "var(--success)" }} />
                                    <div>
                                        <div style={{ fontWeight: 700 }}>{g.name}</div>
                                        <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                            Completed {g.completedAt || "Target Reached"} · {g.contributionHistory.length} contribution(s)
                                        </div>
                                    </div>
                                </div>
                                <strong style={{ fontFamily: "var(--mono-family)", color: "var(--success)" }}>
                                    {currencySymbol}{g.savedAmount.toLocaleString()}
                                </strong>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {showGoalModal && (
                <GoalModal
                    editingGoal={editingGoal}
                    financialAccounts={financialAccounts}
                    currencySymbol={currencySymbol}
                    onSave={onSaveGoal}
                    onClose={() => { setShowGoalModal(false); setEditingGoal(null); }}
                    showToast={showToast}
                />
            )}

            {contributingGoal && (
                <ContributeModal
                    goal={contributingGoal}
                    financialAccounts={financialAccounts}
                    currencySymbol={currencySymbol}
                    onContribute={onContributeToGoal}
                    onClose={() => setContributingGoal(null)}
                    showToast={showToast}
                />
            )}

            {historyGoal && createPortal(
                <div className="ss-modal-overlay" onClick={() => setHistoryGoal(null)} style={{ zIndex: 10000 }}>
                    <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480, width: "100%", maxHeight: "80vh", overflowY: "auto" }}>
                        <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                            <h3 className="ss-modal-title"><LuHistory style={{ color: "var(--primary)" }} /> {historyGoal.name} — Contributions</h3>
                            <button type="button" onClick={() => setHistoryGoal(null)} className="ss-modal-close"><LuX size={16} /></button>
                        </div>
                        {historyGoal.contributionHistory.length === 0 ? (
                            <EmptyState icon={<LuHistory size={24} />} title="No contribution records linked yet" description="New contributions added to this goal will appear chronologically here." height="140px" />
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {historyGoal.contributionHistory.map((item, idx) => (
                                    <div key={item.id || idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", fontSize: 12 }}>
                                        <div>
                                            <div style={{ fontWeight: 700 }}>{item.date || "Recorded"}</div>
                                            <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                                {item.accountName ? `From ${item.accountName}` : "Savings entry"}{item.note ? ` · ${item.note}` : ""}
                                            </div>
                                        </div>
                                        <strong style={{ fontFamily: "var(--mono-family)", color: "var(--success)" }}>
                                            +{currencySymbol}{item.amount.toLocaleString()}
                                        </strong>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
