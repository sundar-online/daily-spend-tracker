import { LuTrendingUp, LuTrendingDown } from "react-icons/lu";

/**
 * StatCard — Premium financial summary card with modern analytics layout.
 */
export default function StatCard({
    label, value, symbol = "₹", icon,
    accentColor = "var(--primary)", sub,
    showSign = false,
    compLabel, compValue, invertColor = false,
    hidePctChange = false
}) {
    const isNegative = value < 0;
    const absVal = Math.abs(Math.round(value));
    const sign = showSign
        ? (isNegative ? "-" : "+")
        : (isNegative ? "-" : "");

    return (
        <div
            className="ph"
            style={{
                position: "relative",
                background: "var(--card-bg)",
                border: "1px solid var(--card-border)",
                borderRadius: 20,
                padding: "22px 20px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 12,
                boxShadow: "var(--shadow-sm)",
                minHeight: 128,
                boxSizing: "border-box",
                transition: "transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.25s ease, border-color 0.25s ease",
                "--ph-glow": accentColor + "20"
            }}
        >
            {/* Top row: Label & Icon */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "var(--text-secondary)",
                    letterSpacing: "0.2px"
                }}>
                    {label}
                </span>
                {icon && (
                    <div style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        background: accentColor + "12",
                        color: accentColor,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0
                    }}>
                        {icon}
                    </div>
                )}
            </div>

            {/* Middle row: Value & Pill Badge */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <span style={{
                    fontSize: 26,
                    fontWeight: 800,
                    color: isNegative && label === "Net Balance" ? "var(--danger)" : "var(--text-primary)",
                    fontFamily: "var(--heading-family)",
                    letterSpacing: "-0.5px"
                }}>
                    {sign}{symbol}{absVal.toLocaleString()}
                </span>

                {!hidePctChange && compValue !== undefined && (
                    (() => {
                        const isZero = compValue === 0;
                        const isPos = compValue > 0;
                        const labelText = isZero ? "0%" : `${Math.abs(compValue).toFixed(1)}%`;
                        const BadgeIcon = isPos ? LuTrendingUp : LuTrendingDown;
                        
                        let bg = "rgba(148, 163, 184, 0.1)";
                        let color = "var(--text-secondary)";
                        
                        if (!isZero) {
                            const isGood = invertColor ? !isPos : isPos;
                            if (isGood) {
                                bg = "rgba(16, 185, 129, 0.12)";
                                color = "var(--success)";
                            } else {
                                bg = "rgba(239, 68, 68, 0.12)";
                                color = "var(--danger)";
                            }
                        }
                        
                        return (
                            <span style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "4px 8px",
                                borderRadius: 8,
                                fontSize: 11,
                                fontWeight: 700,
                                background: bg,
                                color: color
                            }}>
                                <BadgeIcon size={12} />
                                {labelText}
                            </span>
                        );
                    })()
                )}
            </div>

            {/* Bottom row: Comparison Subtext */}
            <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                {compLabel || sub || "vs. last period"}
            </div>
        </div>
    );
}
