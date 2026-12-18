import { useState, useEffect, useMemo, useCallback } from "react";
import {
    LuHistory, LuPlus, LuTrash2, LuLayers, LuCheck,
    LuChevronDown, LuChevronUp, LuArrowRight, LuArrowLeft,
    LuSettings2, LuX, LuCircleAlert
} from "react-icons/lu";
import { S } from "../styles/shared.jsx";
import CustomDropdown from "./CustomDropdown";
import { auth } from "../utils/firebaseClient";
import { toLocalDateString } from "../utils/formatters";
import {
    PRESET_INCOME_CATEGORIES,
    fetchCustomIncomeCategories,
    addCustomIncomeCategory,
    fetchBuckets,
    createBucket,
    updateBucket,
    deleteBucket,
    reorderBuckets
} from "../utils/incomeStorage";

const BUCKET_PALETTE = [
    "#6366F1", "#22C55E", "#F59E0B", "#EC4899",
    "#8B5CF6", "#06B6D4", "#F97316", "#14B8A6"
];

export default function IncomeEntriesPanel({
    incomeEntries = [],
    onAdd,
    onDelete,
    showToast,
    askConfirm,
    currencySymbol = "₹"
}) {
    // ── Step 1 Form State ────────────────────────────────────────────────────
    const [step, setStep] = useState(1); // 1 = Details, 2 = Split Allocation
    const [source, setSource] = useState("");
    const [amount, setAmount] = useState("");
    const [date, setDate] = useState(() => toLocalDateString(new Date()));
    const [category, setCategory] = useState("Salary");
    const [customCategories, setCustomCategories] = useState([]);
    const [loading, setLoading] = useState(false);

    // ── Step 2 Split State ───────────────────────────────────────────────────
    const [splitType, setSplitType] = useState("percent"); // "percent" | "fixed"
    const [buckets, setBuckets] = useState([]);
    const [activeSplits, setActiveSplits] = useState({}); // { [bucketId]: string | number }
    const [newInlineBucket, setNewInlineBucket] = useState("");
    const [isCreatingBucket, setIsCreatingBucket] = useState(false);

    // ── Manage Buckets Modal State ───────────────────────────────────────────
    const [showManageBuckets, setShowManageBuckets] = useState(false);
    const [editingBucketId, setEditingBucketId] = useState(null);
    const [editingBucketName, setEditingBucketName] = useState("");
    const [mgrNewBucketName, setMgrNewBucketName] = useState("");

    // ── History Breakdown Expansion ──────────────────────────────────────────
    const [expandedEntries, setExpandedEntries] = useState(() => new Set());

    // Load custom categories and reusable buckets on mount
    useEffect(() => {
        let isMounted = true;
        const loadInitialData = async () => {
            const uid = auth.currentUser?.uid;
            if (!uid) return;

            const [fetchedCats, fetchedBuckets] = await Promise.all([
                fetchCustomIncomeCategories(uid),
                fetchBuckets(uid)
            ]);

            if (isMounted) {
                if (Array.isArray(fetchedCats)) setCustomCategories(fetchedCats);
                if (Array.isArray(fetchedBuckets)) setBuckets(fetchedBuckets);
            }
        };
        loadInitialData();
        return () => { isMounted = false; };
    }, []);

    // Merge preset + custom categories
    const categoryOptions = useMemo(() => {
        const presets = PRESET_INCOME_CATEGORIES.map(c => ({ value: c, label: c }));
        const sortedCustoms = [...customCategories]
            .filter(c => !PRESET_INCOME_CATEGORIES.some(p => p.toLowerCase() === c.toLowerCase()))
            .sort((a, b) => a.localeCompare(b))
            .map(c => ({ value: c, label: c }));
        return [...presets, ...sortedCustoms];
    }, [customCategories]);

    const handleAddCustomCategory = useCallback(async (newCatName) => {
        const uid = auth.currentUser?.uid;
        try {
            const res = await addCustomIncomeCategory(uid, newCatName, customCategories);
            if (res.isExisting) {
                if (showToast) showToast(`"${res.category}" is already in categories.`, "info");
            } else {
                setCustomCategories(res.categories);
                if (showToast) showToast(`Added custom category "${res.category}".`, "success");
            }
            setCategory(res.category);
            return res.category;
        } catch (err) {
            console.error("Failed to add custom income category:", err);
            if (showToast) showToast(err.message || "Failed to add category.", "error");
            throw err;
        }
    }, [customCategories, showToast]);

    // ── Split Math Calculations ──────────────────────────────────────────────
    const numAmount = Number(amount) || 0;

    const splitSummary = useMemo(() => {
        let allocatedAmount = 0;
        let allocatedPercent = 0;

        const resolvedMap = {};
        Object.entries(activeSplits).forEach(([bucketId, valStr]) => {
            const val = Number(valStr) || 0;
            if (splitType === "percent") {
                const resolved = (val / 100) * numAmount;
                resolvedMap[bucketId] = resolved;
                allocatedPercent += val;
                allocatedAmount += resolved;
            } else {
                resolvedMap[bucketId] = val;
                allocatedAmount += val;
                allocatedPercent += numAmount > 0 ? (val / numAmount) * 100 : 0;
            }
        });

        const remainingAmount = Math.round((numAmount - allocatedAmount) * 100) / 100;
        const remainingPercent = Math.round((100 - allocatedPercent) * 100) / 100;

        const isExact = Math.abs(remainingAmount) < 0.01;
        const isOver = remainingAmount < -0.01;
        const isUnder = remainingAmount > 0.01;

        return {
            allocatedAmount,
            allocatedPercent,
            remainingAmount,
            remainingPercent,
            resolvedMap,
            isExact,
            isOver,
            isUnder
        };
    }, [activeSplits, splitType, numAmount]);

    // ── Step Navigation & Submission ─────────────────────────────────────────
    const validateStep1 = () => {
        if (!source.trim()) {
            if (showToast) showToast("Income source description is required.", "warning");
            return false;
        }
        if (!amount || isNaN(numAmount) || numAmount <= 0) {
            if (showToast) showToast("Please enter a valid positive amount.", "warning");
            return false;
        }
        return true;
    };

    const handleNextToSplit = () => {
        if (!validateStep1()) return;
        // If no buckets active yet and we have buckets, initialize with empty or first bucket
        setStep(2);
    };

    const handleLogWithoutSplit = async () => {
        if (!validateStep1()) return;
        setLoading(true);
        try {
            await onAdd({
                source: source.trim(),
                amount: numAmount,
                date,
                category,
                splits: [] // empty splits = unsplit/general
            });
            resetForm();
        } catch (err) {
            console.error("Failed to add income entry:", err);
            if (showToast) showToast("Failed to add income entry.", "error");
        }
        setLoading(false);
    };

    const handleSaveSplit = async (allowPartial = false) => {
        if (!validateStep1()) return;

        if (!allowPartial && !splitSummary.isExact) {
            if (showToast) showToast("Please allocate the full amount across buckets.", "warning");
            return;
        }

        const splits = Object.entries(activeSplits)
            .filter(([, val]) => Number(val) > 0)
            .map(([bucketId, val]) => {
                const b = buckets.find(x => x.id === bucketId);
                const numVal = Number(val);
                const resolved = splitSummary.resolvedMap[bucketId] || 0;
                return {
                    bucketId,
                    bucketName: b?.name || "Bucket",
                    type: splitType,
                    value: numVal,
                    resolvedAmount: Math.round(resolved * 100) / 100
                };
            });

        setLoading(true);
        try {
            await onAdd({
                source: source.trim(),
                amount: numAmount,
                date,
                category,
                splits
            });
            resetForm();
        } catch (err) {
            console.error("Failed to add split income entry:", err);
            if (showToast) showToast("Failed to add income entry.", "error");
        }
        setLoading(false);
    };

    const resetForm = () => {
        setSource("");
        setAmount("");
        setDate(toLocalDateString(new Date()));
        setCategory("Salary");
        setActiveSplits({});
        setStep(1);
    };

    // ── Bucket Selection & Creation ──────────────────────────────────────────
    const toggleBucketActive = (bucketId) => {
        setActiveSplits(prev => {
            const next = { ...prev };
            if (next[bucketId] !== undefined) {
                delete next[bucketId];
            } else {
                // Default value: fill remaining or 0
                if (splitType === "percent") {
                    const remainingP = Math.max(0, splitSummary.remainingPercent);
                    next[bucketId] = remainingP > 0 ? String(remainingP) : "0";
                } else {
                    const remainingR = Math.max(0, splitSummary.remainingAmount);
                    next[bucketId] = remainingR > 0 ? String(remainingR) : "0";
                }
            }
            return next;
        });
    };

    const handleSetSplitValue = (bucketId, value) => {
        setActiveSplits(prev => ({
            ...prev,
            [bucketId]: value
        }));
    };

    const handleCreateInlineBucket = async () => {
        const name = newInlineBucket.trim();
        if (!name) return;
        const uid = auth.currentUser?.uid;
        if (!uid) return;

        setIsCreatingBucket(true);
        try {
            const newB = await createBucket(uid, name);
            const updated = [...buckets, newB];
            setBuckets(updated);
            setNewInlineBucket("");
            // Immediately activate the newly created bucket
            setActiveSplits(prev => ({
                ...prev,
                [newB.id]: splitType === "percent"
                    ? String(Math.max(0, splitSummary.remainingPercent))
                    : String(Math.max(0, splitSummary.remainingAmount))
            }));
            if (showToast) showToast(`Created bucket "${name}"!`, "success");
        } catch (err) {
            console.error("Failed to create bucket:", err);
            if (showToast) showToast(err.message || "Failed to create bucket.", "error");
        }
        setIsCreatingBucket(false);
    };

    // ── Manage Buckets Handlers ──────────────────────────────────────────────
    const handleAddMgrBucket = async () => {
        const name = mgrNewBucketName.trim();
        if (!name) return;
        const uid = auth.currentUser?.uid;
        if (!uid) return;
        try {
            const created = await createBucket(uid, name, buckets.length);
            setBuckets(prev => [...prev, created]);
            setMgrNewBucketName("");
            if (showToast) showToast(`Bucket "${name}" created!`, "success");
        } catch (err) {
            if (showToast) showToast(err.message || "Failed to create bucket.", "error");
        }
    };

    const handleRenameBucket = async (bucketId) => {
        const name = editingBucketName.trim();
        if (!name) return;
        const uid = auth.currentUser?.uid;
        if (!uid) return;
        try {
            await updateBucket(uid, bucketId, { name });
            setBuckets(prev => prev.map(b => b.id === bucketId ? { ...b, name } : b));
            setEditingBucketId(null);
            setEditingBucketName("");
            if (showToast) showToast("Bucket renamed successfully!", "success");
        } catch {
            if (showToast) showToast("Failed to rename bucket.", "error");
        }
    };

    const handleDeleteBucket = (bucketId, name) => {
        const uid = auth.currentUser?.uid;
        if (!uid) return;
        const doDelete = async () => {
            try {
                await deleteBucket(uid, bucketId);
                setBuckets(prev => prev.filter(b => b.id !== bucketId));
                setActiveSplits(prev => {
                    const next = { ...prev };
                    delete next[bucketId];
                    return next;
                });
                if (showToast) showToast(`Bucket "${name}" deleted.`, "info");
            } catch {
                if (showToast) showToast("Failed to delete bucket.", "error");
            }
        };

        if (askConfirm) {
            askConfirm(`Delete bucket "${name}"? Existing split records with this bucket will remain safe.`, doDelete);
        } else {
            doDelete();
        }
    };

    const handleMoveBucket = async (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= buckets.length) return;
        const reordered = [...buckets];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(targetIndex, 0, moved);
        setBuckets(reordered);
        const uid = auth.currentUser?.uid;
        if (uid) {
            await reorderBuckets(uid, reordered);
        }
    };

    // ── Expand/Collapse History Entry ────────────────────────────────────────
    const toggleEntryExpand = (id) => {
        setExpandedEntries(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleDeleteEntry = (id, desc) => {
        if (askConfirm) {
            askConfirm(`Delete income entry "${desc}"?`, async () => {
                try {
                    await onDelete(id);
                } catch (err) {
                    console.error("Failed to delete income:", err);
                    if (showToast) showToast("Failed to delete income entry.", "error");
                }
            });
        } else {
            onDelete(id);
        }
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

            {/* ── CARD: ADD INCOME RECEIVED (2-Step Flow) ── */}
            <div style={{ ...S.card, padding: 24, boxShadow: "var(--shadow-sm)" }}>
                {/* Header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                    <h4 style={{ margin: 0, fontWeight: 800, fontSize: 15, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 8, color: "var(--text-primary)" }}>
                        <LuPlus size={18} style={{ color: "var(--primary)" }} />
                        {step === 1 ? "Add Income Received" : "Allocate Income into Buckets"}
                    </h4>
                    <button
                        type="button"
                        onClick={() => setShowManageBuckets(true)}
                        style={{
                            background: "var(--input-bg)",
                            border: "1px solid var(--card-border)",
                            color: "var(--text-secondary)",
                            padding: "6px 12px",
                            borderRadius: 10,
                            fontSize: 11,
                            fontWeight: 700,
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            cursor: "pointer",
                            transition: "var(--transition-fast)"
                        }}
                        onMouseEnter={e => { e.currentTarget.style.color = "var(--primary)"; }}
                        onMouseLeave={e => { e.currentTarget.style.color = "var(--text-secondary)"; }}
                    >
                        <LuSettings2 size={13} /> Manage Buckets
                    </button>
                </div>

                {/* ── STEP 1: AMOUNT, SOURCE, DATE, CATEGORY ── */}
                {step === 1 && (
                    <form onSubmit={(e) => { e.preventDefault(); handleNextToSplit(); }} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        <div>
                            <label style={{ ...S.label, fontSize: 11, fontWeight: 800, color: "var(--text-tertiary)", letterSpacing: 0.6, marginBottom: 8 }}>
                                Source / Description
                            </label>
                            <input
                                type="text"
                                value={source}
                                onChange={(e) => setSource(e.target.value)}
                                placeholder="e.g. Parents, June Salary, Freelance project"
                                style={{
                                    ...S.input,
                                    height: 44,
                                    padding: "10px 14px",
                                    borderRadius: 12,
                                    background: "var(--input-bg)",
                                    border: "1px solid var(--input-border)"
                                }}
                            />
                        </div>

                        <div className="income-form-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 14 }}>
                            <div>
                                <label style={{ ...S.label, fontSize: 11, fontWeight: 800, color: "var(--text-tertiary)", letterSpacing: 0.6, marginBottom: 8 }}>
                                    Amount
                                </label>
                                <div style={{ position: "relative" }}>
                                    <span style={{
                                        position: "absolute",
                                        left: 12,
                                        top: "50%",
                                        transform: "translateY(-50%)",
                                        color: "var(--text-tertiary)",
                                        fontSize: 13,
                                        fontWeight: 700,
                                        pointerEvents: "none"
                                    }}>
                                        {currencySymbol}
                                    </span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        placeholder="0.00"
                                        style={{
                                            ...S.input,
                                            height: 44,
                                            padding: "10px 14px 10px 28px",
                                            borderRadius: 12,
                                            fontFamily: "var(--mono-family)",
                                            background: "var(--input-bg)",
                                            border: "1px solid var(--input-border)"
                                        }}
                                    />
                                </div>
                            </div>
                            <div>
                                <label style={{ ...S.label, fontSize: 11, fontWeight: 800, color: "var(--text-tertiary)", letterSpacing: 0.6, marginBottom: 8 }}>
                                    Date Received
                                </label>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    style={{
                                        ...S.input,
                                        height: 44,
                                        padding: "10px 14px",
                                        borderRadius: 12,
                                        background: "var(--input-bg)",
                                        border: "1px solid var(--input-border)",
                                        colorScheme: "dark light"
                                    }}
                                />
                            </div>
                        </div>

                        <div>
                            <label style={{ ...S.label, fontSize: 11, fontWeight: 800, color: "var(--text-tertiary)", letterSpacing: 0.6, marginBottom: 8 }}>
                                Income Category
                            </label>
                            <CustomDropdown
                                value={category}
                                onChange={setCategory}
                                options={categoryOptions}
                                allowCustom={true}
                                onAddCustom={handleAddCustomCategory}
                                customActionLabel="+ Add Custom Category"
                                customPlaceholder="New category name..."
                            />
                        </div>

                        {/* Step 1 Action Buttons */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
                            <button
                                type="button"
                                onClick={handleNextToSplit}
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
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 8,
                                    transition: "all 0.2s ease"
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = "translateY(-1px)";
                                    e.currentTarget.style.boxShadow = "0 8px 24px rgba(99, 102, 241, 0.4)";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "translateY(0)";
                                    e.currentTarget.style.boxShadow = "0 6px 20px rgba(99, 102, 241, 0.3)";
                                }}
                            >
                                Next: Split into Buckets <LuArrowRight size={16} />
                            </button>

                            <button
                                type="button"
                                onClick={handleLogWithoutSplit}
                                disabled={loading}
                                style={{
                                    background: "transparent",
                                    border: "1px dashed var(--card-border)",
                                    color: "var(--text-secondary)",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    padding: "10px",
                                    borderRadius: 10,
                                    cursor: loading ? "not-allowed" : "pointer",
                                    transition: "var(--transition-fast)"
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.borderColor = "var(--primary)"; e.currentTarget.style.color = "var(--primary)"; }}
                                onMouseLeave={(e) => { e.currentTarget.style.borderColor = "var(--card-border)"; e.currentTarget.style.color = "var(--text-secondary)"; }}
                            >
                                {loading ? "Logging…" : "Log without Split (General)"}
                            </button>
                        </div>
                    </form>
                )}

                {/* ── STEP 2: INLINE SPLIT ALLOCATION ── */}
                {step === 2 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 18, animation: "fadeIn 0.2s ease" }}>
                        {/* Summary of entry being split */}
                        <div style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            background: "var(--input-bg)",
                            border: "1px solid var(--card-border)",
                            borderRadius: 14,
                            padding: "12px 16px"
                        }}>
                            <div>
                                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text-primary)" }}>{source}</div>
                                <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>{category} • {date}</div>
                            </div>
                            <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: 18, fontWeight: 900, fontFamily: "var(--mono-family)", color: "var(--success)" }}>
                                    {currencySymbol}{numAmount.toLocaleString()}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    style={{
                                        background: "transparent",
                                        border: "none",
                                        color: "var(--primary)",
                                        fontSize: 11,
                                        fontWeight: 700,
                                        cursor: "pointer",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 4,
                                        marginTop: 2,
                                        padding: 0
                                    }}
                                >
                                    <LuArrowLeft size={12} /> Edit Details
                                </button>
                            </div>
                        </div>

                        {/* Split Type Selector Toggle */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <label style={{ ...S.label, margin: 0, fontSize: 11, fontWeight: 800 }}>Split Mode</label>
                            <div className="split-mode-toggle">
                                <button
                                    type="button"
                                    onClick={() => setSplitType("percent")}
                                    className={`split-toggle-btn ${splitType === "percent" ? "active" : ""}`}
                                >
                                    % Percentage
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSplitType("fixed")}
                                    className={`split-toggle-btn ${splitType === "fixed" ? "active" : ""}`}
                                >
                                    {currencySymbol} Fixed Amount
                                </button>
                            </div>
                        </div>

                        {/* Bucket selection chips */}
                        <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                                <label style={{ ...S.label, margin: 0, fontSize: 11 }}>Choose Buckets to Allocate</label>
                                <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>Click chip to toggle</span>
                            </div>
                            <div className="bucket-chips-container">
                                {buckets.map(b => {
                                    const isSelected = activeSplits[b.id] !== undefined;
                                    return (
                                        <button
                                            key={b.id}
                                            type="button"
                                            onClick={() => toggleBucketActive(b.id)}
                                            className={`bucket-chip ${isSelected ? "selected" : ""}`}
                                        >
                                            <LuLayers size={13} style={{ color: isSelected ? "var(--primary)" : "var(--text-tertiary)" }} />
                                            <span>{b.name}</span>
                                            {isSelected && <LuCheck size={13} style={{ color: "var(--primary)" }} />}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Inline "+ New Bucket" form */}
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <input
                                type="text"
                                placeholder="+ Create new bucket (e.g. Rent, Vacation)"
                                value={newInlineBucket}
                                onChange={(e) => setNewInlineBucket(e.target.value)}
                                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleCreateInlineBucket(); } }}
                                style={{
                                    ...S.input,
                                    height: 38,
                                    padding: "8px 12px",
                                    fontSize: 12,
                                    flex: 1
                                }}
                            />
                            <button
                                type="button"
                                onClick={handleCreateInlineBucket}
                                disabled={isCreatingBucket || !newInlineBucket.trim()}
                                style={{
                                    ...S.btn,
                                    padding: "8px 16px",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    background: "rgba(99, 102, 241, 0.12)",
                                    color: "var(--primary)",
                                    border: "1px solid rgba(99, 102, 241, 0.25)",
                                    borderRadius: 10,
                                    height: 38,
                                    cursor: !newInlineBucket.trim() ? "not-allowed" : "pointer",
                                    flexShrink: 0
                                }}
                            >
                                <LuPlus size={14} /> Add
                            </button>
                        </div>

                        {/* Active Split Rows */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 4 }}>
                            {Object.keys(activeSplits).length === 0 ? (
                                <div style={{
                                    textAlign: "center",
                                    padding: "20px 12px",
                                    background: "var(--input-bg)",
                                    border: "1px dashed var(--card-border)",
                                    borderRadius: 14,
                                    color: "var(--text-tertiary)",
                                    fontSize: 12
                                }}>
                                    Select one or more buckets above to start splitting this income.
                                </div>
                            ) : (
                                Object.keys(activeSplits).map((bucketId, idx) => {
                                    const b = buckets.find(x => x.id === bucketId);
                                    const val = activeSplits[bucketId] || "";
                                    const resolved = splitSummary.resolvedMap[bucketId] || 0;
                                    const color = BUCKET_PALETTE[idx % BUCKET_PALETTE.length];

                                    return (
                                        <div key={bucketId} className="split-row-card">
                                            <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1 }}>
                                                <div style={{
                                                    width: 10,
                                                    height: 10,
                                                    borderRadius: "50%",
                                                    background: color,
                                                    flexShrink: 0
                                                }} />
                                                <div style={{ minWidth: 100 }}>
                                                    <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text-primary)" }}>
                                                        {b?.name || "Bucket"}
                                                    </div>
                                                    <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                                        {splitType === "percent"
                                                            ? `${currencySymbol}${Math.round(resolved).toLocaleString()}`
                                                            : `${numAmount > 0 ? ((resolved / numAmount) * 100).toFixed(1) : 0}%`
                                                        }
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Input for bucket allocation */}
                                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                <div style={{ position: "relative", width: 120 }}>
                                                    {splitType === "fixed" && (
                                                        <span style={{
                                                            position: "absolute",
                                                            left: 10,
                                                            top: "50%",
                                                            transform: "translateY(-50%)",
                                                            fontSize: 12,
                                                            fontWeight: 700,
                                                            color: "var(--text-tertiary)",
                                                            pointerEvents: "none"
                                                        }}>
                                                            {currencySymbol}
                                                        </span>
                                                    )}
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step={splitType === "percent" ? "0.5" : "1"}
                                                        placeholder="0"
                                                        value={val}
                                                        onChange={(e) => handleSetSplitValue(bucketId, e.target.value)}
                                                        style={{
                                                            ...S.input,
                                                            height: 38,
                                                            padding: splitType === "fixed" ? "6px 10px 6px 24px" : "6px 26px 6px 10px",
                                                            fontSize: 13,
                                                            fontFamily: "var(--mono-family)",
                                                            textAlign: "right"
                                                        }}
                                                    />
                                                    {splitType === "percent" && (
                                                        <span style={{
                                                            position: "absolute",
                                                            right: 10,
                                                            top: "50%",
                                                            transform: "translateY(-50%)",
                                                            fontSize: 12,
                                                            fontWeight: 700,
                                                            color: "var(--text-tertiary)",
                                                            pointerEvents: "none"
                                                        }}>
                                                            %
                                                        </span>
                                                    )}
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => toggleBucketActive(bucketId)}
                                                    style={{
                                                        background: "rgba(239, 68, 68, 0.08)",
                                                        border: "none",
                                                        color: "var(--danger)",
                                                        width: 32,
                                                        height: 32,
                                                        borderRadius: 8,
                                                        cursor: "pointer",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        transition: "var(--transition-fast)"
                                                    }}
                                                    title="Remove bucket from split"
                                                >
                                                    <LuTrash2 size={13} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Live Remaining Status Indicator */}
                        <div className={`split-status-banner ${
                            splitSummary.isExact ? "split-status-valid" :
                            splitSummary.isOver ? "split-status-error" : "split-status-warning"
                        }`}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                {splitSummary.isExact ? (
                                    <LuCheck size={16} />
                                ) : (
                                    <LuCircleAlert size={16} />
                                )}
                                <span>
                                    {splitSummary.isExact && "100% Fully Allocated"}
                                    {splitSummary.isOver && `Overallocated by ${currencySymbol}${Math.abs(splitSummary.remainingAmount).toLocaleString()}`}
                                    {splitSummary.isUnder && `Remaining to allocate: ${currencySymbol}${splitSummary.remainingAmount.toLocaleString()}`}
                                </span>
                            </div>
                            <span style={{ fontFamily: "var(--mono-family)" }}>
                                {splitType === "percent"
                                    ? `${splitSummary.allocatedPercent.toFixed(1)}% / 100%`
                                    : `${currencySymbol}${splitSummary.allocatedAmount.toLocaleString()} / ${currencySymbol}${numAmount.toLocaleString()}`
                                }
                            </span>
                        </div>

                        {/* Split Action Buttons */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            <button
                                type="button"
                                onClick={() => handleSaveSplit(false)}
                                disabled={loading || !splitSummary.isExact}
                                style={{
                                    ...S.btn,
                                    width: "100%",
                                    background: !splitSummary.isExact ? "var(--input-bg)" : "var(--primary-gradient)",
                                    color: !splitSummary.isExact ? "var(--text-tertiary)" : "#FFFFFF",
                                    fontSize: 15,
                                    fontWeight: 800,
                                    padding: "14px 24px",
                                    borderRadius: 14,
                                    boxShadow: splitSummary.isExact ? "0 6px 20px rgba(99, 102, 241, 0.3)" : "none",
                                    border: !splitSummary.isExact ? "1px solid var(--card-border)" : "none",
                                    cursor: !splitSummary.isExact || loading ? "not-allowed" : "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 8,
                                    transition: "all 0.2s ease"
                                }}
                                onMouseEnter={(e) => {
                                    if (splitSummary.isExact && !loading) {
                                        e.currentTarget.style.transform = "translateY(-1px)";
                                        e.currentTarget.style.boxShadow = "0 8px 24px rgba(99, 102, 241, 0.4)";
                                    }
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = "translateY(0)";
                                    e.currentTarget.style.boxShadow = splitSummary.isExact ? "0 6px 20px rgba(99, 102, 241, 0.3)" : "none";
                                }}
                            >
                                {loading ? "Saving Split…" : "Save Split & Log Income →"}
                            </button>

                            {splitSummary.isUnder && Object.keys(activeSplits).length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => handleSaveSplit(true)}
                                    disabled={loading}
                                    style={{
                                        background: "transparent",
                                        border: "none",
                                        color: "var(--text-secondary)",
                                        fontSize: 12,
                                        fontWeight: 700,
                                        cursor: "pointer",
                                        padding: "6px",
                                        textAlign: "center"
                                    }}
                                >
                                    Save with {currencySymbol}{splitSummary.remainingAmount.toLocaleString()} Unallocated
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => setStep(1)}
                                style={{
                                    background: "transparent",
                                    border: "none",
                                    color: "var(--text-tertiary)",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    padding: "6px",
                                    textAlign: "center"
                                }}
                            >
                                ← Cancel &amp; Back to Details
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* ── CARD: INCOME HISTORY WITH EXPANDABLE SPLIT BREAKDOWN ── */}
            <div style={{ ...S.card, padding: 24, boxShadow: "var(--shadow-sm)" }}>
                <h4 style={{ margin: "0 0 16px", fontWeight: 800, fontSize: 15, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 8, color: "var(--text-primary)" }}>
                    <LuHistory size={18} style={{ color: "var(--primary)" }} /> Income History
                </h4>

                {incomeEntries.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "24px 0", color: "var(--text-tertiary)", fontSize: 14 }}>
                        No income entries logged for this month.
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: 420, overflowY: "auto", paddingRight: 2 }}>
                        {[...incomeEntries]
                            .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                            .map((entry) => {
                                const hasSplits = Array.isArray(entry.splits) && entry.splits.length > 0;
                                const isExpanded = expandedEntries.has(entry.id);

                                return (
                                    <div
                                        key={entry.id}
                                        style={{
                                            display: "flex",
                                            flexDirection: "column",
                                            background: "var(--input-bg)",
                                            border: "1px solid var(--card-border)",
                                            borderRadius: 14,
                                            padding: "14px 16px",
                                            transition: "var(--transition-fast)"
                                        }}
                                    >
                                        {/* Main Row */}
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                                                    <span>{entry.source}</span>
                                                    {hasSplits ? (
                                                        <span style={{
                                                            fontSize: 10,
                                                            fontWeight: 800,
                                                            padding: "2px 6px",
                                                            borderRadius: 6,
                                                            background: "rgba(99, 102, 241, 0.12)",
                                                            color: "var(--primary)",
                                                            border: "1px solid rgba(99, 102, 241, 0.25)"
                                                        }}>
                                                            {entry.splits.length} Buckets
                                                        </span>
                                                    ) : (
                                                        <span style={{
                                                            fontSize: 10,
                                                            fontWeight: 700,
                                                            padding: "2px 6px",
                                                            borderRadius: 6,
                                                            background: "rgba(255, 255, 255, 0.05)",
                                                            color: "var(--text-tertiary)"
                                                        }}>
                                                            Unsplit
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "var(--text-tertiary)", fontWeight: 500 }}>
                                                    <span style={{ color: "var(--primary)", fontWeight: 700 }}>{entry.category}</span>
                                                    <span>•</span>
                                                    <span>{entry.date}</span>
                                                </div>
                                            </div>

                                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                                <span style={{ fontSize: 16, fontWeight: 900, color: "var(--success)", fontFamily: "var(--mono-family)" }}>
                                                    +{currencySymbol}{entry.amount.toLocaleString()}
                                                </span>

                                                {hasSplits && (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleEntryExpand(entry.id)}
                                                        style={{
                                                            background: isExpanded ? "rgba(99, 102, 241, 0.15)" : "transparent",
                                                            border: "1px solid var(--card-border)",
                                                            borderRadius: 8,
                                                            width: 32,
                                                            height: 32,
                                                            display: "flex",
                                                            alignItems: "center",
                                                            justifyContent: "center",
                                                            color: isExpanded ? "var(--primary)" : "var(--text-secondary)",
                                                            cursor: "pointer",
                                                            transition: "var(--transition-fast)"
                                                        }}
                                                        title="Toggle allocation breakdown"
                                                    >
                                                        {isExpanded ? <LuChevronUp size={15} /> : <LuChevronDown size={15} />}
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteEntry(entry.id, entry.source)}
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
                                                    onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.2)"; }}
                                                    onMouseLeave={(e) => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.08)"; }}
                                                    title="Delete entry"
                                                >
                                                    <LuTrash2 size={14} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Multi-color segment progress bar (if splits exist) */}
                                        {hasSplits && (
                                            <div style={{ marginTop: 10 }}>
                                                <div className="split-multi-bar">
                                                    {entry.splits.map((s, sIdx) => {
                                                        const pct = entry.amount > 0 ? (s.resolvedAmount / entry.amount) * 100 : 0;
                                                        return (
                                                            <div
                                                                key={sIdx}
                                                                className="split-segment"
                                                                style={{
                                                                    width: `${pct}%`,
                                                                    background: BUCKET_PALETTE[sIdx % BUCKET_PALETTE.length]
                                                                }}
                                                                title={`${s.bucketName}: ${currencySymbol}${s.resolvedAmount}`}
                                                            />
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}

                                        {/* Expanded Detailed Breakdown */}
                                        {hasSplits && isExpanded && (
                                            <div style={{
                                                marginTop: 12,
                                                paddingTop: 12,
                                                borderTop: "1px solid var(--card-border)",
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: 8,
                                                animation: "fadeIn 0.15s ease"
                                            }}>
                                                <div style={{ fontSize: 11, fontWeight: 800, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5 }}>
                                                    Allocation Breakdown
                                                </div>
                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8 }}>
                                                    {entry.splits.map((s, sIdx) => {
                                                        const color = BUCKET_PALETTE[sIdx % BUCKET_PALETTE.length];
                                                        const pct = entry.amount > 0 ? ((s.resolvedAmount / entry.amount) * 100).toFixed(0) : 0;
                                                        return (
                                                            <div
                                                                key={sIdx}
                                                                style={{
                                                                    background: "var(--card-bg)",
                                                                    border: "1px solid var(--card-border)",
                                                                    borderRadius: 10,
                                                                    padding: "8px 10px",
                                                                    display: "flex",
                                                                    flexDirection: "column",
                                                                    gap: 2
                                                                }}
                                                            >
                                                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
                                                                    <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}>{s.bucketName}</span>
                                                                </div>
                                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 2 }}>
                                                                    <span style={{ fontSize: 13, fontWeight: 800, fontFamily: "var(--mono-family)", color: "var(--text-primary)" }}>
                                                                        {currencySymbol}{s.resolvedAmount.toLocaleString()}
                                                                    </span>
                                                                    <span style={{ fontSize: 10, fontWeight: 700, color: "var(--text-tertiary)" }}>
                                                                        {pct}%
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                    </div>
                )}
            </div>

            {/* ── MODAL: MANAGE BUCKETS ── */}
            {showManageBuckets && (
                <div className="ss-modal-overlay" onClick={() => setShowManageBuckets(false)}>
                    <div className="ss-modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
                        <div className="ss-modal-header">
                            <h3 className="ss-modal-title">
                                <LuLayers style={{ color: "var(--primary)" }} /> Manage Allocation Buckets
                            </h3>
                            <button
                                type="button"
                                className="ss-modal-close"
                                onClick={() => setShowManageBuckets(false)}
                            >
                                <LuX size={16} />
                            </button>
                        </div>

                        <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 16px" }}>
                            Buckets are reusable across all income entries. Rename, reorder, or add custom buckets here.
                        </p>

                        {/* List of buckets */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 260, overflowY: "auto", marginBottom: 18 }}>
                            {buckets.map((b, idx) => (
                                <div
                                    key={b.id}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        padding: "8px 12px",
                                        background: "var(--input-bg)",
                                        border: "1px solid var(--card-border)",
                                        borderRadius: 12
                                    }}
                                >
                                    {editingBucketId === b.id ? (
                                        <div style={{ display: "flex", gap: 6, flex: 1 }}>
                                            <input
                                                type="text"
                                                value={editingBucketName}
                                                onChange={e => setEditingBucketName(e.target.value)}
                                                onKeyDown={e => { if (e.key === "Enter") handleRenameBucket(b.id); }}
                                                autoFocus
                                                style={{ ...S.input, height: 32, padding: "4px 8px", fontSize: 13, flex: 1 }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => handleRenameBucket(b.id)}
                                                style={{ ...S.btn, padding: "0 10px", background: "var(--primary)", color: "#fff", fontSize: 12 }}
                                            >
                                                Save
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditingBucketId(null)}
                                                style={{ ...S.btn, padding: "0 8px", background: "transparent", color: "var(--text-secondary)", fontSize: 12 }}
                                            >
                                                <LuX size={14} />
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                <span style={{
                                                    width: 8, height: 8, borderRadius: "50%",
                                                    background: BUCKET_PALETTE[idx % BUCKET_PALETTE.length]
                                                }} />
                                                <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>{b.name}</span>
                                            </div>

                                            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                                <button
                                                    type="button"
                                                    onClick={() => handleMoveBucket(idx, -1)}
                                                    disabled={idx === 0}
                                                    style={{
                                                        background: "transparent", border: "none",
                                                        color: idx === 0 ? "var(--card-border)" : "var(--text-secondary)",
                                                        cursor: idx === 0 ? "default" : "pointer", padding: 4
                                                    }}
                                                    title="Move Up"
                                                >
                                                    <LuChevronUp size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleMoveBucket(idx, 1)}
                                                    disabled={idx === buckets.length - 1}
                                                    style={{
                                                        background: "transparent", border: "none",
                                                        color: idx === buckets.length - 1 ? "var(--card-border)" : "var(--text-secondary)",
                                                        cursor: idx === buckets.length - 1 ? "default" : "pointer", padding: 4
                                                    }}
                                                    title="Move Down"
                                                >
                                                    <LuChevronDown size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => { setEditingBucketId(b.id); setEditingBucketName(b.name); }}
                                                    style={{
                                                        background: "transparent", border: "none",
                                                        color: "var(--primary)", cursor: "pointer", fontSize: 12, padding: "4px 6px", fontWeight: 700
                                                    }}
                                                >
                                                    Rename
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteBucket(b.id, b.name)}
                                                    style={{
                                                        background: "transparent", border: "none",
                                                        color: "var(--danger)", cursor: "pointer", padding: 4
                                                    }}
                                                    title="Delete bucket"
                                                >
                                                    <LuTrash2 size={13} />
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Add new bucket in manager */}
                        <div style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "1px solid var(--card-border)" }}>
                            <input
                                type="text"
                                placeholder="New bucket name…"
                                value={mgrNewBucketName}
                                onChange={e => setMgrNewBucketName(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") handleAddMgrBucket(); }}
                                style={{ ...S.input, height: 38, padding: "8px 12px", fontSize: 13, flex: 1 }}
                            />
                            <button
                                type="button"
                                onClick={handleAddMgrBucket}
                                disabled={!mgrNewBucketName.trim()}
                                style={{
                                    ...S.btn,
                                    padding: "0 16px",
                                    background: "var(--primary-gradient)",
                                    color: "#FFFFFF",
                                    fontSize: 13,
                                    fontWeight: 700,
                                    borderRadius: 10,
                                    cursor: !mgrNewBucketName.trim() ? "not-allowed" : "pointer"
                                }}
                            >
                                <LuPlus size={14} /> Add
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
