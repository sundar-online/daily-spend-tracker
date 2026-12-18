import { LuX } from "react-icons/lu";
import NotesPanel from "../NotesPanel";

/**
 * NotesDrawer — Slide-out panel for Notes & Savings Goals.
 */
export default function NotesDrawer({
    open, onClose,
    notes, onSave, showToast, askConfirm,
    savingsGoals, onSaveSavingsGoal, onContributeToGoal, onDeleteSavingsGoal,
    currencySymbol = "₹"
}) {
    if (!open) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                className="quick-actions-overlay"
                style={{ zIndex: 250 }}
                onClick={onClose}
            />

            {/* Slide-in panel */}
            <div style={{
                position: "fixed", top: 0, bottom: 0, right: 0,
                width: "100%", maxWidth: 380,
                background: "var(--bg-secondary)",
                borderLeft: "1px solid var(--card-border)",
                boxShadow: "0 0 40px rgba(0,0,0,0.35)",
                backdropFilter: "blur(25px)", WebkitBackdropFilter: "blur(25px)",
                zIndex: 260, padding: 24,
                display: "flex", flexDirection: "column", gap: 20,
                overflowY: "auto",
                animation: "slideInLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards"
            }}>
                <style>{`
                    @keyframes slideInLeft {
                        from { transform: translateX(100%); }
                        to   { transform: translateX(0); }
                    }
                `}</style>

                {/* Header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h4 style={{ margin: 0, fontWeight: 800, fontSize: 16, fontFamily: "var(--heading-family)", color: "var(--text-primary)" }}>
                        Notes &amp; Savings Goals
                    </h4>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close drawer"
                        className="ss-modal-close"
                    >
                        <LuX size={18} />
                    </button>
                </div>

                <NotesPanel
                    notes={notes}
                    onSaveNotes={onSave}
                    showToast={showToast}
                    askConfirm={askConfirm}
                    savingsGoals={savingsGoals}
                    onSaveSavingsGoal={onSaveSavingsGoal}
                    onContributeToGoal={onContributeToGoal}
                    onDeleteSavingsGoal={onDeleteSavingsGoal}
                    currencySymbol={currencySymbol}
                    insideDrawer={true}
                />
            </div>
        </>
    );
}
