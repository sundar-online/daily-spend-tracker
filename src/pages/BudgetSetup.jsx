import { useState } from "react";
import { MONTHS, CURRENT_MONTH, CURRENT_YEAR } from "../utils/constants";
import { S, FontLink } from "../styles/shared.jsx";
import { monthKey } from "../utils/storage";
import CustomDropdown from "../components/CustomDropdown";
import { LuTarget, LuTrash2, LuPlus, LuInfo, LuArrowLeft, LuSparkles } from "react-icons/lu";

export default function BudgetSetup({ allUserData, targetMonth, targetYear, onSave, onBack, showToast, askConfirm }) {
    const [month, setMonth] = useState(targetMonth ?? CURRENT_MONTH);
    const [year] = useState(targetYear ?? CURRENT_YEAR);
    const [sources, setSources] = useState(() => {
        const initialMonth = targetMonth ?? CURRENT_MONTH;
        const initialYear = targetYear ?? CURRENT_YEAR;
        const key = monthKey(initialMonth, initialYear);
        const monthData = allUserData?.months?.[key];
        const existingSources = monthData?.budget?.sources;
        return (existingSources && existingSources.length > 0)
            ? existingSources
            : [
                { name: "Parents", amount: "" },
                { name: "Earnings", amount: "" }
            ];
    });
    const [newSrc, setNewSrc] = useState("");
    const [newAmt, setNewAmt] = useState("");

    const total = sources.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const prevKey = monthKey(month === 0 ? 11 : month - 1, month === 0 ? year - 1 : year);
    const prevBudget = allUserData?.months?.[prevKey]?.budget;
    const carryForward = prevBudget ? (prevBudget.remaining ?? 0) : 0;
    const estimatedAvailable = total + carryForward;

    const handleAddSource = () => {
        const name = newSrc.trim();
        const amountStr = newAmt.trim();
        if (!name) return;

        const amount = amountStr ? Number(amountStr) : 0;

        // Check if it already exists (case-insensitive)
        const existingIndex = sources.findIndex(s => s.name.toLowerCase() === name.toLowerCase());

        if (existingIndex >= 0) {
            // Add amount to existing source
            setSources(p => p.map((s, idx) => {
                if (idx === existingIndex) {
                    const currentVal = Number(s.amount) || 0;
                    return { ...s, amount: String(currentVal + amount) };
                }
                return s;
            }));
        } else {
            // Add new source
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
        onSave({ month, year, total: calculatedTotal, sources: activeSources });
    };

    return (
        <div style={{ ...S.app, padding: "40px 20px 60px", display: "flex", justifyContent: "center", opacity: 1 }}>
            <FontLink />
            <div style={{ position: "fixed", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse 70% 50% at 50% 10%, rgba(99, 102, 241, 0.08) 0%, transparent 70%)" }} />
            <div style={{ maxWidth: 620, width: "100%", position: "relative", opacity: 1 }}>
                
                {/* ── 1. HEADER SECTION ── */}
                <div style={{ marginBottom: 32, opacity: 1 }}>
                    {onBack && (
                        <button 
                            type="button"
                            onClick={onBack} 
                            style={{ 
                                ...S.btn, 
                                background: "var(--input-bg)", 
                                border: "1px solid var(--card-border)", 
                                color: "var(--text-primary)", 
                                padding: "8px 16px", 
                                marginBottom: 20,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                fontWeight: 700,
                                fontSize: 13,
                                borderRadius: 10,
                                transition: "all 0.2s ease",
                                opacity: 1
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = "rgba(99, 102, 241, 0.12)"; e.currentTarget.style.color = "var(--primary)"; }}
                            onMouseLeave={e => { e.currentTarget.style.background = "var(--input-bg)"; e.currentTarget.style.color = "var(--text-primary)"; }}
                        >
                            <LuArrowLeft size={16} /> Back to Dashboard
                        </button>
                    )}
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                        <div style={{
                            width: 44,
                            height: 44,
                            borderRadius: 14,
                            background: "rgba(99, 102, 241, 0.12)",
                            border: "1px solid rgba(99, 102, 241, 0.25)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "var(--primary)",
                            flexShrink: 0
                        }}>
                            <LuTarget size={24} />
                        </div>
                        <div>
                            <h2 style={{ fontSize: 26, fontWeight: 900, margin: 0, color: "var(--text-primary)", fontFamily: "var(--heading-family)", letterSpacing: -0.5 }}>
                                Budget Setup
                            </h2>
                            <p style={{ color: "var(--text-secondary)", margin: "4px 0 0", fontSize: 14, fontWeight: 500 }}>
                                Configure baseline income target for <strong>{MONTHS[month]} {year}</strong>
                            </p>
                        </div>
                    </div>
                </div>

                {/* ── 2. TIMELINE / MONTH SELECTOR CARD ── */}
                <div style={{ ...S.card, padding: "20px 24px", marginBottom: 24, boxShadow: "var(--shadow-sm)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <label style={{ ...S.label, margin: 0 }}>Planning Timeline</label>
                        <span style={{ fontSize: 12, color: "var(--text-tertiary)", fontWeight: 600 }}>
                            Target Period
                        </span>
                    </div>
                    <CustomDropdown
                        value={month}
                        options={MONTHS.map((m, i) => ({ value: i, label: `${m} ${year}` }))}
                        onChange={val => {
                            const newM = Number(val);
                            setMonth(newM);
                            const key = monthKey(newM, year);
                            const monthData = allUserData?.months?.[key];
                            const existingSources = monthData?.budget?.sources;
                            setSources((existingSources && existingSources.length > 0)
                                ? existingSources
                                : [
                                    { name: "Parents", amount: "" },
                                    { name: "Earnings", amount: "" }
                                ]
                            );
                        }}
                    />
                </div>

                {/* ── 3. MAIN PLANNED INCOME SOURCES PANEL ── */}
                <div style={{ ...S.card, padding: "28px 24px", marginBottom: 28, boxShadow: "var(--shadow-lg)" }}>
                    
                    {/* A. VISUAL ANCHOR: PROMINENT "EST. AVAILABLE" KPI HERO BLOCK */}
                    <div style={{
                        background: "rgba(99, 102, 241, 0.05)",
                        border: "1px solid rgba(99, 102, 241, 0.18)",
                        borderRadius: 16,
                        padding: "20px 24px",
                        marginBottom: 24,
                        boxShadow: "0 4px 20px rgba(99, 102, 241, 0.04)"
                    }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                            <span style={{
                                fontSize: 11,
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
                                borderRadius: 12,
                                background: estimatedAvailable >= 0 ? "rgba(34, 197, 94, 0.12)" : "rgba(239, 68, 68, 0.12)",
                                color: estimatedAvailable >= 0 ? "var(--success)" : "var(--danger)",
                                border: `1px solid ${estimatedAvailable >= 0 ? "rgba(34, 197, 94, 0.25)" : "rgba(239, 68, 68, 0.25)"}`
                            }}>
                                {estimatedAvailable >= 0 ? "HEALTHY" : "DEFICIT"}
                            </span>
                        </div>

                        {/* Huge Primary Metric */}
                        <div style={{
                            fontSize: 34,
                            fontWeight: 900,
                            fontFamily: "var(--mono-family)",
                            color: estimatedAvailable >= 0 ? "var(--primary)" : "var(--danger)",
                            letterSpacing: -1,
                            lineHeight: 1.1,
                            marginBottom: 14
                        }}>
                            ₹{estimatedAvailable.toLocaleString()}
                        </div>

                        {/* De-emphasized Supporting Sub-row */}
                        <div style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 16,
                            paddingTop: 12,
                            borderTop: "1px solid rgba(99, 102, 241, 0.12)",
                            fontSize: 12
                        }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <span style={{ color: "var(--text-tertiary)" }}>Base Planned Income:</span>
                                <strong style={{ color: "var(--text-primary)", fontFamily: "var(--mono-family)" }}>
                                    ₹{total.toLocaleString()}
                                </strong>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <span style={{ color: "var(--text-tertiary)" }}>Carry Forward:</span>
                                <strong style={{
                                    color: carryForward >= 0 ? "var(--success)" : "var(--danger)",
                                    fontFamily: "var(--mono-family)"
                                }}>
                                    {carryForward >= 0 ? "+" : "-"}₹{Math.abs(carryForward).toLocaleString()}
                                </strong>
                            </div>
                        </div>
                    </div>

                    {/* B. DISTINCT INFO BANNER (Breathing room + left accent border) */}
                    <div style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 12,
                        padding: "14px 16px",
                        background: "rgba(99, 102, 241, 0.06)",
                        border: "1px solid rgba(99, 102, 241, 0.18)",
                        borderLeft: "4px solid var(--primary)",
                        borderRadius: 12,
                        marginBottom: 28,
                    }}>
                        <LuInfo size={18} style={{ color: "var(--primary)", flexShrink: 0, marginTop: 2 }} />
                        <div style={{ fontSize: 12, lineHeight: 1.5, color: "var(--text-secondary)" }}>
                            <strong style={{ color: "var(--text-primary)" }}>Planning Mode:</strong> Set your expected monthly income — this is your budget baseline, not a transaction log. Actual received income is logged separately in the <em>Budget &amp; Income</em> tab.
                        </div>
                    </div>

                    {/* C. SOURCE LIST SECTION */}
                    <div style={{ marginBottom: 28 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                            <label style={{ ...S.label, margin: 0, color: "var(--text-primary)", fontSize: 12, fontWeight: 800 }}>
                                Configured Sources ({sources.length})
                            </label>
                            <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                Individual Income Streams
                            </span>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {sources.map((s, i) => (
                                <div 
                                    key={i} 
                                    style={{ 
                                        display: "flex", 
                                        alignItems: "center", 
                                        gap: 10,
                                        padding: "12px 14px",
                                        background: "var(--input-bg)",
                                        border: "1px solid var(--card-border)",
                                        borderRadius: 14,
                                        transition: "all 0.2s ease"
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
                                            style={{ ...S.input, background: "var(--card-bg)" }}
                                        />
                                    </div>
                                    <div style={{ flex: 1 }}>
                                        <label style={{ fontSize: 10, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                                            Expected Amount
                                        </label>
                                        <div style={{ position: "relative" }}>
                                            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 13, fontWeight: 700, pointerEvents: "none" }}>₹</span>
                                            <input
                                                type="number"
                                                placeholder="0"
                                                value={s.amount}
                                                onChange={e => setSources(p => p.map((x, idx) => idx === i ? { ...x, amount: e.target.value } : x))}
                                                style={{ ...S.input, paddingLeft: 26, background: "var(--card-bg)" }}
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
                                            width: 38,
                                            height: 38,
                                            borderRadius: 10,
                                            cursor: "pointer",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            marginTop: 18,
                                            transition: "all 0.15s ease",
                                            flexShrink: 0
                                        }}
                                        onMouseEnter={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.2)"; }}
                                        onMouseLeave={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.08)"; }}
                                        title="Delete source"
                                    >
                                        <LuTrash2 size={16} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* D. ADD NEW SOURCE SECTION (Distinct separation with dashed border & breathing room) */}
                    <div style={{
                        paddingTop: 22,
                        borderTop: "1px dashed var(--card-border)",
                    }}>
                        <label style={{ ...S.label, fontSize: 11, marginBottom: 10, color: "var(--text-primary)" }}>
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
                                    style={S.input}
                                />
                            </div>
                            <div style={{ flex: 1 }}>
                                <div style={{ position: "relative" }}>
                                    <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 13, fontWeight: 700, pointerEvents: "none" }}>₹</span>
                                    <input
                                        type="number"
                                        placeholder="Amount"
                                        value={newAmt}
                                        onChange={e => setNewAmt(e.target.value)}
                                        onKeyDown={e => { if (e.key === "Enter") handleAddSource(); }}
                                        style={{ ...S.input, paddingLeft: 26 }}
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
                                    padding: "12px 18px",
                                    fontWeight: 800,
                                    fontSize: 13,
                                    whiteSpace: "nowrap",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 6,
                                    borderRadius: 12,
                                    flexShrink: 0
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = "var(--primary)"; e.currentTarget.style.color = "#FFFFFF"; }}
                                onMouseLeave={e => { e.currentTarget.style.background = "rgba(99, 102, 241, 0.12)"; e.currentTarget.style.color = "var(--primary)"; }}
                            >
                                <LuPlus size={16} /> Add Source
                            </button>
                        </div>
                    </div>
                </div>

                {/* ── 4. PRIMARY SAVE ACTION BUTTON ── */}
                <button 
                    type="button"
                    onClick={handleSave} 
                    style={{ 
                        ...S.btn, 
                        width: "100%", 
                        background: "var(--primary-gradient)", 
                        color: "#FFFFFF", 
                        fontSize: 16, 
                        fontWeight: 800,
                        padding: "16px 24px",
                        borderRadius: 14,
                        boxShadow: "0 6px 20px rgba(99, 102, 241, 0.3)",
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
