import { useState } from "react";
import { LuHistory, LuPlus, LuTrash2, LuDollarSign, LuCalendar } from "react-icons/lu";
import { S } from "../styles/shared.jsx";
import CustomDropdown from "./CustomDropdown";

const INCOME_CATEGORIES = [
    { value: "Salary", label: "Salary" },
    { value: "Freelance", label: "Freelance" },
    { value: "Investment", label: "Investment" },
    { value: "Gifts", label: "Gifts" },
    { value: "Refunds", label: "Refunds" },
    { value: "Other", label: "Other" }
];

export default function IncomeEntriesPanel({
    incomeEntries = [],
    onAdd,
    onDelete,
    showToast,
    askConfirm
}) {
    const [source, setSource] = useState("");
    const [amount, setAmount] = useState("");
    const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
    const [category, setCategory] = useState("Salary");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!source.trim()) {
            if (showToast) showToast("Income source description is required.", "warning");
            return;
        }
        if (!amount || Number(amount) <= 0) {
            if (showToast) showToast("Please enter a valid positive amount.", "warning");
            return;
        }

        setLoading(true);
        try {
            await onAdd({
                source: source.trim(),
                amount: Number(amount),
                date,
                category
            });
            setSource("");
            setAmount("");
            setDate(new Date().toISOString().split("T")[0]);
            setCategory("Salary");
        } catch (err) {
            console.error("Failed to add income entry:", err);
            if (showToast) showToast("Failed to add income entry.", "error");
        }
        setLoading(false);
    };

    const handleDelete = (id, desc) => {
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
            {/* Form Card */}
            <div style={S.card}>
                <h4 style={{ margin: "0 0 16px", fontWeight: 800, fontSize: 15, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 8 }}>
                    <LuPlus size={18} style={{ color: "var(--primary)" }} /> Add Income Received
                </h4>
                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div>
                        <label style={S.label}>Source / Description</label>
                        <input
                            type="text"
                            value={source}
                            onChange={(e) => setSource(e.target.value)}
                            placeholder="e.g. June Monthly Salary"
                            style={S.input}
                        />
                    </div>
                    
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                        <div>
                            <label style={S.label}>Amount</label>
                            <input
                                type="number"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                placeholder="Amount in ₹"
                                style={S.input}
                            />
                        </div>
                        <div>
                            <label style={S.label}>Date Received</label>
                            <input
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                style={S.input}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={S.label}>Income Category</label>
                        <CustomDropdown
                            value={category}
                            onChange={setCategory}
                            options={INCOME_CATEGORIES}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-primary"
                        style={{
                            ...S.btn,
                            width: "100%",
                            background: loading ? "rgba(99, 102, 241, 0.5)" : "var(--primary-gradient)",
                            color: "#FFFFFF",
                            padding: "12px",
                            fontWeight: 700,
                            boxShadow: "0 4px 12px rgba(99, 102, 241, 0.15)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 8,
                            opacity: loading ? 0.7 : 1
                        }}
                    >
                        {loading ? "Adding..." : "Log Income"}
                    </button>
                </form>
            </div>

            {/* History List Card */}
            <div style={S.card}>
                <h4 style={{ margin: "0 0 16px", fontWeight: 800, fontSize: 15, fontFamily: "var(--heading-family)", display: "flex", alignItems: "center", gap: 8 }}>
                    <LuHistory size={18} style={{ color: "var(--primary)" }} /> Income History
                </h4>
                
                {incomeEntries.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "24px 0", color: "var(--text-tertiary)", fontSize: 14 }}>
                        No income entries logged for this month.
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: 300, overflowY: "auto" }}>
                        {incomeEntries.map((entry) => (
                            <div 
                                key={entry.id} 
                                style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    background: "var(--input-bg)",
                                    border: "1px solid var(--card-border)",
                                    borderRadius: 12,
                                    padding: "12px 14px",
                                    transition: "all 0.2s ease"
                                }}
                            >
                                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                    <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>{entry.source}</div>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "var(--text-tertiary)", fontWeight: 500 }}>
                                        <span style={{ color: "var(--primary)", fontWeight: 700 }}>{entry.category}</span>
                                        <span>•</span>
                                        <span>{entry.date}</span>
                                    </div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                    <span style={{ fontSize: 15, fontWeight: 800, color: "var(--success)", fontFamily: "var(--mono-family)" }}>
                                        +₹{entry.amount.toLocaleString()}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(entry.id, entry.source)}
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
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
