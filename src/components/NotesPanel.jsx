import { useState } from "react";
import { createPortal } from "react-dom";
import { S } from "../styles/shared.jsx";
import { toLocalDateString } from "../utils/formatters";
import CategoryIcon from "./CategoryIcon";

export default function NotesPanel({
    notes = [],
    onSaveNotes,
    onSave,
    savingsGoals = [],
    onSaveSavingsGoal,
    onContributeToGoal,
    onDeleteSavingsGoal,
    currencySymbol = "₹",
    askConfirm,
    showToast,
    insideDrawer = false,
}) {
    const persistNotes = onSaveNotes || onSave;

    const [noteText, setNoteText] = useState("");
    const [noteAmount, setNoteAmount] = useState("");
    const [showGoalModal, setShowGoalModal] = useState(false);
    const [goalForm, setGoalForm] = useState({ name: "", emoji: "🎯", targetAmount: "", deadline: "" });
    const [contributions, setContributions] = useState({});
    const [isCollapsed, setIsCollapsed] = useState(() => {
        if (insideDrawer) return false;
        const stored = localStorage.getItem("spendwise_notes_collapsed");
        if (stored !== null) return stored === "true";
        return typeof window !== "undefined" && window.innerWidth <= 900;
    });

    const toggleCollapse = () => {
        setIsCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem("spendwise_notes_collapsed", String(next));
            return next;
        });
    };

    const addNote = () => {
        if (!noteText.trim() || !persistNotes) return;
        const newNote = {
            id: String(Date.now()),
            text: noteText.trim(),
            amount: noteAmount ? Number(noteAmount) : null,
            pinned: false,
            done: false,
            createdAt: toLocalDateString(new Date()),
        };
        persistNotes([newNote, ...(notes || [])]);
        setNoteText("");
        setNoteAmount("");
    };

    const deleteNote = (id) => persistNotes && persistNotes((notes || []).filter((n) => n.id !== id));
    const togglePin = (id) =>
        persistNotes && persistNotes((notes || []).map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)));
    const toggleDone = (id) =>
        persistNotes && persistNotes((notes || []).map((n) => (n.id === id ? { ...n, done: !n.done } : n)));

    const createGoal = () => {
        const target = Number(goalForm.targetAmount);
        if (!goalForm.name.trim() || !target || target <= 0) {
            if (showToast) showToast("Enter a goal name and positive target amount.", "warning");
            return;
        }
        onSaveSavingsGoal({
            name: goalForm.name.trim(),
            emoji: goalForm.emoji.trim() || "🎯",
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

    const handleDeleteGoal = (goal) => {
        if (askConfirm) {
            askConfirm(
                `Delete savings goal "${goal.name}"? This action cannot be undone.`,
                () => onDeleteSavingsGoal(goal.id),
                { title: "Delete Savings Goal", confirmText: "Delete", isDestructive: true }
            );
        } else {
            onDeleteSavingsGoal(goal.id);
        }
    };

    return (
        <div
            className="notes-sidebar"
            style={
                insideDrawer
                    ? { width: "100%", flexShrink: 0 }
                    : {
                        width: 300,
                        minWidth: 280,
                        flexShrink: 0,
                        position: "sticky",
                        top: 80,
                        maxHeight: isCollapsed ? "none" : "calc(100vh - 100px)",
                        overflowY: isCollapsed ? "hidden" : "auto",
                    }
            }
        >
            <div style={{ ...S.card, marginBottom: 0, paddingBottom: isCollapsed ? 12 : 24, transition: "padding 0.3s ease" }}>
                <h4
                    onClick={toggleCollapse}
                    style={{
                        margin: 0,
                        fontWeight: 800,
                        fontSize: 15,
                        color: "var(--text-primary)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        cursor: "pointer",
                        userSelect: "none",
                        width: "100%",
                    }}
                >
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        📝 Notes &amp; Reminders
                    </span>
                    <span
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            background: "var(--input-bg)",
                            transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.2s",
                            transform: isCollapsed ? "rotate(-90deg)" : "rotate(0deg)",
                            fontSize: 10,
                            color: "var(--text-secondary)",
                        }}
                    >
                        ▼
                    </span>
                </h4>

                <div
                    style={{
                        maxHeight: isCollapsed ? "0px" : "2000px",
                        opacity: isCollapsed ? 0 : 1,
                        overflow: "hidden",
                        transition: isCollapsed
                            ? "max-height 0.3s cubic-bezier(0, 0, 0.2, 1), opacity 0.2s ease, margin-top 0.3s ease"
                            : "max-height 0.5s cubic-bezier(0.4, 0, 1, 1), opacity 0.3s ease, margin-top 0.5s ease",
                        marginTop: isCollapsed ? 0 : 16,
                    }}
                >
                    {/* Add Note */}
                    <div style={{ marginBottom: 16 }}>
                        <input
                            type="text"
                            placeholder={`e.g. Lent ${currencySymbol}100 to Ravi…`}
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") addNote(); }}
                            style={{ ...S.input, fontSize: 12, padding: "8px 12px", marginBottom: 8 }}
                        />
                        <div style={{ display: "flex", gap: 6 }}>
                            <input
                                type="number"
                                placeholder={`${currencySymbol} Amount`}
                                value={noteAmount}
                                onChange={(e) => setNoteAmount(e.target.value)}
                                onKeyDown={(e) => { if (e.key === "Enter") addNote(); }}
                                style={{ ...S.input, flex: 1, fontSize: 12, padding: "8px 12px" }}
                            />
                            <button
                                type="button"
                                onClick={addNote}
                                style={{ ...S.btn, border: "1px solid transparent", background: "var(--primary-gradient)", color: "#FFFFFF", padding: "8px 16px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}
                            >
                                + Add
                            </button>
                        </div>
                    </div>

                    {/* Notes List */}
                    {(notes || []).length === 0 ? (
                        <div style={{ color: "var(--text-tertiary)", fontSize: 12, textAlign: "center", padding: "20px 0" }}>
                            No notes yet. Add a reminder above!
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {[...notes]
                                .sort((a, b) => {
                                    if (a.done !== b.done) return a.done ? 1 : -1;
                                    if (a.pinned !== b.pinned) return b.pinned ? 1 : -1;
                                    return String(b.id).localeCompare(String(a.id));
                                })
                                .map((note) => (
                                    <div
                                        key={note.id}
                                        style={{
                                            padding: "10px 12px",
                                            borderRadius: 12,
                                            background: note.pinned ? "rgba(249,115,22,0.08)" : "var(--input-bg)",
                                            border: `1px solid ${note.pinned ? "rgba(249,115,22,0.3)" : "var(--card-border)"}`,
                                            transition: "all .2s",
                                        }}
                                    >
                                        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                                            <button
                                                type="button"
                                                onClick={() => toggleDone(note.id)}
                                                style={{
                                                    background: "none",
                                                    border: `2px solid ${note.done ? "#10b981" : "var(--card-border)"}`,
                                                    width: 18, height: 18, borderRadius: 5, cursor: "pointer",
                                                    flexShrink: 0, marginTop: 1, display: "flex", alignItems: "center",
                                                    justifyContent: "center", fontSize: 10, color: "#10b981", padding: 0,
                                                }}
                                            >
                                                {note.done ? "✓" : ""}
                                            </button>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{
                                                    fontSize: 13, fontWeight: 600,
                                                    color: note.done ? "var(--text-tertiary)" : "var(--text-primary)",
                                                    textDecoration: note.done ? "line-through" : "none", lineHeight: 1.3,
                                                }}>
                                                    {note.text}
                                                </div>
                                                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                                                    {note.amount && (
                                                        <span style={{ fontSize: 12, fontWeight: 800, fontFamily: "var(--mono-family)", color: note.done ? "rgba(16,185,129,0.5)" : "var(--success)" }}>
                                                            {currencySymbol}{note.amount.toLocaleString()}
                                                        </span>
                                                    )}
                                                    <span style={{ fontSize: 10, color: "var(--text-tertiary)" }}>{note.createdAt}</span>
                                                    {note.pinned && <span style={{ fontSize: 9, fontWeight: 800, color: "#f97316", letterSpacing: 0.5 }}>📌 PINNED</span>}
                                                </div>
                                            </div>
                                        </div>
                                        <div style={{ display: "flex", gap: 4, marginTop: 8, justifyContent: "flex-end" }}>
                                            <button type="button" onClick={() => togglePin(note.id)} style={{ background: note.pinned ? "rgba(249,115,22,0.15)" : "var(--card-bg)", border: "1px solid var(--card-border)", color: note.pinned ? "#f97316" : "var(--text-secondary)", padding: "4px 10px", borderRadius: 8, cursor: "pointer", fontSize: 11, fontFamily: "inherit", fontWeight: 600 }}>
                                                {note.pinned ? "Unpin" : "📌 Pin"}
                                            </button>
                                            <button type="button" onClick={() => deleteNote(note.id)} style={{ background: "rgba(239,68,68,0.1)", border: "none", color: "var(--danger)", padding: "4px 10px", borderRadius: 8, cursor: "pointer", fontSize: 11, fontFamily: "inherit", fontWeight: 600 }}>
                                                🗑️
                                            </button>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    )}

                    <div style={{ marginTop: 24, paddingTop: 18, borderTop: "1px solid var(--card-border)" }}>
                        <h4 style={{ margin: "0 0 12px", fontWeight: 800, fontSize: 15, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                            🎯 Goals
                        </h4>

                        {(savingsGoals || []).length === 0 ? (
                            <div style={{ color: "var(--text-tertiary)", fontSize: 12, textAlign: "center", padding: "14px 0" }}>
                                No goals yet. Create your first one!
                            </div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 10 }}>
                                {savingsGoals.map((goal) => {
                                    const pct = goal.targetAmount > 0 ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100) : 0;
                                    return (
                                        <div key={goal.id} style={{ padding: 12, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                                                    <span style={{ fontSize: 18, color: "var(--primary)", display: "inline-flex" }}>
                                                        <CategoryIcon icon={goal.emoji || "🎯"} size={18} />
                                                    </span>
                                                    <div style={{ minWidth: 0 }}>
                                                        <div style={{ fontWeight: 700, fontSize: 13, color: "var(--text-primary)" }}>{goal.name}</div>
                                                        {goal.deadline && <div style={{ fontSize: 10, color: "var(--text-tertiary)" }}>Due {goal.deadline}</div>}
                                                    </div>
                                                </div>
                                                <button type="button" onClick={() => handleDeleteGoal(goal)} style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "var(--danger)", width: 28, height: 28, borderRadius: 8, cursor: "pointer" }}>🗑️</button>
                                            </div>
                                            <div style={{ background: "var(--card-border)", borderRadius: 999, height: 8, overflow: "hidden", marginBottom: 7 }}>
                                                <div style={{ width: `${pct}%`, height: "100%", background: pct >= 80 ? "var(--success-gradient)" : "var(--primary-gradient)", transition: "width .4s ease" }} />
                                            </div>
                                            <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 8 }}>
                                                {currencySymbol}{goal.savedAmount.toLocaleString()} of {currencySymbol}{goal.targetAmount.toLocaleString()} saved
                                            </div>
                                            <div style={{ display: "flex", gap: 6 }}>
                                                <input
                                                    type="number"
                                                    placeholder={`Add ${currencySymbol}`}
                                                    value={contributions[goal.id] || ""}
                                                    onChange={(e) => setContributions((prev) => ({ ...prev, [goal.id]: e.target.value }))}
                                                    onKeyDown={(e) => { if (e.key === "Enter") addContribution(goal); }}
                                                    style={{ ...S.input, flex: 1, fontSize: 12, padding: "8px 12px", marginBottom: 0 }}
                                                />
                                                <button type="button" onClick={() => addContribution(goal)} style={{ ...S.btn, border: "1px solid transparent", padding: "8px 14px", fontSize: 12, fontWeight: 800, background: "var(--primary-gradient)", color: "#FFFFFF", whiteSpace: "nowrap" }}>+ Add</button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        <button type="button" onClick={() => setShowGoalModal(true)} style={{ width: "100%", background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.3)", color: "var(--primary)", padding: "9px 12px", borderRadius: 10, fontFamily: "inherit", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                            + New Goal
                        </button>
                    </div>
                </div>
            </div>

            {showGoalModal && createPortal(
                <div
                    className="ss-modal-overlay"
                    onClick={() => setShowGoalModal(false)}
                    style={{ zIndex: 10000 }}
                >
                    <div
                        className="ss-modal-panel"
                        onClick={(e) => e.stopPropagation()}
                        style={{ maxWidth: 440, zIndex: 10001 }}
                    >
                        <div className="ss-modal-header" style={{ marginBottom: 20 }}>
                            <h3 className="ss-modal-title">🎯 Create Savings Goal</h3>
                            <button type="button" onClick={() => setShowGoalModal(false)} className="ss-modal-close">×</button>
                        </div>

                        <label style={{ ...S.label, marginBottom: 6 }}>Goal Name</label>
                        <input
                            placeholder="e.g. New Laptop, Euro Trip..."
                            value={goalForm.name}
                            onChange={(e) => setGoalForm((p) => ({ ...p, name: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") createGoal(); }}
                            style={{ ...S.input, marginBottom: 16 }}
                        />

                        <label style={{ ...S.label, marginBottom: 6 }}>Goal Icon / Emoji</label>
                        <div style={{ display: "flex", gap: 12, marginBottom: 16, alignItems: "center" }}>
                            <div style={{ width: 48, height: 48, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, flexShrink: 0 }}>
                                <CategoryIcon icon={goalForm.emoji || "🎯"} size={22} />
                            </div>
                            <input
                                placeholder="Custom Emoji"
                                value={goalForm.emoji}
                                onChange={(e) => setGoalForm((p) => ({ ...p, emoji: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === "Enter") createGoal(); }}
                                style={{ ...S.input, flex: 1, padding: "10px 12px", textAlign: "center", fontSize: 16 }}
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
                                        borderRadius: 8, width: 34, height: 34, fontSize: 16, cursor: "pointer",
                                        display: "flex", alignItems: "center", justifyContent: "center",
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

                        <label style={{ ...S.label, marginBottom: 6 }}>Target Date / Deadline (optional)</label>
                        <input
                            type="date"
                            value={goalForm.deadline}
                            onChange={(e) => setGoalForm((p) => ({ ...p, deadline: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") createGoal(); }}
                            style={{ ...S.input, marginBottom: 24 }}
                        />

                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                            <button type="button" onClick={() => setShowGoalModal(false)} className="ss-btn ss-btn-secondary">
                                Cancel
                            </button>
                            <button type="button" onClick={createGoal} className="ss-btn ss-btn-primary">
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
