import { useState } from "react";
import { S } from "../styles/shared.jsx";
import { DEFAULT_CATS, DEFAULT_INCOME_CATS, EMOJI_OPTIONS, COLOR_OPTIONS } from "../utils/constants";
import { mergeCategoryDefinitions } from "../utils/financeCalculations";
import CategoryIcon from "./CategoryIcon";
import { LuX, LuPencil, LuTrash2, LuPlus, LuTag } from "react-icons/lu";

export default function CategoryManager({ customCategories, onSave, onClose, showToast, askConfirm }) {
    const [activeType, setActiveType] = useState("expense");
    const [cats, setCats] = useState(() => {
        const exp = mergeCategoryDefinitions(customCategories, { type: "expense", includeInactive: true });
        const inc = mergeCategoryDefinitions(customCategories, { type: "income", includeInactive: true });
        return { expense: exp, income: inc };
    });

    const [editing, setEditing] = useState(null);
    const [adding, setAdding] = useState(false);
    const [newName, setNewName] = useState("");
    const [newIcon, setNewIcon] = useState("💳");
    const [newColor, setNewColor] = useState("#f97316");
    const [newSubs, setNewSubs] = useState("");
    const [newEssential, setNewEssential] = useState(false);
    const [editIcon, setEditIcon] = useState("");
    const [editColor, setEditColor] = useState("");
    const [editSubs, setEditSubs] = useState([]);
    const [editEssential, setEditEssential] = useState(false);
    const [addSubText, setAddSubText] = useState("");

    const activeGroup = cats[activeType] || {};

    const startEdit = (name) => {
        const item = activeGroup[name];
        if (!item) return;
        setEditing(name);
        setEditIcon(item.icon || "💳");
        setEditColor(item.color || "#6366f1");
        setEditSubs([...(item.subs || [])]);
        setEditEssential(Boolean(item.essential));
        setAddSubText("");
        setAdding(false);
    };

    const saveEdit = () => {
        if (!editing) return;
        setCats(prev => ({
            ...prev,
            [activeType]: {
                ...prev[activeType],
                [editing]: {
                    ...prev[activeType][editing],
                    icon: editIcon,
                    color: editColor,
                    subs: editSubs,
                    ...(activeType === "expense" ? { essential: editEssential } : {}),
                },
            },
        }));
        setEditing(null);
    };

    const toggleActiveStatus = (name) => {
        const cur = activeGroup[name];
        if (!cur) return;
        const activeCount = Object.values(activeGroup).filter(c => c.isActive !== false).length;
        if (cur.isActive !== false && activeCount <= 1) {
            if (showToast) showToast("Keep at least one active category.", "warning");
            return;
        }
        setCats(prev => ({
            ...prev,
            [activeType]: {
                ...prev[activeType],
                [name]: {
                    ...cur,
                    isActive: cur.isActive === false,
                },
            },
        }));
    };

    const addCategory = () => {
        const name = newName.trim();
        if (!name) {
            showToast("Enter a category name.", "warning");
            return;
        }
        if (Object.keys(activeGroup).find(k => k.toLowerCase() === name.toLowerCase())) {
            showToast("Category already exists.", "warning");
            return;
        }
        const subs = newSubs.split(",").map(s => s.trim()).filter(Boolean);
        setCats(prev => ({
            ...prev,
            [activeType]: {
                ...prev[activeType],
                [name]: {
                    icon: newIcon,
                    color: newColor,
                    subs,
                    type: activeType,
                    essential: activeType === "expense" ? newEssential : false,
                    isActive: true,
                    isDefault: false,
                },
            },
        }));
        setNewName("");
        setNewIcon("💳");
        setNewColor("#f97316");
        setNewSubs("");
        setNewEssential(false);
        setAdding(false);
    };

    const deleteCategory = (name) => {
        if (activeGroup[name]?.isDefault) {
            showToast("Default categories cannot be deleted. You can deactivate them instead.", "warning");
            return;
        }
        askConfirm(
            `Delete "${name}" category? Existing transactions under this category will still remain visible.`,
            () => {
                setCats(prev => {
                    const nextGroup = { ...prev[activeType] };
                    delete nextGroup[name];
                    return { ...prev, [activeType]: nextGroup };
                });
                if (editing === name) setEditing(null);
            }
        );
    };

    const handleSave = () => {
        const custom = {};

        const persistGroup = (groupObj, defaultMap, groupType) => {
            Object.entries(groupObj || {}).forEach(([k, v]) => {
                const def = defaultMap[k];
                const isDeactivated = v.isActive === false;
                if (!def) {
                    custom[k] = {
                        icon: v.icon,
                        color: v.color,
                        subs: v.subs || [],
                        type: groupType,
                        essential: Boolean(v.essential),
                        isActive: v.isActive !== false,
                    };
                } else {
                    const defSubs = def.subs || [];
                    const subsChanged = (v.subs || []).length !== defSubs.length || (v.subs || []).some(s => !defSubs.includes(s));
                    const essentialChanged = groupType === "expense" && Boolean(v.essential) !== Boolean(def.essential);
                    if (subsChanged || v.icon !== def.icon || v.color !== def.color || isDeactivated || essentialChanged) {
                        custom[k] = {
                            icon: v.icon,
                            color: v.color,
                            subs: v.subs || [],
                            type: groupType,
                            essential: Boolean(v.essential),
                            isActive: v.isActive !== false,
                        };
                    }
                }
            });
        };

        persistGroup(cats.expense, DEFAULT_CATS, "expense");
        persistGroup(cats.income, DEFAULT_INCOME_CATS, "income");
        onSave(custom);
        onClose();
    };

    const sectionStyle = {
        background: "var(--input-bg)",
        border: "1px solid var(--card-border)",
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
    };

    return (
        <div
            className="ss-modal-overlay"
            onClick={onClose}
            style={{ zIndex: 1000, alignItems: "flex-start", padding: "32px 16px", overflowY: "auto" }}
        >
            <div
                className="ss-modal-panel"
                onClick={e => e.stopPropagation()}
                style={{ width: "100%", maxWidth: 560, maxHeight: "88vh", overflowY: "auto" }}
            >
                <div className="ss-modal-header" style={{ marginBottom: 18 }}>
                    <h3 className="ss-modal-title">
                        <LuTag style={{ color: "var(--primary)" }} /> Manage Categories
                    </h3>
                    <button type="button" onClick={onClose} className="ss-modal-close" aria-label="Close modal">
                        <LuX size={16} />
                    </button>
                </div>

                {/* Expense / Income Tab Switcher */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 18, padding: 4, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
                    {[
                        { id: "expense", label: `Expense (${Object.keys(cats.expense).length})` },
                        { id: "income", label: `Income (${Object.keys(cats.income).length})` },
                    ].map(t => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => { setActiveType(t.id); setEditing(null); setAdding(false); }}
                            style={{
                                padding: "8px 12px",
                                borderRadius: 9,
                                border: "none",
                                cursor: "pointer",
                                fontFamily: "inherit",
                                fontSize: 12,
                                fontWeight: 700,
                                background: activeType === t.id ? "var(--primary-gradient)" : "transparent",
                                color: activeType === t.id ? "#FFFFFF" : "var(--text-secondary)",
                            }}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* Category List */}
                {Object.entries(activeGroup).map(([name, c]) => {
                    const isActive = c.isActive !== false;
                    return (
                        <div key={name} style={{ ...sectionStyle, opacity: isActive ? 1 : 0.62 }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                                    <div style={{ width: 38, height: 38, borderRadius: 10, background: (c.color || "#6366F1") + "20", color: c.color || "#6366F1", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <CategoryIcon icon={c.icon} size={18} />
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                            <span style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary)" }}>{name}</span>
                                            {activeType === "expense" && (
                                                <span style={{
                                                    fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 4,
                                                    background: c.essential ? "rgba(16,185,129,0.12)" : "rgba(148,163,184,0.14)",
                                                    color: c.essential ? "var(--success)" : "var(--text-tertiary)",
                                                }}>
                                                    {c.essential ? "ESSENTIAL" : "DISCRETIONARY"}
                                                </span>
                                            )}
                                            {!isActive && (
                                                <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 4, background: "rgba(239,68,68,0.12)", color: "var(--danger)" }}>
                                                    INACTIVE
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>
                                            {(c.subs || []).length} sub-categories{c.isDefault ? " · Default" : " · Custom"}
                                        </div>
                                    </div>
                                </div>
                                <div style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
                                    <button
                                        type="button"
                                        onClick={() => toggleActiveStatus(name)}
                                        style={{
                                            ...S.btn,
                                            padding: "5px 10px",
                                            fontSize: 11,
                                            background: isActive ? "rgba(16,185,129,0.1)" : "rgba(245,158,11,0.12)",
                                            color: isActive ? "var(--success)" : "var(--warning)",
                                            border: "1px solid var(--card-border)",
                                        }}
                                        title={isActive ? "Deactivate category" : "Reactivate category"}
                                    >
                                        {isActive ? "Active" : "Enable"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => editing === name ? setEditing(null) : startEdit(name)}
                                        aria-label={`Edit ${name}`}
                                        style={{ ...S.btn, background: editing === name ? "rgba(99,102,241,0.18)" : "var(--card-bg)", color: editing === name ? "var(--primary)" : "var(--text-secondary)", padding: "6px 10px", fontSize: 12, border: "1px solid var(--card-border)" }}
                                    >
                                        <LuPencil size={13} />
                                    </button>
                                    {!c.isDefault && (
                                        <button
                                            type="button"
                                            onClick={() => deleteCategory(name)}
                                            aria-label={`Delete ${name}`}
                                            style={{ ...S.btn, background: "rgba(239,68,68,0.1)", color: "var(--danger)", padding: "6px 10px", fontSize: 12, border: "1px solid rgba(239,68,68,0.2)" }}
                                        >
                                            <LuTrash2 size={13} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {editing === name && (
                                <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--card-border)" }}>
                                    {activeType === "expense" && (
                                        <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, cursor: "pointer", fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}>
                                            <input
                                                type="checkbox"
                                                checked={editEssential}
                                                onChange={e => setEditEssential(e.target.checked)}
                                            />
                                            Mark as Essential ("Needs" for 50/30/20 &amp; Essential breakdown)
                                        </label>
                                    )}

                                    <label style={S.label}>Icon</label>
                                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                                        {EMOJI_OPTIONS.map(e => (
                                            <button key={e} type="button" onClick={() => setEditIcon(e)} style={{ width: 34, height: 34, borderRadius: 8, border: editIcon === e ? `2px solid ${editColor}` : "1px solid var(--card-border)", background: editIcon === e ? editColor + "22" : "var(--card-bg)", cursor: "pointer", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center" }}>{e}</button>
                                        ))}
                                    </div>

                                    <label style={S.label}>Color</label>
                                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                                        {COLOR_OPTIONS.map(col => (
                                            <button key={col} type="button" onClick={() => setEditColor(col)} style={{ width: 28, height: 28, borderRadius: "50%", border: editColor === col ? "3px solid var(--text-primary)" : "2px solid transparent", background: col, cursor: "pointer" }} />
                                        ))}
                                    </div>

                                    <label style={S.label}>Sub-Categories</label>
                                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                                        {editSubs.map((s) => (
                                            <span key={s} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 20, background: "var(--card-bg)", border: "1px solid var(--card-border)", fontSize: 12, color: "var(--text-primary)" }}>
                                                {s}
                                                <button type="button" onClick={() => setEditSubs(prev => prev.filter(sub => sub !== s))} style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", fontSize: 14, lineHeight: 1, padding: 0 }}>×</button>
                                            </span>
                                        ))}
                                    </div>
                                    <div style={{ display: "flex", gap: 8 }}>
                                        <input
                                            type="text"
                                            placeholder="Add sub-category…"
                                            value={addSubText}
                                            onChange={e => setAddSubText(e.target.value)}
                                            onKeyDown={e => { if (e.key === "Enter" && addSubText.trim()) { e.preventDefault(); const val = addSubText.trim(); if (!editSubs.includes(val)) setEditSubs(prev => [...prev, val]); setAddSubText(""); } }}
                                            style={{ ...S.input, flex: 1, fontSize: 12 }}
                                        />
                                        <button type="button" onClick={() => { if (addSubText.trim()) { const val = addSubText.trim(); if (!editSubs.includes(val)) setEditSubs(prev => [...prev, val]); setAddSubText(""); } }} style={{ ...S.btn, background: "var(--primary-gradient)", color: "#FFFFFF", padding: "8px 14px", fontSize: 12 }}>+</button>
                                    </div>

                                    <button type="button" onClick={saveEdit} style={{ ...S.btn, width: "100%", marginTop: 12, background: editColor || "var(--primary)", color: "#FFFFFF", fontSize: 13, padding: "10px" }}>Apply Changes</button>
                                </div>
                            )}
                        </div>
                    );
                })}

                {/* Add New Category */}
                {!adding ? (
                    <button type="button" onClick={() => { setAdding(true); setEditing(null); }} style={{ ...S.btn, width: "100%", background: "var(--input-bg)", color: "var(--primary)", border: "1px dashed var(--card-border)", padding: "12px", fontSize: 13, marginBottom: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                        <LuPlus size={15} /> Add New {activeType === "income" ? "Income" : "Expense"} Category
                    </button>
                ) : (
                    <div style={{ ...sectionStyle, border: "1px solid var(--primary)", marginBottom: 14 }}>
                        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12, color: "var(--primary)" }}>
                            New {activeType === "income" ? "Income" : "Expense"} Category
                        </div>

                        <label style={S.label}>Name</label>
                        <input type="text" placeholder={activeType === "income" ? "e.g. Consulting" : "e.g. Subscriptions"} value={newName} onChange={e => setNewName(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                        {activeType === "expense" && (
                            <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, cursor: "pointer", fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}>
                                <input type="checkbox" checked={newEssential} onChange={e => setNewEssential(e.target.checked)} />
                                Essential expense category
                            </label>
                        )}

                        <label style={S.label}>Icon</label>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                            {EMOJI_OPTIONS.map(e => (
                                <button key={e} type="button" onClick={() => setNewIcon(e)} style={{ width: 34, height: 34, borderRadius: 8, border: newIcon === e ? `2px solid ${newColor}` : "1px solid var(--card-border)", background: newIcon === e ? newColor + "22" : "var(--card-bg)", cursor: "pointer", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center" }}>{e}</button>
                            ))}
                        </div>

                        <label style={S.label}>Color</label>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                            {COLOR_OPTIONS.map(col => (
                                <button key={col} type="button" onClick={() => setNewColor(col)} style={{ width: 28, height: 28, borderRadius: "50%", border: newColor === col ? "3px solid var(--text-primary)" : "2px solid transparent", background: col, cursor: "pointer" }} />
                            ))}
                        </div>

                        <label style={S.label}>Sub-Categories (comma separated)</label>
                        <input type="text" placeholder="e.g. Streaming, Apps, Cloud" value={newSubs} onChange={e => setNewSubs(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                        <div style={{ display: "flex", gap: 8 }}>
                            <button type="button" onClick={addCategory} style={{ ...S.btn, flex: 1, background: "var(--primary-gradient)", color: "#FFFFFF", fontSize: 13, padding: "11px" }}>Add Category</button>
                            <button type="button" onClick={() => setAdding(false)} style={{ ...S.btn, background: "var(--card-bg)", color: "var(--text-secondary)", border: "1px solid var(--card-border)", padding: "11px 16px", fontSize: 13 }}>Cancel</button>
                        </div>
                    </div>
                )}

                <button type="button" onClick={handleSave} style={{ ...S.btn, width: "100%", background: "var(--success-gradient, linear-gradient(135deg,#10b981,#059669))", color: "#FFFFFF", fontSize: 14, padding: "13px", marginTop: 4 }}>
                    Save All Categories
                </button>
            </div>
        </div>
    );
}
