import { useState, useMemo } from "react";
import { S } from "../styles/shared.jsx";
import { TRANSACTION_TYPES, PAYMENT_METHODS } from "../utils/constants";
import { getCurrencySymbol, toLocalDateString } from "../utils/formatters";
import {
    findPotentialDuplicateTransaction,
    generateStableId,
    isEssentialTransaction,
    mergeCategoryDefinitions,
} from "../utils/financeCalculations";
import CustomDropdown from "./CustomDropdown";
import CategoryIcon from "./CategoryIcon";
import {
    LuPlus,
    LuCreditCard,
    LuX,
    LuPaperclip,
    LuArrowLeftRight,
    LuPencil,
    LuTrash2,
} from "react-icons/lu";

const CURRENCY_OPTIONS = ["INR", "USD", "EUR", "GBP"];
const MAX_ATTACHMENT_BYTES = 160 * 1024; // 160 KB cap for safe Firestore storage

function getInitialCategoryForType(type, activeExpenseCats, activeIncomeCats, existingCategory) {
    const isInc = type === "income" || type === "interest" || type === "dividend";
    const pool = isInc ? activeIncomeCats : activeExpenseCats;
    if (existingCategory && pool[existingCategory]) return existingCategory;
    if (type === "savings_contribution") return pool.Savings ? "Savings" : (Object.keys(pool)[0] || "Others");
    if (type === "transfer" || type === "debt_repayment") return pool["Financial charges"] ? "Financial charges" : (Object.keys(pool)[0] || "Others");
    if (type === "interest") return pool.Interest ? "Interest" : (Object.keys(pool)[0] || "Others");
    if (type === "dividend") return pool.Dividends ? "Dividends" : (Object.keys(pool)[0] || "Others");
    return Object.keys(pool)[0] || "Others";
}

