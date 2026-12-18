/* eslint-disable react-refresh/only-export-components */
// ── Shared Inline Styles ─────────────────────────────────────────────────────

export const S = {
    app: { minHeight: "100vh", background: "var(--bg-primary)", fontFamily: "var(--font-family)", color: "var(--text-primary)" },
    card: { background: "var(--card-bg)", border: "1px solid var(--card-border)", borderRadius: 20, padding: 24, backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)" },
    input: { width: "100%", padding: "12px 16px", background: "var(--input-bg)", border: "1px solid var(--input-border)", borderRadius: 12, color: "var(--text-primary)", fontFamily: "inherit", fontSize: 14, outline: "none", boxSizing: "border-box", transition: "all 0.2s ease" },
    select: { width: "100%", padding: "12px 16px", background: "var(--card-bg)", border: "1px solid var(--card-border)", borderRadius: 12, color: "var(--text-primary)", fontFamily: "inherit", fontSize: 14, outline: "none", boxSizing: "border-box", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", transition: "all 0.2s ease" },
    label: { fontSize: 11, fontWeight: 700, letterSpacing: 1, color: "var(--text-tertiary)", textTransform: "uppercase", marginBottom: 6, display: "block" },
    btn: { padding: "12px 24px", border: "none", borderRadius: 12, fontFamily: "inherit", fontWeight: 700, fontSize: 14, cursor: "pointer", transition: "all 0.2s ease" },
    pill: (active, color) => ({ padding: "7px 16px", borderRadius: 20, border: `1px solid ${active ? color : "var(--card-border)"}`, background: active ? color + "22" : "transparent", color: active ? color : "var(--text-secondary)", fontFamily: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "all .15s" }),
};

// ── Google Fonts Link ────────────────────────────────────────────────────────
export const FontLink = () => (
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Outfit:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet" />
);

// ── Theme-Aware Tooltip System ───────────────────────────────────────────────
/**
 * Returns a glassmorphism tooltip style object matching the active app theme.
 *
 * @param {boolean} isDark
 * @param {object}  [extra]
 */
export function getTooltipStyle(isDark = true, extra = {}) {
    const base = {
        borderRadius: 12,
        padding: "12px 16px",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        fontSize: 13,
        minWidth: 160,
        pointerEvents: "none",
        fontFamily: "Inter, Outfit, system-ui, sans-serif",
    };

    if (isDark) {
        return {
            ...base,
            background: "rgba(10, 12, 17, 0.90)",
            border: "1px solid rgba(255, 255, 255, 0.10)",
            boxShadow: "0 8px 32px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255,255,255,0.04)",
            color: "#F8FAFC",
            ...extra,
        };
    }

    return {
        ...base,
        background: "rgba(255, 255, 255, 0.92)",
        border: "1px solid rgba(15, 23, 42, 0.08)",
        boxShadow: "0 8px 28px rgba(168, 85, 247, 0.12), 0 2px 8px rgba(0,0,0,0.06)",
        color: "#1E293B",
        ...extra,
    };
}

/**
 * Returns the active theme state and matching tooltip style from the DOM attribute.
 */
export function useThemeTooltip() {
    const isDark = typeof document !== "undefined"
        ? document.documentElement.getAttribute("data-theme") !== "light"
        : true;
    return { isDark, tooltipStyle: getTooltipStyle(isDark) };
}

export function useGlassTooltip() {
    const { isDark } = useThemeTooltip();
    return getTooltipStyle(isDark, { padding: "10px 14px", minWidth: "unset" });
}

export const GLASS_TOOLTIP = getTooltipStyle(true, { padding: "10px 14px", minWidth: "unset" });

