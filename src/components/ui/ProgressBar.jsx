/**
 * ProgressBar — Reusable horizontal progress bar.
 *
 * Standard variant: single solid fill.
 * Budget variant (`variant="budget"`): Three-zone fill (green/orange/red)
 *   with an optional daily target line marker.
 *
 * Props:
 *  value      {number}   0-100 percentage
 *  colorVar   {string}   CSS variable for fill (standard variant)
 *  height     {number?}  Bar height px (default 8)
 *  trackBg    {string?}  Track color
 *  style      {object?}  Extra wrapper styles
 *  variant    {"standard"|"budget"}
 *  dailyTargetPct {number?} 0-100 for the target line marker (budget variant)
 */
export default function ProgressBar({
    value,
    colorVar = "var(--primary)",
    height = 8,
    trackBg = "var(--input-bg)",
    style = {},
    variant = "standard",
    dailyTargetPct
}) {
    const clamped = Math.max(0, Math.min(100, value));

    if (variant === "budget") {
        // Three zone widths (as % of full bar)
        const greenZone = 70;
        const orangeZone = 20;   // 70-90
        const redZone = 10;      // 90-100

        // How much of each zone is filled
        const greenFill = Math.min(clamped, greenZone);
        const orangeFill = Math.max(0, Math.min(clamped - greenZone, orangeZone));
        const redFill = Math.max(0, Math.min(clamped - 90, redZone));

        return (
            <div style={{ position: "relative", ...style }}>
                {/* Track */}
                <div style={{
                    display: "flex", height, borderRadius: 99,
                    overflow: "hidden", background: trackBg
                }}>
                    <div style={{ width: `${greenZone}%`, background: "rgba(5,150,105,0.15)", position: "relative" }}>
                        <div style={{ height: "100%", width: `${(greenFill / greenZone) * 100}%`, background: "#059669", transition: "width 0.5s ease", borderRadius: "99px 0 0 99px" }} />
                    </div>
                    <div style={{ width: `${orangeZone}%`, background: "rgba(249,115,22,0.15)", position: "relative" }}>
                        <div style={{ height: "100%", width: `${(orangeFill / orangeZone) * 100}%`, background: "#F97316", transition: "width 0.5s ease" }} />
                    </div>
                    <div style={{ width: `${redZone}%`, background: "rgba(239,68,68,0.15)", position: "relative" }}>
                        <div style={{ height: "100%", width: `${(redFill / redZone) * 100}%`, background: "#EF4444", transition: "width 0.5s ease", borderRadius: "0 99px 99px 0" }} />
                    </div>
                </div>

                {/* Zone dividers */}
                <div style={{ position: "absolute", top: 0, left: "70%", width: 1, height: "100%", background: "var(--card-bg)", opacity: 0.8 }} />
                <div style={{ position: "absolute", top: 0, left: "90%", width: 1, height: "100%", background: "var(--card-bg)", opacity: 0.8 }} />

                {/* Daily target marker */}
                {dailyTargetPct !== undefined && dailyTargetPct > 0 && dailyTargetPct <= 100 && (
                    <div style={{
                        position: "absolute", top: -3, bottom: -3,
                        left: `${dailyTargetPct}%`,
                        width: 2, background: "#A855F7",
                        borderRadius: 2,
                        boxShadow: "0 0 6px rgba(168, 85, 247, 0.6)"
                    }}>
                        <div style={{
                            position: "absolute", top: -18, left: "50%", transform: "translateX(-50%)",
                            background: "#A855F7", color: "#fff",
                            fontSize: 8, fontWeight: 800, padding: "1px 4px", borderRadius: 3,
                            whiteSpace: "nowrap"
                        }}>
                            Target
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // Standard single-color bar
    return (
        <div style={{
            background: trackBg,
            borderRadius: 99, height, overflow: "hidden",
            ...style
        }}>
            <div style={{
                height: "100%",
                width: `${clamped}%`,
                background: colorVar,
                borderRadius: 99,
                transition: "width 0.4s ease"
            }} />
        </div>
    );
}
