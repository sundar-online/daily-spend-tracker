import { LuSettings, LuLogOut, LuWallet, LuBell, LuPalette, LuPencil, LuCheck, LuX, LuShield, LuTrash2 } from "react-icons/lu";
import SectionHeading from "../ui/SectionHeading";
import CustomDropdown from "../CustomDropdown";
import Toggle from "../ui/Toggle";

export default function SettingsView({
    username, darkMode, setDarkMode,
    currency, setCurrency,
    notificationsEnabled, setNotificationsEnabled,
    accounts, isEditingBalances, setIsEditingBalances,
    tempBalances, setTempBalances, onSaveBalances,
    onLogout, onClearAllData, askConfirm,
    currencySymbol = "₹",
    showToast,
}) {
    const handleEditBalances = () => {
        // Sync temp state from latest saved accounts before entering edit mode
        setTempBalances({
            Slice: accounts?.Slice ?? 0,
            Cash: accounts?.Cash ?? 0,
            Bank: accounts?.Bank ?? 0,
        });
        setIsEditingBalances(true);
    };

    const handleSaveBalances = () => {
        // Basic validation: no negative values
        const hasNegative = Object.values(tempBalances).some(v => Number(v) < 0);
        if (hasNegative) {
            if (showToast) showToast("Account balances cannot be negative.", "warning");
            return;
        }
        onSaveBalances();
    };

    const handleCancelBalances = () => {
        // Reset temp state back to last-saved values so stale edits don't persist
        setTempBalances({
            Slice: accounts?.Slice ?? 0,
            Cash: accounts?.Cash ?? 0,
            Bank: accounts?.Bank ?? 0,
        });
        setIsEditingBalances(false);
    };

    const displayName = username?.split("@")[0] || "User";
    const initial = displayName.slice(0, 1).toUpperCase();

    const accountFields = [
        { key: "Bank",  label: "Bank",  color: "var(--primary)" },
        { key: "Cash",  label: "Cash",  color: "var(--success)" },
        { key: "Slice", label: "Slice", color: "var(--warning)" },
    ];

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 680 }}>
            <SectionHeading icon={<LuSettings size={22} />}>
                Preferences &amp; Settings
            </SectionHeading>

            {/* ── Profile Card ── */}
            <div className="ss-card">
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    {/* Avatar */}
                    <div style={{
                        width: 56, height: 56, borderRadius: "var(--radius-lg)",
                        background: "var(--primary-gradient)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        color: "#FFFFFF", fontSize: 24, fontWeight: 900,
                        fontFamily: "var(--heading-family)",
                        boxShadow: "0 4px 20px rgba(99, 102, 241, 0.30)",
                        flexShrink: 0,
                    }}>
                        {initial}
                    </div>

                    {/* Info */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)", lineHeight: 1.2 }}>
                            {displayName}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {username}
                        </div>
                    </div>

                    {/* Shield badge */}
                    <div style={{
                        display: "flex", alignItems: "center", gap: 5,
                        background: "rgba(16,185,129,0.10)", border: "1px solid rgba(16,185,129,0.20)",
                        borderRadius: 8, padding: "4px 10px",
                        color: "var(--success)", fontSize: 11, fontWeight: 700,
                        flexShrink: 0,
                    }}>
                        <LuShield size={12} /> Secured
                    </div>
                </div>
            </div>

            {/* ── Appearance ── */}
            <div className="ss-card">
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: 10, background: "rgba(99,102,241,0.10)", color: "var(--primary)", flexShrink: 0 }}>
                        <LuPalette size={16} />
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Appearance</span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <Toggle
                        checked={darkMode}
                        onChange={setDarkMode}
                        label="Dark Interface Theme"
                        description="Reduce screen glare in low-light environments"
                    />
                    <hr className="ss-divider" style={{ margin: "4px 0" }} />
                    <div className="form-group">
                        <label className="ss-label">Currency Preference</label>
                        <CustomDropdown
                            value={currency}
                            onChange={v => {
                                setCurrency(v);
                                localStorage.setItem("spendsmart_currency", v);
                            }}
                            options={[
                                { value: "INR", label: "INR (₹) — Indian Rupee" },
                                { value: "USD", label: "USD ($) — US Dollar" },
                                { value: "EUR", label: "EUR (€) — Euro" },
                                { value: "GBP", label: "GBP (£) — British Pound" },
                            ]}
                        />
                    </div>
                </div>
            </div>

            {/* ── Account Balances ── */}
            <div className="ss-card">
                {/* Card header row */}
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: 10, background: "rgba(99,102,241,0.10)", color: "var(--primary)", flexShrink: 0 }}>
                        <LuWallet size={16} />
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)", flex: 1 }}>Savings Balances</span>

                    {/* Action buttons */}
                    <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                        {isEditingBalances ? (
                            <>
                                <button
                                    onClick={handleCancelBalances}
                                    className="ss-btn ss-btn-secondary ss-btn-sm ph-btn"
                                    style={{ display: "flex", alignItems: "center", gap: 4 }}
                                >
                                    <LuX size={12} /> Cancel
                                </button>
                                <button
                                    onClick={handleSaveBalances}
                                    className="ss-btn ss-btn-primary ss-btn-sm ph-btn"
                                    style={{ display: "flex", alignItems: "center", gap: 4 }}
                                >
                                    <LuCheck size={12} /> Save
                                </button>
                            </>
                        ) : (
                            <button
                                onClick={handleEditBalances}
                                className="ss-btn ss-btn-secondary ss-btn-sm ph-btn"
                                style={{ display: "flex", alignItems: "center", gap: 4 }}
                            >
                                <LuPencil size={12} /> Edit
                            </button>
                        )}
                    </div>
                </div>

                {/* Balance cells */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                    {accountFields.map(({ key, label, color }) => (
                        <div key={key} style={{
                            background: "var(--input-bg)", padding: "14px 16px",
                            borderRadius: "var(--radius-md)",
                            border: isEditingBalances ? "1px solid var(--primary)" : "1px solid var(--card-border)",
                            display: "flex", flexDirection: "column", gap: 8,
                            transition: "border-color 0.2s ease",
                        }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <div style={{ width: 6, height: 6, borderRadius: "50%", background: color, flexShrink: 0 }} />
                                <span className="ss-label" style={{ fontSize: 10 }}>{label}</span>
                            </div>
                            {isEditingBalances ? (
                                <input
                                    type="number"
                                    min="0"
                                    value={tempBalances[key] ?? 0}
                                    onChange={e => setTempBalances(p => ({ ...p, [key]: Number(e.target.value) }))}
                                    className="ss-input"
                                    style={{ padding: "6px 10px", fontSize: 14, fontFamily: "var(--mono-family)", fontWeight: 700 }}
                                />
                            ) : (
                                <span style={{ fontSize: 16, fontWeight: 800, fontFamily: "var(--mono-family)", color: "var(--text-primary)" }}>
                                    {currencySymbol}{(accounts?.[key] ?? 0).toLocaleString()}
                                </span>
                            )}
                        </div>
                    ))}
                </div>

                {isEditingBalances && (
                    <div style={{ marginTop: 12, fontSize: 11, color: "var(--text-tertiary)", display: "flex", alignItems: "center", gap: 6 }}>
                        <LuWallet size={11} />
                        Enter balances across your accounts. Changes save immediately on clicking Save.
                    </div>
                )}
            </div>

            {/* ── Notifications ── */}
            <div className="ss-card">
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: 10, background: "rgba(99,102,241,0.10)", color: "var(--primary)", flexShrink: 0 }}>
                        <LuBell size={16} />
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Notifications</span>
                </div>
                <Toggle
                    checked={notificationsEnabled}
                    onChange={val => {
                        setNotificationsEnabled(val);
                        localStorage.setItem("spendsmart_notifications", String(val));
                    }}
                    label="Push Notifications"
                    description="Receive alerts for budget warnings and goals"
                />
            </div>

            {/* ── Account actions ── */}
            <div className="ss-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-secondary)" }}>SpendSmart v3.0</div>
                        <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 3 }}>Your data is private &amp; stored securely</div>
                    </div>
                    <button
                        type="button"
                        onClick={() => askConfirm("Log out from SpendSmart?", onLogout, {
                            title: "Log Out",
                            confirmText: "Log Out",
                            isDestructive: false,
                        })}
                        className="ss-btn ss-btn-danger ph-btn"
                        style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", fontSize: 13, flexShrink: 0 }}
                    >
                        <LuLogOut size={14} /> Log Out
                    </button>
                </div>
            </div>

            {/* ── Danger Zone ── */}
            {onClearAllData && (
                <div className="ss-card" style={{ border: "1px solid rgba(239,68,68,0.25)", background: "rgba(239,68,68,0.03)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 10, background: "rgba(239,68,68,0.10)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--danger)", flexShrink: 0 }}>
                            <LuTrash2 size={16} />
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--heading-family)", color: "var(--danger)" }}>Danger Zone</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>Clear All Data</div>
                            <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 3, lineHeight: 1.5 }}>Permanently deletes all your data. Cannot be undone.</div>
                        </div>
                        <button
                            type="button"
                            onClick={() => askConfirm(
                                "This will permanently delete ALL your data — expenses, budgets, income, notes, goals, credit cards, and settings. This cannot be undone.",
                                onClearAllData,
                                { title: "Clear All Data", confirmText: "Yes, Delete Everything", cancelText: "Cancel", isDestructive: true }
                            )}
                            className="ss-btn ss-btn-danger ph-btn"
                            style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", fontSize: 12, fontWeight: 700, flexShrink: 0 }}
                        >
                            <LuTrash2 size={13} /> Clear All Data
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
