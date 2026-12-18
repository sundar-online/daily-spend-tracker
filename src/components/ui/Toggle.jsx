export default function Toggle({ checked, onChange, label, description }) {
    return (
        <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", width: "100%" }}>
            <div style={{ display: "flex", flexDirection: "column", textAlign: "left", userSelect: "none" }}>
                {label && <span style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>{label}</span>}
                {description && <span style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>{description}</span>}
            </div>
            <div style={{ position: "relative", width: 44, height: 24, flexShrink: 0 }}>
                <input
                    type="checkbox"
                    checked={checked}
                    onChange={e => onChange(e.target.checked)}
                    style={{ opacity: 0, width: 0, height: 0 }}
                />
                <span style={{
                    position: "absolute", cursor: "pointer", inset: 0,
                    backgroundColor: checked ? "var(--primary)" : "rgba(255,255,255,0.08)",
                    borderRadius: 34, border: "1px solid var(--card-border)",
                    transition: "all 0.3s ease",
                    boxShadow: checked ? "0 0 12px rgba(168, 85, 247, 0.3)" : "none"
                }}>
                    <span style={{
                        position: "absolute", content: '""', height: 16, width: 16,
                        left: checked ? 24 : 3, bottom: 3,
                        backgroundColor: "#FFFFFF", borderRadius: "50%",
                        transition: "all 0.3s ease",
                        boxShadow: "0 2px 4px rgba(0,0,0,0.3)"
                    }} />
                </span>
            </div>
        </label>
    );
}
