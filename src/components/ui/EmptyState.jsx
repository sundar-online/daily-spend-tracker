/**
 * EmptyState — Centered "no data" placeholder with optional rich content.
 *
 * Props (rich mode):
 *  icon        {ReactNode?}  Icon element displayed in a glow badge
 *  title       {string?}     Bold heading text
 *  description {string?}     Secondary body text
 *  action      {object?}     { label: string, onClick: () => void }
 *
 * Props (legacy mode — backward compatible):
 *  message     {string?}     Simple text to display (default "No data available.")
 *  height      {string?}     Container height (default "100%")
 */
export default function EmptyState({
    // Rich props
    icon, title, description, action,
    // Legacy props
    message = "No data available.",
    height = "100%",
}) {
    const isRich = Boolean(icon || title || description || action);

    if (!isRich) {
        return (
            <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height,
                color: "var(--text-tertiary)",
                fontSize: 13,
                fontWeight: 500,
            }}>
                {message}
            </div>
        );
    }

    return (
        <div style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height,
            textAlign: "center",
            padding: "32px 24px",
            gap: 14,
        }}>
            {icon && (
                <div style={{
                    width: 60,
                    height: 60,
                    borderRadius: "var(--radius-lg)",
                    background: "rgba(168,85,247,0.08)",
                    border: "1px solid rgba(168,85,247,0.12)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "var(--primary)",
                    boxShadow: "0 0 24px rgba(168,85,247,0.12)",
                    marginBottom: 4,
                }}>
                    {icon}
                </div>
            )}

            {title && (
                <div style={{
                    fontSize: 15,
                    fontWeight: 800,
                    color: "var(--text-primary)",
                    fontFamily: "var(--heading-family)",
                    letterSpacing: -0.2,
                }}>
                    {title}
                </div>
            )}

            {description && (
                <div style={{
                    fontSize: 13,
                    fontWeight: 500,
                    color: "var(--text-tertiary)",
                    maxWidth: 260,
                    lineHeight: 1.6,
                }}>
                    {description}
                </div>
            )}

            {action && (
                typeof action === "object" && "label" in action && typeof action.onClick === "function" ? (
                    <button
                        onClick={action.onClick}
                        className="ss-btn ss-btn-primary ph-btn"
                        style={{ marginTop: 4, padding: "9px 20px", fontSize: 13 }}
                    >
                        {action.label}
                    </button>
                ) : action
            )}
        </div>
    );
}
