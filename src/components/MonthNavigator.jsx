import { MONTHS, CURRENT_MONTH, CURRENT_YEAR } from "../utils/constants";

export default function MonthNavigator({
    viewMonth,
    viewYear,
    onPrev,
    onNext,
    isCurrentMonth,
    isPastMonth,
    onMonthChange
}) {
    const isCurrent = isCurrentMonth !== undefined
        ? isCurrentMonth
        : (viewYear === CURRENT_YEAR && viewMonth === CURRENT_MONTH);

    const isPast = isPastMonth !== undefined
        ? isPastMonth
        : (viewYear < CURRENT_YEAR || (viewYear === CURRENT_YEAR && viewMonth < CURRENT_MONTH));

    const handlePrev = () => {
        if (onPrev) {
            onPrev();
        } else if (onMonthChange) {
            if (viewMonth === 0) {
                onMonthChange(11, viewYear - 1);
            } else {
                onMonthChange(viewMonth - 1, viewYear);
            }
        }
    };

    const handleNext = () => {
        if (isCurrent) return;
        if (onNext) {
            onNext();
        } else if (onMonthChange) {
            if (viewMonth === 11) {
                onMonthChange(0, viewYear + 1);
            } else {
                onMonthChange(viewMonth + 1, viewYear);
            }
        }
    };

    return (
        <div 
            className="month-navigator-container"
            style={{
                display: "flex",
                alignItems: "center",
                gap: 0,
                background: "var(--card-bg)",
                borderRadius: 14,
                padding: "4px 4px",
                border: "1px solid var(--card-border)",
                boxShadow: "var(--shadow-sm)",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)"
            }}
        >
            <button
                type="button"
                className="month-nav-btn"
                onClick={handlePrev}
                title="Previous month"
                aria-label="Previous month"
                style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    border: "none",
                    background: "transparent",
                    color: "var(--text-primary)",
                    fontSize: 16,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all .15s ease",
                    fontFamily: "inherit",
                    opacity: 1
                }}
                onMouseEnter={e => {
                    e.currentTarget.style.background = "var(--input-bg)";
                    e.currentTarget.style.color = "var(--primary)";
                }}
                onMouseLeave={e => {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.color = "var(--text-primary)";
                }}
            >
                ◀
            </button>

            <div style={{ minWidth: 160, textAlign: "center", padding: "0 8px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                    <span style={{ fontWeight: 800, fontSize: 15, color: "var(--text-primary)" }}>
                        {MONTHS[viewMonth]}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: 13, color: "var(--text-secondary)", fontFamily: "var(--mono-family)" }}>
                        {viewYear}
                    </span>
                    {isCurrent && (
                        <span style={{
                            fontSize: 10,
                            fontWeight: 800,
                            letterSpacing: 0.8,
                            padding: "2px 8px",
                            borderRadius: 20,
                            background: "rgba(99, 102, 241, 0.12)",
                            color: "var(--primary)",
                            border: "1px solid rgba(99, 102, 241, 0.25)"
                        }}>
                            NOW
                        </span>
                    )}
                    {isPast && !isCurrent && (
                        <span style={{
                            fontSize: 10,
                            fontWeight: 800,
                            letterSpacing: 0.8,
                            padding: "2px 8px",
                            borderRadius: 20,
                            background: "rgba(59, 130, 246, 0.12)",
                            color: "#3b82f6",
                            border: "1px solid rgba(59, 130, 246, 0.25)"
                        }}>
                            PAST
                        </span>
                    )}
                </div>
            </div>

            <button
                type="button"
                className="month-nav-btn"
                onClick={handleNext}
                disabled={isCurrent}
                title={isCurrent ? "Already at current month" : "Next month"}
                aria-label="Next month"
                style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    border: "none",
                    background: "transparent",
                    color: isCurrent ? "var(--text-tertiary)" : "var(--text-primary)",
                    fontSize: 16,
                    fontWeight: 700,
                    cursor: isCurrent ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all .15s ease",
                    fontFamily: "inherit",
                    opacity: isCurrent ? 0.25 : 1
                }}
                onMouseEnter={e => {
                    if (!isCurrent) {
                        e.currentTarget.style.background = "var(--input-bg)";
                        e.currentTarget.style.color = "var(--primary)";
                    }
                }}
                onMouseLeave={e => {
                    if (!isCurrent) {
                        e.currentTarget.style.background = "transparent";
                        e.currentTarget.style.color = "var(--text-primary)";
                    }
                }}
            >
                ▶
            </button>
        </div>
    );
}