function TransactionModalContent({
    customCategories,
    onSubmitTransaction,
    onClose,
    showToast,
    askConfirm,
    creditCards = [],
    financialAccounts = [],
    existingTransactions = [],
    defaultCurrency = "INR",
    currencySymbol = "₹",
    editingTransaction = null,
    initialType = "expense",
    initialAccountId = "",
}) {
    const isEdit = Boolean(editingTransaction?.id);
    const activeExpenseCats = useMemo(
        () => mergeCategoryDefinitions(customCategories, { type: "expense", includeInactive: false }),
        [customCategories]
    );
    const allExpenseCats = useMemo(
        () => mergeCategoryDefinitions(customCategories, { type: "expense", includeInactive: true }),
        [customCategories]
    );
    const activeIncomeCats = useMemo(
        () => mergeCategoryDefinitions(customCategories, { type: "income", includeInactive: false }),
        [customCategories]
    );
    const allIncomeCats = useMemo(
        () => mergeCategoryDefinitions(customCategories, { type: "income", includeInactive: true }),
        [customCategories]
    );

    const startType = editingTransaction?.type || initialType || "expense";
    const startIsIncome = startType === "income" || startType === "interest" || startType === "dividend";

    const [txType, setTxType] = useState(startType);
    const [amt, setAmt] = useState(() => (editingTransaction ? String(editingTransaction.amount || "") : ""));
    const [currency, setCurrency] = useState(() => editingTransaction?.currency || defaultCurrency || "INR");
    const [name, setName] = useState(() => editingTransaction?.name || editingTransaction?.source || "");
    const [cat, setCat] = useState(() => {
        if (editingTransaction?.category) return editingTransaction.category;
        return getInitialCategoryForType(startType, activeExpenseCats, activeIncomeCats);
    });
    const [sub, setSub] = useState(() => {
        if (editingTransaction?.subCategory) return editingTransaction.subCategory;
        const pool = startIsIncome ? activeIncomeCats : activeExpenseCats;
        const initCat = getInitialCategoryForType(startType, activeExpenseCats, activeIncomeCats);
        return pool[initCat]?.subs?.[0] || "";
    });
    const [note, setNote] = useState(() => editingTransaction?.note || "");
    const [date, setDate] = useState(() => editingTransaction?.date || toLocalDateString(new Date()));
    const [addingNew, setAddingNew] = useState(false);
    const [newSub, setNewSub] = useState("");
    const [paymentMethod, setPaymentMethod] = useState(() => editingTransaction?.paymentMethod || "");
    const [selectedCardId, setSelectedCardId] = useState(() => editingTransaction?.cardId || "");
    const [accountId, setAccountId] = useState(() => editingTransaction?.accountId || initialAccountId || "");
    const [toAccountId, setToAccountId] = useState(() => editingTransaction?.toAccountId || "");
    const [essential, setEssential] = useState(() => {
        if (typeof editingTransaction?.essential === "boolean") return editingTransaction.essential;
        const initCat = editingTransaction?.category || getInitialCategoryForType(startType, activeExpenseCats, activeIncomeCats);
        return Boolean(allExpenseCats[initCat]?.essential);
    });
    const [attachment, setAttachment] = useState(() => editingTransaction?.attachment || null);

    const isIncomeType = txType === "income" || txType === "interest" || txType === "dividend";
    const needsDestination = txType === "transfer" || txType === "debt_repayment" || txType === "savings_contribution" || txType === "investment_contribution";

    // Build category map (preserve historical/deactivated category if currently editing it)
    const catsMap = useMemo(() => {
        const active = isIncomeType ? { ...activeIncomeCats } : { ...activeExpenseCats };
        const all = isIncomeType ? allIncomeCats : allExpenseCats;
        if (cat && !active[cat] && all[cat]) {
            active[cat] = all[cat];
        } else if (cat && !active[cat]) {
            active[cat] = { icon: "💳", color: "#64748b", subs: [], isActive: true };
        }
        return active;
    }, [isIncomeType, activeIncomeCats, activeExpenseCats, allIncomeCats, allExpenseCats, cat]);

    const catKeys = Object.keys(catsMap);
    const subs = catsMap[cat]?.subs || [];
    const catColor = catsMap[cat]?.color || "#6366F1";

    const activeCards = (creditCards || []).filter(c => c.status !== "frozen" && c.status !== "deleted");
    const activeAccounts = (financialAccounts || []).filter(a => a.status !== "closed");
    const activeCurrencySymbol = getCurrencySymbol(currency) || currencySymbol;

    const handleTypeChange = (nextType) => {
        setTxType(nextType);
        const nextCat = getInitialCategoryForType(nextType, activeExpenseCats, activeIncomeCats);
        setCat(nextCat);
        const nextIsInc = nextType === "income" || nextType === "interest" || nextType === "dividend";
        const pool = nextIsInc ? activeIncomeCats : activeExpenseCats;
        setSub(pool[nextCat]?.subs?.[0] || "");
        setAddingNew(false);
        setEssential(Boolean(pool[nextCat]?.essential));
        if (nextIsInc || nextType === "transfer") {
            setPaymentMethod("");
            setSelectedCardId("");
        }
    };

    const handleCategoryChange = (val) => {
        setCat(val);
        const newSubs = catsMap[val]?.subs || [];
        setSub(newSubs[0] || "");
        setAddingNew(false);
        setEssential(isEssentialTransaction({ category: val }, allExpenseCats));
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > MAX_ATTACHMENT_BYTES) {
            if (showToast) showToast("Attachment must be under 160 KB to keep cloud sync fast.", "warning");
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setAttachment({
                name: file.name,
                mimeType: file.type || "application/octet-stream",
                size: file.size,
                dataUrl: String(reader.result || ""),
            });
        };
        reader.readAsDataURL(file);
    };

    const buildCandidatePayload = () => {
        const finalSub = addingNew ? newSub.trim() : sub;
        const srcAccount = activeAccounts.find(a => a.id === accountId) || financialAccounts.find(a => a.id === accountId);
        const dstAccount = activeAccounts.find(a => a.id === toAccountId) || financialAccounts.find(a => a.id === toAccountId);
        const defaultName =
            txType === "transfer" && srcAccount && dstAccount
                ? `${srcAccount.name} → ${dstAccount.name}`
                : finalSub || cat || txType;

        const txName = name.trim() || defaultName;
        return {
            ...(editingTransaction || {}),
            txId: editingTransaction?.txId || generateStableId("tx"),
            type: txType,
            amount: Number(amt),
            currency,
            name: txName,
            source: txName,
            category: cat,
            subCategory: finalSub,
            note: note.trim(),
            date,
            isNewSub: addingNew && newSub.trim() !== "" && !isIncomeType,
            paymentMethod: paymentMethod || (srcAccount?.type === "upi_wallet" ? "UPI" : srcAccount?.type === "cash" ? "Cash" : ""),
            cardId: paymentMethod === "Credit Card" ? selectedCardId : null,
            merchantName: paymentMethod === "Credit Card" && selectedCardId ? txName : "",
            accountId: srcAccount?.id || "",
            accountName: srcAccount?.name || "",
            toAccountId: needsDestination ? (dstAccount?.id || "") : "",
            toAccountName: needsDestination ? (dstAccount?.name || "") : "",
            essential: !isIncomeType && txType !== "transfer" ? Boolean(essential) : undefined,
            attachment: attachment || null,
        };
    };

    const submit = async () => {
        if (!amt || Number(amt) <= 0) {
            showToast("Enter a valid amount greater than zero.", "warning");
            return;
        }
        if (!date) {
            showToast("Select a transaction date.", "warning");
            return;
        }
        if (txType === "transfer") {
            if (activeAccounts.length >= 2 && (!accountId || !toAccountId)) {
                showToast("Select both Source and Destination accounts for a transfer.", "warning");
                return;
            }
            if (accountId && toAccountId && accountId === toAccountId) {
                showToast("Source and destination accounts cannot be identical.", "warning");
                return;
            }
        }
        if (paymentMethod === "Credit Card" && !selectedCardId) {
            showToast("Please select which credit card was used.", "warning");
            return;
        }

        const payload = buildCandidatePayload();

        const performSave = async () => {
            await onSubmitTransaction(payload, editingTransaction);
            onClose();
        };

        if (!isEdit && existingTransactions.length > 0) {
            const dup = findPotentialDuplicateTransaction(payload, existingTransactions);
            if (dup && askConfirm) {
                askConfirm(
                    `A similar ${dup.type} transaction (${activeCurrencySymbol}${Number(dup.amount).toLocaleString()} on ${dup.date}) already exists ("${dup.name || dup.category}"). Save anyway?`,
                    performSave,
                    { title: "Possible Duplicate Transaction", confirmText: "Save Anyway" }
                );
                return;
            }
        }

        await performSave();
    };

    return (
        <div
            className="ss-modal-overlay"
            onClick={onClose}
            style={{ alignItems: "flex-start", padding: "32px 16px", overflowY: "auto" }}
        >
            <div
                className="ss-modal-panel"
                onClick={e => e.stopPropagation()}
                style={{ width: "100%", maxWidth: 540, overflow: "visible" }}
            >
                <div className="ss-modal-header" style={{ marginBottom: 18 }}>
                    <h3 className="ss-modal-title">
                        {isEdit ? <LuPencil style={{ color: "var(--primary)" }} /> : (txType === "transfer" ? <LuArrowLeftRight style={{ color: "var(--primary)" }} /> : <LuPlus style={{ color: "var(--primary)" }} />)}
                        {isEdit ? "Edit Transaction" : "Add Transaction"}
                    </h3>
                    <button type="button" onClick={onClose} className="ss-modal-close" aria-label="Close modal">
                        <LuX size={16} />
                    </button>
                </div>

                {/* Transaction Type Pills */}
                <label style={S.label}>Transaction Type</label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
                    {TRANSACTION_TYPES.map((t) => {
                        const selected = txType === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => handleTypeChange(t.id)}
                                style={{
                                    padding: "6px 11px",
                                    borderRadius: 9,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    fontFamily: "inherit",
                                    border: selected ? `2px solid ${t.color}` : "1px solid var(--card-border)",
                                    background: selected ? "var(--accent-glow)" : "var(--input-bg)",
                                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                                }}
                            >
                                {t.label}
                            </button>
                        );
                    })}
                </div>

                {/* Amount + Currency + Date */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 100px 140px", gap: 10, marginBottom: 16 }}>
                    <div>
                        <label style={S.label}>Amount</label>
                        <div style={{ position: "relative" }}>
                            <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 15, fontWeight: 700 }}>{activeCurrencySymbol}</span>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="0"
                                value={amt}
                                onChange={e => setAmt(e.target.value)}
                                style={{ ...S.input, paddingLeft: 30, fontSize: 16, fontFamily: "var(--mono-family)" }}
                            />
                        </div>
                    </div>
                    <div>
                        <label style={S.label}>Currency</label>
                        <CustomDropdown
                            value={currency}
                            options={CURRENCY_OPTIONS}
                            onChange={setCurrency}
                        />
                    </div>
                    <div>
                        <label style={S.label}>Date</label>
                        <input
                            type="date"
                            value={date}
                            onChange={e => setDate(e.target.value)}
                            style={S.input}
                        />
                    </div>
                </div>

                <label style={S.label}>Description</label>
                <input
                    type="text"
                    placeholder={txType === "transfer" ? "e.g. Monthly wallet top-up" : isIncomeType ? "e.g. Salary, FD Interest, Dividend" : "e.g. Lunch, Groceries, Fuel"}
                    value={name}
                    onChange={e => setName(e.target.value)}
                    style={{ ...S.input, marginBottom: 16 }}
                />

                {/* Accounts Selection */}
                {activeAccounts.length > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: needsDestination ? "1fr 1fr" : "1fr", gap: 10, marginBottom: 16 }}>
                        <div>
                            <label style={S.label}>
                                {txType === "transfer" ? "From Account" : isIncomeType || txType === "refund" ? "Receiving Account" : "Account"}
                            </label>
                            <CustomDropdown
                                value={accountId}
                                options={[
                                    { value: "", label: "Unassigned" },
                                    ...activeAccounts.map(a => ({ value: a.id, label: a.name })),
                                ]}
                                onChange={setAccountId}
                            />
                        </div>
                        {needsDestination && (
                            <div>
                                <label style={S.label}>
                                    {txType === "debt_repayment" ? "Target Liability / Account" : "To Account"}
                                </label>
                                <CustomDropdown
                                    value={toAccountId}
                                    options={[
                                        { value: "", label: "Select account..." },
                                        ...activeAccounts.map(a => ({ value: a.id, label: a.name })),
                                    ]}
                                    onChange={setToAccountId}
                                />
                            </div>
                        )}
                    </div>
                )}

                {/* Category & Subcategory */}
                {txType !== "transfer" && (
                    <>
                        <label style={S.label}>Category</label>
                        <div style={{ marginBottom: 14 }}>
                            <CustomDropdown
                                value={cat}
                                options={catKeys.map(c => ({
                                    value: c,
                                    label: c,
                                    icon: catsMap[c]?.icon ? <CategoryIcon icon={catsMap[c].icon} size={15} /> : null,
                                }))}
                                onChange={handleCategoryChange}
                            />
                        </div>

                        <label style={S.label}>Sub-Category</label>
                        {!addingNew ? (
                            <div style={{ display: "flex", gap: 8, marginBottom: 14, alignItems: "center" }}>
                                <div style={{ flex: 1 }}>
                                    <CustomDropdown
                                        value={sub}
                                        options={subs.length > 0 ? subs : ["General"]}
                                        onChange={val => setSub(val)}
                                    />
                                </div>
                                {!isIncomeType && (
                                    <button
                                        type="button"
                                        onClick={() => setAddingNew(true)}
                                        style={{ ...S.btn, background: "rgba(99,102,241,0.12)", color: "var(--primary)", border: "1px solid rgba(99,102,241,0.25)", padding: "10px 14px", fontSize: 12, height: 42 }}
                                    >
                                        + New
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                                <input type="text" placeholder={`New ${cat} sub-category…`} value={newSub} onChange={e => setNewSub(e.target.value)} style={{ ...S.input, flex: 1 }} />
                                <button type="button" onClick={() => setAddingNew(false)} style={{ ...S.btn, background: "var(--input-bg)", color: "var(--text-secondary)", border: "1px solid var(--card-border)", padding: "10px 14px", fontSize: 12 }}>Back</button>
                            </div>
                        )}
                    </>
                )}

                {/* Essential vs Non-Essential Toggle */}
                {!isIncomeType && txType !== "transfer" && txType !== "savings_contribution" && txType !== "investment_contribution" && (
                    <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, cursor: "pointer", fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}>
                        <input
                            type="checkbox"
                            checked={essential}
                            onChange={e => setEssential(e.target.checked)}
                        />
                        Essential expense (Counts toward "Needs" in budget analysis)
                    </label>
                )}

                <label style={S.label}>Notes (optional)</label>
                <input
                    type="text"
                    placeholder="Additional details, invoice ref, or remarks..."
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    style={{ ...S.input, marginBottom: 14 }}
                />

                {/* Payment Method */}
                <label style={S.label}>Payment Method (optional)</label>
                <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
                    {PAYMENT_METHODS
                        .filter(m => m !== "Credit Card" || (!isIncomeType && txType !== "transfer" && activeCards.length > 0))
                        .map(m => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => { setPaymentMethod(paymentMethod === m ? "" : m); setSelectedCardId(""); }}
                                style={{
                                    display: "flex", alignItems: "center", gap: 5,
                                    padding: "6px 11px", borderRadius: 9, cursor: "pointer", fontFamily: "inherit",
                                    fontSize: 11, fontWeight: 700,
                                    border: paymentMethod === m ? "2px solid var(--primary)" : "1px solid var(--card-border)",
                                    background: paymentMethod === m ? "rgba(99,102,241,0.14)" : "var(--input-bg)",
                                    color: paymentMethod === m ? "var(--primary)" : "var(--text-secondary)",
                                }}
                            >
                                {m === "Credit Card" && <LuCreditCard size={12} />}
                                {m}
                            </button>
                        ))
                    }
                </div>

                {paymentMethod === "Credit Card" && activeCards.length > 0 && (
                    <div style={{ marginBottom: 16 }}>
                        <label style={S.label}>Which Card?</label>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {activeCards.map(card => (
                                <button
                                    key={card.id}
                                    type="button"
                                    onClick={() => setSelectedCardId(card.id)}
                                    style={{
                                        display: "flex", alignItems: "center", gap: 10,
                                        padding: "9px 12px", borderRadius: 10, cursor: "pointer", fontFamily: "inherit",
                                        textAlign: "left", width: "100%",
                                        border: selectedCardId === card.id ? `2px solid ${card.cardColor || "var(--primary)"}` : "1px solid var(--card-border)",
                                        background: selectedCardId === card.id ? `${card.cardColor || "#6366F1"}22` : "var(--input-bg)",
                                    }}
                                >
                                    <div style={{ width: 10, height: 10, borderRadius: 3, background: card.cardColor || "#6366F1", flexShrink: 0 }} />
                                    <div>
                                        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}>
                                            {card.bankName} — {card.cardName}
                                        </div>
                                        <div style={{ fontSize: 10, color: "var(--text-tertiary)" }}>
                                            •••• {card.last4} · Outstanding: {currencySymbol}{(card.outstandingBalance || 0).toLocaleString()}
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Receipt Attachment */}
                <div style={{ marginBottom: 18 }}>
                    <label style={S.label}>Receipt Attachment (optional, max 160 KB)</label>
                    {!attachment ? (
                        <label style={{
                            display: "inline-flex", alignItems: "center", gap: 8,
                            padding: "8px 12px", borderRadius: 10, cursor: "pointer",
                            background: "var(--input-bg)", border: "1px dashed var(--card-border)",
                            fontSize: 12, fontWeight: 600, color: "var(--text-secondary)",
                        }}>
                            <LuPaperclip size={14} /> Attach receipt image / PDF
                            <input
                                type="file"
                                accept="image/*,.pdf,.txt"
                                onChange={handleFileSelect}
                                style={{ display: "none" }}
                            />
                        </label>
                    ) : (
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", fontSize: 12 }}>
                            <span style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                <LuPaperclip size={13} /> {attachment.name}
                            </span>
                            <button type="button" onClick={() => setAttachment(null)} style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", display: "inline-flex", alignItems: "center" }} aria-label="Remove attachment">
                                <LuTrash2 size={13} />
                            </button>
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    onClick={submit}
                    style={{
                        ...S.btn,
                        width: "100%",
                        background: `linear-gradient(135deg,${catColor},${catColor}cc)`,
                        color: "#FFFFFF",
                        fontSize: 14,
                        padding: "13px",
                    }}
                >
                    {isEdit ? "Save Changes" : "Add Transaction →"}
                </button>
            </div>
        </div>
    );
}

export default function AddExpenseModal(props) {
    const key = `${props.editingTransaction?.id || "new"}-${props.initialType || "expense"}-${props.initialAccountId || ""}`;
    return (
        <TransactionModalContent
            key={key}
            {...props}
            onSubmitTransaction={async (payload, orig) => {
                if (orig && props.onEdit) {
                    return await props.onEdit(payload, orig);
                }
                if (props.onAdd) {
                    return await props.onAdd(payload);
                }
                return null;
            }}
        />
    );
}
