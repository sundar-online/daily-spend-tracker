import { useState, useMemo } from "react";
import { MONTHS, CURRENT_MONTH, CURRENT_YEAR } from "../utils/constants";
import { monthKey } from "../utils/storage";
import { mergeCategoryDefinitions } from "../utils/financeCalculations";
import { S } from "../styles/shared.jsx";
import CustomDropdown from "./CustomDropdown";
import { LuTarget, LuTrash2, LuPlus, LuX, LuInfo } from "react-icons/lu";

function BudgetSetupModalContent({
    onClose,
    allUserData,
    initialMonth,
    year,
    onSave,
    showToast,
    askConfirm,
    currencySymbol
}) {
    const getBudgetForMonth = (mIdx) => allUserData?.months?.[monthKey(mIdx, year)]?.budget || null;

    const getSourcesForMonth = (mIdx) => {
        const existingSources = getBudgetForMonth(mIdx)?.sources;
        return existingSources && existingSources.length > 0
            ? existingSources
            : [
                { name: "Salary", amount: "" },
                { name: "Freelance", amount: "" }
            ];
    };

    const expenseCats = useMemo(
        () => mergeCategoryDefinitions(allUserData?.customCategories, { type: "expense", includeInactive: false }),
        [allUserData?.customCategories]
    );

    const [month, setMonth] = useState(initialMonth);
    const [sources, setSources] = useState(() => getSourcesForMonth(initialMonth));
    const [weeklyLimit, setWeeklyLimit] = useState(() => {
        const w = getBudgetForMonth(initialMonth)?.weeklyLimit;
        return w ? String(w) : "";
    });
    const [rolloverEnabled, setRolloverEnabled] = useState(() => getBudgetForMonth(initialMonth)?.rolloverEnabled !== false);
    const [categoryLimits, setCategoryLimits] = useState(() => getBudgetForMonth(initialMonth)?.categoryLimits || {});
    const [showCatLimits, setShowCatLimits] = useState(false);
    const [newSrc, setNewSrc] = useState("");
    const [newAmt, setNewAmt] = useState("");

    const total = sources.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const prevKey = monthKey(month === 0 ? 11 : month - 1, month === 0 ? year - 1 : year);
    const prevBudget = allUserData?.months?.[prevKey]?.budget;
    const carryForward = prevBudget ? (prevBudget.carryForwardToNextMonth ?? prevBudget.remaining ?? 0) : 0;
    const estimatedAvailable = total + carryForward;

    const handleMonthChange = (newM) => {
        const m = Number(newM);
        setMonth(m);
        setSources(getSourcesForMonth(m));
        const b = getBudgetForMonth(m);
        setWeeklyLimit(b?.weeklyLimit ? String(b.weeklyLimit) : "");
        setRolloverEnabled(b?.rolloverEnabled !== false);
        setCategoryLimits(b?.categoryLimits || {});
    };

    const handleAddSource = () => {
        const name = newSrc.trim();
        const amountStr = newAmt.trim();
        if (!name) return;
        const amount = amountStr ? Number(amountStr) : 0;
        const existingIndex = sources.findIndex(s => s.name.toLowerCase() === name.toLowerCase());
        if (existingIndex >= 0) {
            setSources(p => p.map((s, idx) => {
                if (idx === existingIndex) {
                    const currentVal = Number(s.amount) || 0;
                    return { ...s, amount: String(currentVal + amount) };
                }
                return s;
            }));
        } else {
            setSources(p => [...p, { name, amount: amountStr }]);
        }
        setNewSrc("");
        setNewAmt("");
    };

    const handleSave = () => {
        const activeSources = sources
            .map(s => ({ name: s.name.trim(), amount: Number(s.amount) || 0 }))
            .filter(s => s.name && s.amount > 0);

        if (activeSources.length === 0) {
            if (showToast) showToast("Add at least one budget source with an amount.", "warning");
            return;
        }

        const calculatedTotal = activeSources.reduce((s, x) => s + x.amount, 0);
        const cleanedCategoryLimits = {};
        Object.entries(categoryLimits || {}).forEach(([k, v]) => {
            const num = Number(v);
            if (num > 0) cleanedCategoryLimits[k] = num;
        });
        onSave({
            month,
            year,
            total: calculatedTotal,
            sources: activeSources,
            weeklyLimit: Number(weeklyLimit) || 0,
            rolloverEnabled,
            categoryLimits: cleanedCategoryLimits,
        });
        onClose();
    };

    return (
        <div
            className="ss-modal-overlay"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label="Budget Setup Modal"
            style={{ alignItems: "flex-start", paddingTop: 40, paddingBottom: 40 }}
        >
            <div
                className="ss-modal-panel"
                onClick={(e) => e.stopPropagation()}
                style={{ maxWidth: 560, width: "100%", borderRadius: 20 }}
            >
                {/* ── 1. MODAL HEADER ── */}
                <div className="ss-modal-header" style={{ marginBottom: 20, paddingBottom: 16 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{
                            width: 40,
                            height: 40,
                            borderRadius: 12,
                            background: "rgba(99, 102, 241, 0.12)",
                            border: "1px solid rgba(99, 102, 241, 0.25)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "var(--primary)",
                            flexShrink: 0
                        }}>
                            <LuTarget size={22} />
                        </div>
                        <div>
                            <h3 className="ss-modal-title" style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>
                                Budget Setup
                            </h3>
                            <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
                                Configure baseline income target for <strong>{MONTHS[month]} {year}</strong>
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="ss-modal-close"
                        onClick={onClose}
                        aria-label="Close modal"
                    >
                        <LuX size={16} />
                    </button>
                </div>

                {/* ── 2. PLANNING TIMELINE / MONTH SELECTOR ── */}
                <div style={{
                    background: "var(--input-bg)",
                    border: "1px solid var(--card-border)",
                    borderRadius: 14,
                    padding: "16px 18px",
                    marginBottom: 20
                }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <label style={{ ...S.label, margin: 0, fontSize: 11 }}>Planning Timeline</label>
                        <span style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600 }}>
                            Target Period
                        </span>
                    </div>
                    <CustomDropdown
                        value={month}
                        options={MONTHS.map((m, i) => ({ value: i, label: `${m} ${year}` }))}
                        onChange={handleMonthChange}
                    />
                </div>

                {/* ── 3. TOTAL ESTIMATED AVAILABLE BUDGET HERO BLOCK ── */}
                <div style={{
                    background: "rgba(99, 102, 241, 0.05)",
                    border: "1px solid rgba(99, 102, 241, 0.18)",
                    borderRadius: 16,
                    padding: "18px 20px",
                    marginBottom: 20,
                    boxShadow: "0 4px 20px rgba(99, 102, 241, 0.04)"
                }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <span style={{
                            fontSize: 10,
                            fontWeight: 800,
                            letterSpacing: 0.8,
                            textTransform: "uppercase",
                            color: "var(--text-tertiary)"
                        }}>
                            Total Estimated Available Budget
                        </span>
                        <span style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "3px 8px",
                            borderRadius: 10,
                            background: estimatedAvailable >= 0 ? "rgba(34, 197, 94, 0.12)" : "rgba(239, 68, 68, 0.12)",
                            color: estimatedAvailable >= 0 ? "var(--success)" : "var(--danger)",
                            border: `1px solid ${estimatedAvailable >= 0 ? "rgba(34, 197, 94, 0.25)" : "rgba(239, 68, 68, 0.25)"}`
                        }}>
                            {estimatedAvailable >= 0 ? "HEALTHY" : "DEFICIT"}
                        </span>
                    </div>

                    <div style={{
                        fontSize: 30,
                        fontWeight: 900,
                        fontFamily: "var(--mono-family)",
                        color: estimatedAvailable >= 0 ? "var(--primary)" : "var(--danger)",
                        letterSpacing: -0.5,
                        lineHeight: 1.1,
                        marginBottom: 12
                    }}>
                        {currencySymbol}{estimatedAvailable.toLocaleString()}
                    </div>

                    <div style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 16,
                        paddingTop: 10,
                        borderTop: "1px solid rgba(99, 102, 241, 0.12)",
                        fontSize: 12
                    }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span style={{ color: "var(--text-tertiary)" }}>Base Planned Income:</span>
                            <strong style={{ color: "var(--text-primary)", fontFamily: "var(--mono-family)" }}>
                                {currencySymbol}{total.toLocaleString()}
                            </strong>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span style={{ color: "var(--text-tertiary)" }}>Carry Forward:</span>
                            <strong style={{
                                color: carryForward >= 0 ? "var(--success)" : "var(--danger)",
                                fontFamily: "var(--mono-family)"
                            }}>
                                {carryForward >= 0 ? "+" : "-"}{currencySymbol}{Math.abs(carryForward).toLocaleString()}
                            </strong>
                        </div>
                    </div>
                </div>

                {/* ── 4. PLANNING MODE INFO BANNER ── */}
                <div style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: "12px 14px",
                    background: "rgba(99, 102, 241, 0.06)",
                    border: "1px solid rgba(99, 102, 241, 0.18)",
                    borderLeft: "4px solid var(--primary)",
                    borderRadius: 10,
                    marginBottom: 20,
                    fontSize: 12,
                    lineHeight: 1.45,
                    color: "var(--text-secondary)"
                }}>
                    <LuInfo size={16} style={{ color: "var(--primary)", flexShrink: 0, marginTop: 1 }} />
                    <div>
                        <strong style={{ color: "var(--text-primary)" }}>Planning Mode:</strong> Set your expected monthly income — this is your budget baseline, not a transaction log. Actual received income is logged separately in the <em>Budget &amp; Income</em> tab.
                    </div>
                </div>

                {/* ── 5. CONFIGURED SOURCES LIST ── */}
                <div style={{ marginBottom: 20 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                        <label style={{ ...S.label, margin: 0, color: "var(--text-primary)", fontSize: 12, fontWeight: 800 }}>
                            Configured Sources ({sources.length})
                        </label>
                        <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                            Individual Income Streams
                        </span>
                    </div>

                    <div style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                        maxHeight: 220,
                        overflowY: "auto",
                        paddingRight: 4
                    }}>
                        {sources.map((s, i) => (
                            <div
                                key={i}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 10,
                                    padding: "10px 12px",
                                    background: "var(--input-bg)",
                                    border: "1px solid var(--card-border)",
                                    borderRadius: 12
                                }}
                            >
                                <div style={{ flex: 1.2 }}>
                                    <label style={{ fontSize: 10, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                                        Source Name
                                    </label>
                                    <input
                                        type="text"
                                        value={s.name}
                                        onChange={e => setSources(p => p.map((x, idx) => idx === i ? { ...x, name: e.target.value } : x))}
                                        placeholder="Source name"
                                        style={{ ...S.input, padding: "8px 12px", background: "var(--card-bg)" }}
                                    />
                                </div>
                                <div style={{ flex: 1 }}>
                                    <label style={{ fontSize: 10, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                                        Expected Amount
                                    </label>
                                    <div style={{ position: "relative" }}>
                                        <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 13, fontWeight: 700, pointerEvents: "none" }}>{currencySymbol}</span>
                                        <input
                                            type="number"
                                            placeholder="0"
                                            value={s.amount}
                                            onChange={e => setSources(p => p.map((x, idx) => idx === i ? { ...x, amount: e.target.value } : x))}
                                            style={{ ...S.input, padding: "8px 12px 8px 24px", background: "var(--card-bg)" }}
                                        />
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (askConfirm) {
                                            askConfirm(
                                                `Are you sure you want to delete the income source "${s.name || "Unnamed Source"}"?`,
                                                () => setSources(p => p.filter((_, idx) => idx !== i))
                                            );
                                        } else {
                                            setSources(p => p.filter((_, idx) => idx !== i));
                                        }
                                    }}
                                    style={{
                                        background: "rgba(239, 68, 68, 0.08)",
                                        border: "1px solid rgba(239, 68, 68, 0.18)",
                                        color: "var(--danger)",
                                        width: 36,
                                        height: 36,
                                        borderRadius: 10,
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        marginTop: 18,
                                        flexShrink: 0,
                                        transition: "all 0.15s ease"
                                    }}
                                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.2)"; }}
                                    onMouseLeave={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.08)"; }}
                                    title="Delete source"
                                >
                                    <LuTrash2 size={15} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ── 6. ADD NEW INCOME SOURCE ROW ── */}
                <div style={{
                    paddingTop: 16,
                    borderTop: "1px dashed var(--card-border)",
                    marginBottom: 24
                }}>
                    <label style={{ ...S.label, fontSize: 11, marginBottom: 8, color: "var(--text-primary)" }}>
                        Add New Income Source
                    </label>
                    <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
                        <div style={{ flex: 1.2 }}>
                            <input
                                type="text"
                                placeholder="Source name (e.g. Freelance)…"
                                value={newSrc}
                                onChange={e => setNewSrc(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") handleAddSource(); }}
                                style={{ ...S.input, padding: "10px 14px" }}
                            />
                        </div>
                        <div style={{ flex: 1 }}>
                            <div style={{ position: "relative" }}>
                                <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 13, fontWeight: 700, pointerEvents: "none" }}>{currencySymbol}</span>
                                <input
                                    type="number"
                                    placeholder="Amount"
                                    value={newAmt}
                                    onChange={e => setNewAmt(e.target.value)}
                                    onKeyDown={e => { if (e.key === "Enter") handleAddSource(); }}
                                    style={{ ...S.input, padding: "10px 14px 10px 26px" }}
                                />
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleAddSource}
                            style={{
                                ...S.btn,
                                background: "rgba(99, 102, 241, 0.12)",
                                color: "var(--primary)",
                                border: "1px solid rgba(99, 102, 241, 0.25)",
                                padding: "10px 16px",
                                fontWeight: 800,
                                fontSize: 13,
                                whiteSpace: "nowrap",
                                display: "flex",
                                alignItems: "center",
                                gap: 6,
                                borderRadius: 12,
                                flexShrink: 0,
                                height: 42
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = "var(--primary)"; e.currentTarget.style.color = "#FFFFFF"; }}
                            onMouseLeave={e => { e.currentTarget.style.background = "rgba(99, 102, 241, 0.12)"; e.currentTarget.style.color = "var(--primary)"; }}
                        >
                            <LuPlus size={16} /> Add Source
                        </button>
                    </div>
                </div>

                {/* ── 6B. WEEKLY LIMIT, ROLLOVER & CATEGORY CAPS ── */}
                <div style={{
                    padding: "14px 16px",
                    borderRadius: 14,
                    background: "var(--input-bg)",
                    border: "1px solid var(--card-border)",
                    marginBottom: 20,
                    display: "flex",
                    flexDirection: "column",
                    gap: 12
                }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, alignItems: "center" }}>
                        <div>
                            <label style={{ ...S.label, fontSize: 11, marginBottom: 4 }}>Weekly Spending Limit (optional)</label>
                            <div style={{ position: "relative" }}>
                                <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 13, fontWeight: 700 }}>{currencySymbol}</span>
                                <input
                                    type="number"
                                    min="0"
                                    placeholder="e.g. 4000"
                                    value={weeklyLimit}
                                    onChange={e => setWeeklyLimit(e.target.value)}
                                    style={{ ...S.input, padding: "8px 12px 8px 24px", background: "var(--card-bg)", fontFamily: "var(--mono-family)" }}
                                />
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowCatLimits(!showCatLimits)}
                            style={{ ...S.btn, marginTop: 18, padding: "8px 12px", fontSize: 12, background: "var(--card-bg)", border: "1px solid var(--card-border)", color: "var(--primary)" }}
                        >
                            {showCatLimits ? "Hide Category Caps" : "Category Caps"}
                        </button>
                    </div>

                    <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12, fontWeight: 600, color: "var(--text-primary)" }}>
                        <input
                            type="checkbox"
                            checked={rolloverEnabled}
                            onChange={e => setRolloverEnabled(e.target.checked)}
                        />
                        Carry forward unused/overdrawn balance to next month (Rollover)
                    </label>

                    {showCatLimits && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 10, paddingTop: 10, borderTop: "1px solid var(--card-border)", maxHeight: 200, overflowY: "auto" }}>
                            {Object.keys(expenseCats).map((catName) => (
                                <div key={catName}>
                                    <label style={{ fontSize: 11, fontWeight: 700, color: "var(--text-secondary)", display: "block", marginBottom: 4 }}>{catName}</label>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="No limit"
                                        value={categoryLimits[catName] ?? ""}
                                        onChange={e => setCategoryLimits(p => ({ ...p, [catName]: e.target.value }))}
                                        style={{ ...S.input, padding: "6px 10px", fontSize: 12, background: "var(--card-bg)", fontFamily: "var(--mono-family)" }}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* ── 7. SAVE & UPDATE BUDGET ACTION BUTTON ── */}
                <button
                    type="button"
                    onClick={handleSave}
                    style={{
                        ...S.btn,
                        width: "100%",
                        background: "var(--primary-gradient)",
                        color: "#FFFFFF",
                        fontSize: 15,
                        fontWeight: 800,
                        padding: "14px 24px",
                        borderRadius: 14,
                        boxShadow: "0 6px 20px rgba(99, 102, 241, 0.3)",
                        border: "none",
                        cursor: "pointer",
                        transition: "all 0.2s ease"
                    }}
                    onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-1px)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(99, 102, 241, 0.4)"; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 6px 20px rgba(99, 102, 241, 0.3)"; }}
                >
                    Save &amp; Update Budget →
                </button>
            </div>
        </div>
    );
}

export default function BudgetSetupModal({
    isOpen,
    onClose,
    allUserData,
    targetMonth,
    targetYear,
    onSave,
    showToast,
    askConfirm,
    currencySymbol = "₹"
}) {
    if (!isOpen) return null;

    const initialMonth = targetMonth ?? CURRENT_MONTH;
    const year = targetYear ?? CURRENT_YEAR;

    return (
        <BudgetSetupModalContent
            key={`${initialMonth}-${year}`}
            onClose={onClose}
            allUserData={allUserData}
            initialMonth={initialMonth}
            year={year}
            onSave={onSave}
            showToast={showToast}
            askConfirm={askConfirm}
            currencySymbol={currencySymbol}
        />
    );
}
