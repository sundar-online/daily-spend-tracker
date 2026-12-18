import { useState } from "react";
import { LuPlus, LuTrash2 } from "react-icons/lu";
import { S } from "../styles/shared.jsx";

export default function IncomeSources({
    sources = [],
    onAdd,
    onDelete,
    readOnly = false,
    currencySymbol = "₹"
}) {
    const [newSrc, setNewSrc] = useState("");
    const [newAmt, setNewAmt] = useState("");

    const handleAdd = () => {
        const name = newSrc.trim();
        const amtVal = newAmt.trim();
        if (!name || !amtVal || Number(amtVal) <= 0) return;

        if (onAdd) {
            onAdd({ name, amount: Number(amtVal) });
        }
        setNewSrc("");
        setNewAmt("");
    };

    if (readOnly) {
        return (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {sources.length === 0 ? (
                    <div style={{ textAlign: "center", color: "var(--text-tertiary)", fontSize: 13, padding: "16px 0" }}>
                        No expected income sources defined.
                    </div>
                ) : (
                    sources.map((src, i) => (
                        <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                            <span>{src.name}</span>
                            <span style={{ fontWeight: 700, fontFamily: "var(--mono-family)" }}>
                                {currencySymbol}{src.amount.toLocaleString()}
                            </span>
                        </div>
                    ))
                )}
            </div>
        );
    }

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* List */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 180, overflowY: "auto", paddingRight: 4 }}>
                {sources.map((src, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ flex: 1.2, fontSize: 13, fontWeight: 600, padding: "8px 12px", background: "var(--input-bg)", borderRadius: 10, border: "1px solid var(--card-border)" }}>
                            {src.name}
                        </span>
                        <div style={{ position: "relative", flex: 0.8 }}>
                            <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "rgba(240,236,228,0.4)", fontSize: 12 }}>{currencySymbol}</span>
                            <span style={{ display: "block", fontSize: 13, fontWeight: 700, fontFamily: "var(--mono-family)", padding: "8px 12px 8px 22px", background: "var(--input-bg)", borderRadius: 10, border: "1px solid var(--card-border)" }}>
                                {src.amount.toLocaleString()}
                            </span>
                        </div>
                        <button
                            onClick={() => onDelete(i)}
                            style={{
                                display: "flex", alignItems: "center", justifyContent: "center",
                                width: 38, height: 38, borderRadius: 10, border: "1px solid rgba(248,113,113,0.2)",
                                background: "rgba(248,113,113,0.07)", color: "#f87171", cursor: "pointer", transition: "all 0.15s ease"
                            }}
                        >
                            <LuTrash2 size={14} />
                        </button>
                    </div>
                ))}
            </div>

            {/* Inline Add Form */}
            <div style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                <input
                    type="text"
                    placeholder="e.g. Freelance, Stipend"
                    value={newSrc}
                    onChange={e => setNewSrc(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") handleAdd(); }}
                    style={{ ...S.input, flex: 1.2, height: 38, padding: "8px 12px" }}
                />
                <div style={{ position: "relative", flex: 0.8 }}>
                    <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "rgba(240,236,228,0.4)", fontSize: 12 }}>{currencySymbol}</span>
                    <input
                        type="number"
                        placeholder="Amount"
                        value={newAmt}
                        onChange={e => setNewAmt(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") handleAdd(); }}
                        style={{ ...S.input, flex: 1, height: 38, padding: "8px 12px 8px 22px" }}
                    />
                </div>
                <button
                    onClick={handleAdd}
                    style={{
                        ...S.btn, display: "flex", alignItems: "center", gap: 6,
                        background: "rgba(249,115,22,0.12)", color: "#f97316",
                        border: "1px solid rgba(249,115,22,0.25)", padding: "0 14px",
                        height: 38, fontWeight: 800, fontSize: 12, whiteSpace: "nowrap"
                    }}
                >
                    <LuPlus size={14} /> Add
                </button>
            </div>
        </div>
    );
}
