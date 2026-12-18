import { useState } from "react";
import { S } from "../styles/shared.jsx";
import { DEFAULT_CATS } from "../utils/constants";
import { toLocalDateString } from "../utils/formatters";
import CustomDropdown from "./CustomDropdown";
import { LuX } from "react-icons/lu";

const makeEmptyForm = () => ({
    id: null,
    name: "",
    amount: "",
    category: "",
    subCategory: "",
    frequency: "monthly",
    startDate: toLocalDateString(new Date()),
    isActive: true,
});

export default function RecurringManagerModal({
    recurringRules,
    recurringExpenses,
    categories,
    onSaveRule,
    onSave,
    onDeleteRule,
    onDelete,
    onClose,
    currencySymbol = "₹",
    showToast,
    askConfirm,
}) {
    const rules = recurringRules ?? recurringExpenses ?? [];
    const saveHandler = onSaveRule || onSave;
    const deleteHandler = onDeleteRule || onDelete;
    const cats = categories && Object.keys(categories).length > 0 ? categories : DEFAULT_CATS;

    const [form, setForm] = useState(makeEmptyForm);
    const [showForm, setShowForm] = useState(false);

    const startAdd = () => {
        setForm({ ...makeEmptyForm(), category: Object.keys(cats)[0] || "" });
        setShowForm(true);
    };

    const startEdit = (rule) => {
        setForm({
            id: rule.id,
            name: rule.name,
            amount: String(rule.amount),
            category: rule.category,
            subCategory: rule.subCategory || "",
            frequency: rule.frequency || "monthly",
            startDate: rule.startDate || toLocalDateString(new Date()),
            isActive: rule.isActive !== false,
        });
        setShowForm(true);
    };

    const save = () => {
        const amount = Number(form.amount);
        if (!form.name.trim() || !amount || amount <= 0 || !form.category || !form.startDate) {
            if (showToast) showToast("Please fill in name, valid amount, category, and start date.", "warning");
            return;
        }
        if (saveHandler) {
            saveHandler({
                id: form.id,
                name: form.name.trim(),
                amount,
                category: form.category,
                subCategory: form.subCategory.trim() || form.name.trim(),
                frequency: form.frequency,
                startDate: form.startDate,
                isActive: form.isActive,
            });
        }
        setForm(makeEmptyForm());
        setShowForm(false);
    };

    const handleDelete = (rule) => {
        if (!deleteHandler) return;
        if (askConfirm) {
            askConfirm(`Delete recurring rule "${rule.name}"?`, () => deleteHandler(rule.id));
        } else {
            deleteHandler(rule.id);
        }
    };

    return (
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 140, padding: 18 }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 760, maxHeight: "84vh", overflowY: "auto" }}>
                <div className="ss-modal-header" style={{ marginBottom: 14 }}>
                    <h3 className="ss-modal-title">🔁 Recurring Expenses</h3>
                    <button type="button" onClick={onClose} className="ss-modal-close" aria-label="Close">
                        <LuX size={16} />
                    </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
                    {rules.length === 0 ? (
                        <div style={{ color: "var(--text-tertiary)", fontSize: 13, textAlign: "center", padding: "12px 0" }}>No recurring rules yet.</div>
                    ) : (
                        rules.map((rule) => (
                            <div key={rule.id} style={{ padding: 12, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                                <div>
                                    <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary)" }}>
                                        {rule.name}{" "}
                                        <span style={{ color: "var(--primary)", fontFamily: "var(--mono-family)" }}>
                                            {currencySymbol}{Number(rule.amount).toLocaleString()}
                                        </span>
                                    </div>
                                    <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                        {rule.category} · {rule.subCategory} · {rule.frequency} · starts {rule.startDate}
                                    </div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    <button
                                        type="button"
                                        onClick={() => saveHandler && saveHandler({ ...rule, isActive: !rule.isActive })}
                                        style={{ ...S.btn, padding: "6px 10px", fontSize: 11, background: rule.isActive ? "rgba(16,185,129,0.18)" : "var(--card-bg)", color: rule.isActive ? "#10b981" : "var(--text-secondary)", border: "1px solid var(--card-border)" }}
                                    >
                                        {rule.isActive ? "Active" : "Paused"}
                                    </button>
                                    <button type="button" onClick={() => startEdit(rule)} style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", color: "var(--text-primary)", width: 32, height: 32, borderRadius: 8, cursor: "pointer" }}>✏️</button>
                                    <button type="button" onClick={() => handleDelete(rule)} style={{ background: "rgba(239,68,68,0.12)", border: "none", color: "var(--danger)", width: 32, height: 32, borderRadius: 8, cursor: "pointer" }}>🗑️</button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {!showForm ? (
                    <button type="button" onClick={startAdd} className="ss-btn ss-btn-secondary" style={{ width: "100%", justifyContent: "center", marginBottom: 12 }}>
                        + Add Recurring Expense
                    </button>
                ) : (
                    <div style={{ background: "var(--input-bg)", border: "1px solid var(--card-border)", borderRadius: 14, padding: 14, marginBottom: 12 }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
                            <input placeholder="Name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} style={S.input} />
                            <input type="number" placeholder="Amount" value={form.amount} onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))} style={S.input} />
                            <CustomDropdown
                                value={form.category}
                                options={Object.keys(cats)}
                                onChange={(val) => setForm((p) => ({ ...p, category: val }))}
                            />
                            <input placeholder="Sub-category" value={form.subCategory} onChange={(e) => setForm((p) => ({ ...p, subCategory: e.target.value }))} style={S.input} />
                            <CustomDropdown
                                value={form.frequency}
                                options={[
                                    { value: "daily", label: "Daily" },
                                    { value: "weekly", label: "Weekly" },
                                    { value: "monthly", label: "Monthly" }
                                ]}
                                onChange={(val) => setForm((p) => ({ ...p, frequency: val }))}
                            />
                            <input type="date" value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} style={S.input} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
                            <button type="button" onClick={() => { setForm(makeEmptyForm()); setShowForm(false); }} className="ss-btn ss-btn-secondary ss-btn-sm">Cancel</button>
                            <button type="button" onClick={save} className="ss-btn ss-btn-primary ss-btn-sm">Save</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
