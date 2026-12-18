import { S } from "../../styles/shared.jsx";

/**
 * ChartCard — Card wrapper for Recharts chart sections.
 */
export default function ChartCard({ title, icon, height = 260, children, style = {}, action }) {
    return (
        <div
            className="ph"
            style={{
                ...S.card,
                padding: 20,
                boxShadow: "var(--shadow-sm)",
                ...style
            }}
        >
            <div style={{
                display: "flex", justifyContent: "space-between",
                alignItems: "center", marginBottom: 16
            }}>
                <h4 style={{
                    margin: 0,
                    fontWeight: 800,
                    fontSize: 13,
                    fontFamily: "var(--heading-family)",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    color: "var(--text-secondary)"
                }}>
                    {icon && (
                        <span style={{ color: "var(--fin-expense)", display: "flex", alignItems: "center" }}>
                            {icon}
                        </span>
                    )}
                    {title}
                </h4>
                {action}
            </div>
            <div style={{ width: "100%", height, position: "relative" }}>
                {children}
            </div>
        </div>
    );
}
