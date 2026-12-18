import { useState, useMemo } from "react";
import { MONTHS, CURRENT_MONTH, CURRENT_YEAR } from "../utils/constants";
import { toLocalDateString } from "../utils/formatters";
import { S } from "../styles/shared.jsx";
import CustomDropdown from "./CustomDropdown";
import { LuCoins, LuX, LuPlus, LuCircleAlert } from "react-icons/lu";

function AddMoneyModalContent({
    onClose,
    month,
    year,
    currencySymbol,
    sourceOptions,
    onAddMoney,
    showToast
}) {
    const defaultDate = month === CURRENT_MONTH && year === CURRENT_YEAR
        ? toLocalDateString(new Date())
        : `${year}-${String(month + 1).padStart(2, "0")}-01`;

    const [selectedSource, setSelectedSource] = useState(sourceOptions[0] || "Parents");
    const [isCustomSource, setIsCustomSource] = useState(false);
    const [customSourceName, setCustomSourceName] = useState("");
    const [amount, setAmount] = useState("");
    const [date, setDate] = useState(defaultDate);
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const dropdownOptions = [
        ...sourceOptions.map(s => ({ value: s, label: s })),
        { value: "__add_new__", label: "+ Add New Source" }
    ];

    const handleSourceChange = (val) => {
        setError("");
        if (val === "__add_new__") {
            setIsCustomSource(true);
            setSelectedSource("__add_new__");
        } else {
            setIsCustomSource(false);
            setSelectedSource(val);
        }
    };

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        setError("");

        const finalSource = isCustomSource ? customSourceName.trim() : selectedSource.trim();
        if (!finalSource) {
            setError("Please select or enter a source name.");
            return;
        }

        const numAmount = Number(amount);
        if (!amount || isNaN(numAmount) || numAmount <= 0) {
            setError("Please enter a valid amount greater than zero.");
            return;
        }

        if (!date) {
            setError("Please select a date.");
            return;
        }

        try {
            setIsSubmitting(true);
            await onAddMoney({
                source: finalSource,
                amount: numAmount,
                date,
                category: finalSource
            });
            if (showToast) {
                showToast(`Added ${currencySymbol}${numAmount.toLocaleString()} from ${finalSource}!`, "success");
            }
            onClose();
        } catch (err) {
            console.error("Failed to add money:", err);
            setError(err.message || "Failed to add money. Please try again.");
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="ss-modal-overlay"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label="Add Money Modal"
            style={{ alignItems: "center", justifyContent: "center", padding: 20 }}
        >
            <div
                className="ss-modal-panel"
                onClick={(e) => e.stopPropagation()}
                style={{
                    maxWidth: 420,
                    width: "100%",
                    borderRadius: 20,
                    padding: "24px 26px"
                }}
            >
                {/* ── Modal Header ── */}
                <div className="ss-modal-header" style={{ marginBottom: 20, paddingBottom: 14 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{
                            width: 38,
                            height: 38,
                            borderRadius: 12,
                            background: "rgba(99, 102, 241, 0.12)",
                            border: "1px solid rgba(99, 102, 241, 0.25)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "var(--primary)",
                            flexShrink: 0
                        }}>
                            <LuCoins size={20} />
                        </div>
                        <div>
                            <h3 className="ss-modal-title" style={{ margin: 0, fontSize: 17, fontWeight: 900 }}>
                                Add Money
                            </h3>
                            <p style={{ margin: "2px 0 0", fontSize: 11, color: "var(--text-secondary)" }}>
                                Log received income for <strong>{MONTHS[month]} {year}</strong>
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

                {/* ── Error Banner ── */}
                {error && (
                    <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "10px 14px",
                        background: "rgba(239, 68, 68, 0.08)",
                        border: "1px solid rgba(239, 68, 68, 0.25)",
                        borderRadius: 10,
                        color: "var(--danger)",
                        fontSize: 12,
                        fontWeight: 600,
                        marginBottom: 16
                    }}>
                        <LuCircleAlert size={16} style={{ flexShrink: 0 }} />
                        <span>{error}</span>
                    </div>
                )}

                {/* ── Form Body ── */}
                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {/* Source Field */}
                    <div>
                        <label style={{ ...S.label, fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>
                            Source
                        </label>
                        <CustomDropdown
                            value={isCustomSource ? "__add_new__" : selectedSource}
                            options={dropdownOptions}
                            onChange={handleSourceChange}
                        />

                        {/* Inline Custom Source Input when "+ Add New Source" is selected */}
                        {isCustomSource && (
                            <div style={{ marginTop: 10 }}>
                                <input
                                    type="text"
                                    placeholder="Enter source name (e.g. Scholarship, Part-time)…"
                                    value={customSourceName}
                                    onChange={(e) => {
                                        setCustomSourceName(e.target.value);
                                        if (error) setError("");
                                    }}
                                    autoFocus
                                    style={{
                                        ...S.input,
                                        padding: "10px 14px",
                                        borderColor: error && !customSourceName.trim() ? "var(--danger)" : "var(--card-border)"
                                    }}
                                />
                            </div>
                        )}
                    </div>

                    {/* Amount Field */}
                    <div>
                        <label style={{ ...S.label, fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>
                            Amount
                        </label>
                        <div style={{ position: "relative" }}>
                            <span style={{
                                position: "absolute",
                                left: 14,
                                top: "50%",
                                transform: "translateY(-50%)",
                                color: "var(--text-tertiary)",
                                fontSize: 16,
                                fontWeight: 800,
                                pointerEvents: "none"
                            }}>
                                {currencySymbol}
                            </span>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                placeholder="0.00"
                                value={amount}
                                onChange={(e) => {
                                    setAmount(e.target.value);
                                    if (error) setError("");
                                }}
                                style={{
                                    ...S.input,
                                    paddingLeft: 34,
                                    fontSize: 16,
                                    fontWeight: 800,
                                    fontFamily: "var(--mono-family)",
                                    borderColor: error && (!amount || Number(amount) <= 0) ? "var(--danger)" : "var(--card-border)"
                                }}
                            />
                        </div>
                    </div>

                    {/* Date Field */}
                    <div>
                        <label style={{ ...S.label, fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>
                            Date
                        </label>
                        <div style={{ position: "relative" }}>
                            <input
                                type="date"
                                value={date}
                                onChange={(e) => {
                                    setDate(e.target.value);
                                    if (error) setError("");
                                }}
                                style={{
                                    ...S.input,
                                    padding: "10px 14px",
                                    fontSize: 13,
                                    fontWeight: 600,
                                    colorScheme: "light dark"
                                }}
                            />
                        </div>
                    </div>

                    {/* ── Action Buttons ── */}
                    <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            style={{
                                ...S.btn,
                                flex: 1,
                                background: "var(--input-bg)",
                                border: "1px solid var(--card-border)",
                                color: "var(--text-primary)",
                                padding: "12px 18px",
                                fontSize: 13,
                                fontWeight: 700,
                                borderRadius: 12
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            style={{
                                ...S.btn,
                                flex: 1.4,
                                background: "var(--primary-gradient)",
                                color: "#FFFFFF",
                                padding: "12px 20px",
                                fontSize: 13,
                                fontWeight: 800,
                                borderRadius: 12,
                                border: "none",
                                boxShadow: "0 4px 14px rgba(99, 102, 241, 0.3)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 6,
                                cursor: isSubmitting ? "not-allowed" : "pointer",
                                opacity: isSubmitting ? 0.7 : 1
                            }}
                        >
                            <LuPlus size={16} />
                            <span>{isSubmitting ? "Adding…" : "Add Money"}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function AddMoneyModal({
    isOpen,
    onClose,
    targetMonth,
    targetYear,
    currencySymbol = "₹",
    existingSources = [],
    onAddMoney,
    showToast
}) {
    const month = targetMonth ?? CURRENT_MONTH;
    const year = targetYear ?? CURRENT_YEAR;

    const sourceOptions = useMemo(() => {
        const unique = [];
        const seen = new Set();

        (existingSources || []).forEach(src => {
            const trimmed = (src || "").trim();
            if (trimmed && !seen.has(trimmed.toLowerCase())) {
                seen.add(trimmed.toLowerCase());
                unique.push(trimmed);
            }
        });

        if (unique.length === 0) {
            unique.push("Parents", "Salary", "Earnings");
        }

        return unique;
    }, [existingSources]);

    if (!isOpen) return null;

    return (
        <AddMoneyModalContent
            key={`${month}-${year}`}
            onClose={onClose}
            month={month}
            year={year}
            currencySymbol={currencySymbol}
            sourceOptions={sourceOptions}
            onAddMoney={onAddMoney}
            showToast={showToast}
        />
    );
}
