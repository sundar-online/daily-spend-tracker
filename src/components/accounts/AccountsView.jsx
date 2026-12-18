import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import {
    LuLandmark,
    LuPlus,
    LuPencil,
    LuTrash2,
    LuHistory,
    LuScale,
    LuArrowLeftRight,
    LuX,
    LuCircleCheck,
    LuBanknote,
} from "react-icons/lu";
import { S } from "../../styles/shared.jsx";
import { ACCOUNT_TYPES } from "../../utils/constants";
import { getCurrencySymbol, toLocalDateString } from "../../utils/formatters";
import SectionHeading from "../ui/SectionHeading";
import StatCard from "../ui/StatCard";
import EmptyState from "../ui/EmptyState";
import CustomDropdown from "../CustomDropdown";
import CategoryIcon from "../CategoryIcon";

const TYPE_INFO = Object.fromEntries(ACCOUNT_TYPES.map((t) => [t.id, t]));
const STATUS_BADGE = {
    active: { label: "Active", bg: "rgba(16,185,129,0.12)", color: "var(--success)" },
    inactive: { label: "Inactive", bg: "rgba(245,158,11,0.12)", color: "var(--warning)" },
    closed: { label: "Closed", bg: "rgba(100,116,139,0.15)", color: "var(--text-tertiary)" },
};

function AccountFormModal({ editingAccount, defaultCurrency, onSave, onClose, showToast }) {
    const [name, setName] = useState(() => editingAccount?.name || "");
    const [type, setType] = useState(() => editingAccount?.type || "savings");
    const [openingBalance, setOpeningBalance] = useState(() =>
        editingAccount ? String(editingAccount.openingBalance ?? 0) : "0"
    );
    const [currency, setCurrency] = useState(() => editingAccount?.currency || defaultCurrency || "INR");
    const [status, setStatus] = useState(() => editingAccount?.status || "active");
    const [institution, setInstitution] = useState(() => editingAccount?.institution || "");
    const [notes, setNotes] = useState(() => editingAccount?.notes || "");
    const [saving, setSaving] = useState(false);

    const handleSubmit = async () => {
        if (!name.trim()) {
            if (showToast) showToast("Account name is required.", "warning");
            return;
        }
        const bal = Number(openingBalance);
        if (Number.isNaN(bal)) {
            if (showToast) showToast("Enter a valid numeric opening balance.", "warning");
            return;
        }
        setSaving(true);
        await onSave({
            ...(editingAccount?.id ? { id: editingAccount.id } : {}),
            name: name.trim(),
            type,
            openingBalance: bal,
            currency,
            status,
            institution: institution.trim(),
            notes: notes.trim(),
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
            <div className="ss-modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 460, width: "100%", overflow: "visible" }}>
                <div className="ss-modal-header" style={{ marginBottom: 18 }}>
                    <h3 className="ss-modal-title">
                        <LuLandmark style={{ color: "var(--primary)" }} />
                        {editingAccount ? "Edit Account" : "Add Financial Account"}
                    </h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <label style={S.label}>Account Name</label>
                <input
                    type="text"
                    placeholder="e.g. HDFC Savings, SBI Current, Cash Wallet"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    style={{ ...S.input, marginBottom: 14 }}
                />

                <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>Account Type</label>
                        <CustomDropdown
                            value={type}
                            onChange={setType}
                            options={ACCOUNT_TYPES.map((t) => ({ value: t.id, label: t.label }))}
                        />
                    </div>
                    <div>
                        <label style={S.label}>Currency</label>
                        <CustomDropdown
                            value={currency}
                            onChange={setCurrency}
                            options={["INR", "USD", "EUR", "GBP"]}
                        />
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>
                            {TYPE_INFO[type]?.kind === "liability" ? "Opening Debt / Balance" : "Opening Balance"}
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            value={openingBalance}
                            onChange={e => setOpeningBalance(e.target.value)}
                            style={{ ...S.input, fontFamily: "var(--mono-family)" }}
                        />
                    </div>
                    <div>
                        <label style={S.label}>Status</label>
                        <CustomDropdown
                            value={status}
                            onChange={setStatus}
                            options={[
                                { value: "active", label: "Active" },
                                { value: "inactive", label: "Inactive" },
                                { value: "closed", label: "Closed" },
                            ]}
                        />
                    </div>
                </div>

                <label style={S.label}>Bank / Institution (optional)</label>
                <input
                    type="text"
                    placeholder="e.g. HDFC Bank, Paytm, LIC"
                    value={institution}
                    onChange={e => setInstitution(e.target.value)}
                    style={{ ...S.input, marginBottom: 14 }}
                />

                <label style={S.label}>Notes (optional)</label>
                <input
                    type="text"
                    placeholder="Interest rate, maturity date, or remarks"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    style={{ ...S.input, marginBottom: 18 }}
                />

                <button
                    type="button"
                    disabled={saving}
                    onClick={handleSubmit}
                    className="ss-btn ss-btn-primary"
                    style={{ width: "100%", padding: 13 }}
                >
                    {saving ? "Saving..." : (editingAccount ? "Save Account Changes" : "Create Account")}
                </button>
            </div>
        </div>,
        document.body
    );
}

function ReconcileAccountModal({ account, onReconcile, onClose, showToast }) {
    const [statementBalance, setStatementBalance] = useState(String(account.currentBalance ?? 0));
    const [date, setDate] = useState(() => toLocalDateString(new Date()));
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);

    const symbol = getCurrencySymbol(account.currency || "INR");
    const diff = (Number(statementBalance) || 0) - Number(account.currentBalance || 0);

    const handleConfirm = async () => {
        if (statementBalance === "" || Number.isNaN(Number(statementBalance))) {
            if (showToast) showToast("Enter your statement balance.", "warning");
            return;
        }
        setSaving(true);
        await onReconcile(account.id, {
            statementBalance: Number(statementBalance),
            computedBalance: Number(account.currentBalance || 0),
            date,
            note,
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
            <div className="ss-modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 430, width: "100%" }}>
                <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                    <h3 className="ss-modal-title">
                        <LuScale style={{ color: "var(--primary)" }} /> Reconcile — {account.name}
                    </h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <div style={{ padding: 12, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", marginBottom: 16, display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                    <span style={{ color: "var(--text-secondary)" }}>System Calculated Balance</span>
                    <strong style={{ fontFamily: "var(--mono-family)" }}>{symbol}{Math.round(account.currentBalance).toLocaleString()}</strong>
                </div>

                <label style={S.label}>Actual Statement Balance</label>
                <input
                    type="number"
                    step="0.01"
                    value={statementBalance}
                    onChange={e => setStatementBalance(e.target.value)}
                    style={{ ...S.input, fontFamily: "var(--mono-family)", marginBottom: 12 }}
                />

                <div style={{ padding: 10, borderRadius: 10, background: diff === 0 ? "rgba(16,185,129,0.08)" : "rgba(245,158,11,0.09)", color: diff === 0 ? "var(--success)" : "var(--warning)", fontSize: 12, fontWeight: 700, marginBottom: 14 }}>
                    {diff === 0
                        ? "Matches statement balance with 0 discrepancy."
                        : `Reconciliation Adjustment: ${diff > 0 ? "+" : "-"}${symbol}${Math.abs(Math.round(diff * 100) / 100).toLocaleString()}`}
                </div>

                <label style={S.label}>Reconciliation Date</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                <label style={S.label}>Note (optional)</label>
                <input type="text" placeholder="e.g. Monthly bank statement check" value={note} onChange={e => setNote(e.target.value)} style={{ ...S.input, marginBottom: 18 }} />

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                    <button type="button" onClick={onClose} className="ss-btn ss-btn-secondary ss-btn-sm">Cancel</button>
                    <button type="button" disabled={saving} onClick={handleConfirm} className="ss-btn ss-btn-primary ss-btn-sm">
                        {saving ? "Reconciling..." : "Record Reconciliation"}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

export default function AccountsView({
    financialAccounts = [],
    legacyAccounts = { Slice: 0, Cash: 0, Bank: 0 },
    totalAssets = 0,
    totalLiabilities = 0,
    accountsNetBalance = 0,
    currencySymbol = "₹",
    currency = "INR",
    onSaveAccount,
    onDeleteAccount,
    onReconcileAccount,
    onImportLegacyAccounts,
    onOpenTransfer,
    onOpenAddForAccount,
    askConfirm,
    showToast,
}) {
    const [filterType, setFilterType] = useState("all");
    const [showAccountModal, setShowAccountModal] = useState(false);
    const [editingAccount, setEditingAccount] = useState(null);
    const [reconcilingAccount, setReconcilingAccount] = useState(null);
    const [historyAccount, setHistoryAccount] = useState(null);

    const hasLegacyBalances =
        Number(legacyAccounts?.Bank || 0) > 0 ||
        Number(legacyAccounts?.Cash || 0) > 0 ||
        Number(legacyAccounts?.Slice || 0) > 0;

    const filteredAccounts = useMemo(() => {
        if (filterType === "all") return financialAccounts;
        return financialAccounts.filter((a) => a.type === filterType);
    }, [financialAccounts, filterType]);

    const activeCount = financialAccounts.filter((a) => a.status !== "closed").length;

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <SectionHeading icon={<LuLandmark size={24} />}>
                    Financial Accounts
                </SectionHeading>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {financialAccounts.length >= 2 && onOpenTransfer && (
                        <button
                            type="button"
                            onClick={onOpenTransfer}
                            className="ss-btn ss-btn-secondary ss-btn-sm ph-btn"
                            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}
                        >
                            <LuArrowLeftRight size={14} /> Transfer Funds
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => { setEditingAccount(null); setShowAccountModal(true); }}
                        className="ss-btn ss-btn-primary ss-btn-sm ph-btn"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}
                    >
                        <LuPlus size={14} /> Add Account
                    </button>
                </div>
            </div>

            {/* Summary KPI Row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
                <StatCard
                    label="Net Account Position"
                    value={accountsNetBalance}
                    symbol={currencySymbol}
                    accentColor="var(--primary)"
                    icon={<LuLandmark size={16} />}
                    sub={`${activeCount} active account(s)`}
                />
                <StatCard
                    label="Total Account Assets"
                    value={totalAssets}
                    symbol={currencySymbol}
                    accentColor="var(--success)"
                    icon={<LuBanknote size={16} />}
                    sub="Cash, Bank, UPI, FD & RD"
                />
                <StatCard
                    label="Account Liabilities"
                    value={totalLiabilities}
                    symbol={currencySymbol}
                    accentColor="var(--danger)"
                    icon={<LuScale size={16} />}
                    sub="Credit cards & loans tracked here"
                />
            </div>

            {/* Non-destructive Legacy Bridge Banner */}
            {financialAccounts.length === 0 && hasLegacyBalances && onImportLegacyAccounts && (
                <div className="ss-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap", border: "1px solid rgba(99,102,241,0.3)", background: "rgba(99,102,241,0.05)" }}>
                    <div>
                        <div style={{ fontWeight: 800, fontSize: 14, color: "var(--text-primary)" }}>
                            Import Existing Legacy Balances
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3 }}>
                            We detected balances saved in Settings (Bank: {currencySymbol}{Number(legacyAccounts.Bank || 0).toLocaleString()}, Cash: {currencySymbol}{Number(legacyAccounts.Cash || 0).toLocaleString()}, Slice: {currencySymbol}{Number(legacyAccounts.Slice || 0).toLocaleString()}). Import them cleanly as managed accounts without modifying existing records.
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => onImportLegacyAccounts(currency)}
                        className="ss-btn ss-btn-primary ss-btn-sm"
                    >
                        Import Legacy Balances
                    </button>
                </div>
            )}

            {/* Filter Strip */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {[{ id: "all", label: `All (${financialAccounts.length})` }, ...ACCOUNT_TYPES.map(t => ({
                    id: t.id,
                    label: t.label,
                }))].map((pill) => {
                    const active = filterType === pill.id;
                    return (
                        <button
                            key={pill.id}
                            type="button"
                            onClick={() => setFilterType(pill.id)}
                            style={{
                                padding: "6px 12px",
                                borderRadius: 20,
                                border: active ? "1px solid var(--primary)" : "1px solid var(--card-border)",
                                background: active ? "var(--accent-glow)" : "var(--card-bg)",
                                color: active ? "var(--primary)" : "var(--text-secondary)",
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontFamily: "inherit",
                            }}
                        >
                            {pill.label}
                        </button>
                    );
                })}
            </div>

            {/* Account Cards Grid */}
            {filteredAccounts.length === 0 ? (
                <div className="ss-card">
                    <EmptyState
                        icon={<LuLandmark size={28} />}
                        title={filterType === "all" ? "No financial accounts yet" : "No accounts match this type"}
                        description="Add cash, bank accounts, UPI wallets, fixed deposits, credit cards, or loans to track real-time balances and statements."
                        action={{
                            label: "Add Account",
                            onClick: () => { setEditingAccount(null); setShowAccountModal(true); },
                        }}
                    />
                </div>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 16 }}>
                    {filteredAccounts.map((acc) => {
                        const typeMeta = TYPE_INFO[acc.type] || TYPE_INFO.savings;
                        const statusMeta = STATUS_BADGE[acc.status] || STATUS_BADGE.active;
                        const accSymbol = getCurrencySymbol(acc.currency || "INR");
                        const isLiability = typeMeta.kind === "liability";

                        return (
                            <div key={acc.id} className="ss-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
                                <div>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                            <div style={{
                                                width: 40, height: 40, borderRadius: 12,
                                                background: typeMeta.color + "18", color: typeMeta.color,
                                                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                                            }}>
                                                <CategoryIcon icon={typeMeta.icon} size={18} />
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: 800, fontSize: 15, color: "var(--text-primary)" }}>{acc.name}</div>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                                    {typeMeta.label}{acc.institution ? ` · ${acc.institution}` : ""}
                                                </div>
                                            </div>
                                        </div>
                                        <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: statusMeta.bg, color: statusMeta.color }}>
                                            {statusMeta.label}
                                        </span>
                                    </div>

                                    {/* Balance Display */}
                                    <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
                                        <div style={{ fontSize: 10, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase" }}>
                                            {isLiability ? "Outstanding Debt" : "Current Balance"}
                                        </div>
                                        <div style={{ fontSize: 22, fontWeight: 900, fontFamily: "var(--mono-family)", color: isLiability && acc.currentBalance > 0 ? "var(--danger)" : "var(--text-primary)", marginTop: 4 }}>
                                            {acc.currentBalance < 0 ? "-" : ""}{accSymbol}{Math.abs(Math.round(acc.currentBalance * 100) / 100).toLocaleString()}
                                        </div>
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--text-tertiary)", marginTop: 6 }}>
                                            <span>Opening: {accSymbol}{Number(acc.openingBalance || 0).toLocaleString()}</span>
                                            <span>{acc.history.length} ledger item(s)</span>
                                        </div>
                                        {acc.lastReconciledAt && (
                                            <div style={{ fontSize: 10, color: "var(--success)", marginTop: 6, display: "flex", alignItems: "center", gap: 4 }}>
                                                <LuCircleCheck size={11} /> Reconciled {acc.lastReconciledAt}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Actions */}
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                    {onOpenAddForAccount && (
                                        <button
                                            type="button"
                                            onClick={() => onOpenAddForAccount(acc.id)}
                                            className="ss-btn ss-btn-secondary ss-btn-sm"
                                            style={{ fontSize: 11, padding: "6px 10px" }}
                                        >
                                            + Txn
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setHistoryAccount(acc)}
                                        className="ss-btn ss-btn-secondary ss-btn-sm"
                                        style={{ fontSize: 11, padding: "6px 10px", display: "inline-flex", alignItems: "center", gap: 4 }}
                                    >
                                        <LuHistory size={12} /> History
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setReconcilingAccount(acc)}
                                        className="ss-btn ss-btn-secondary ss-btn-sm"
                                        style={{ fontSize: 11, padding: "6px 10px", display: "inline-flex", alignItems: "center", gap: 4 }}
                                    >
                                        <LuScale size={12} /> Reconcile
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setEditingAccount(acc); setShowAccountModal(true); }}
                                        aria-label={`Edit ${acc.name}`}
                                        className="ss-btn ss-btn-secondary ss-btn-sm"
                                        style={{ fontSize: 11, padding: "6px 8px" }}
                                    >
                                        <LuPencil size={12} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => askConfirm(`Delete account "${acc.name}"? Existing transactions remain in history.`, () => onDeleteAccount(acc.id))}
                                        aria-label={`Delete ${acc.name}`}
                                        style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--danger)", borderRadius: 8, padding: "6px 8px", cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                                    >
                                        <LuTrash2 size={12} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Add / Edit Modal */}
            {showAccountModal && (
                <AccountFormModal
                    editingAccount={editingAccount}
                    defaultCurrency={currency}
                    onSave={onSaveAccount}
                    onClose={() => { setShowAccountModal(false); setEditingAccount(null); }}
                    showToast={showToast}
                />
            )}

            {/* Reconcile Modal */}
            {reconcilingAccount && (
                <ReconcileAccountModal
                    account={reconcilingAccount}
                    onReconcile={onReconcileAccount}
                    onClose={() => setReconcilingAccount(null)}
                    showToast={showToast}
                />
            )}

            {/* Account History Modal */}
            {historyAccount && createPortal(
                <div className="ss-modal-overlay" onClick={() => setHistoryAccount(null)} style={{ zIndex: 10000 }}>
                    <div className="ss-modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 560, width: "100%", maxHeight: "85vh", overflowY: "auto" }}>
                        <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                            <h3 className="ss-modal-title">
                                <LuHistory style={{ color: "var(--primary)" }} /> {historyAccount.name} — Ledger History
                            </h3>
                            <button type="button" onClick={() => setHistoryAccount(null)} className="ss-modal-close"><LuX size={16} /></button>
                        </div>

                        <div style={{ padding: 12, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", marginBottom: 14, display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                            <span>Opening Balance: <strong>{getCurrencySymbol(historyAccount.currency)}{Number(historyAccount.openingBalance || 0).toLocaleString()}</strong></span>
                            <span>Current Balance: <strong>{getCurrencySymbol(historyAccount.currency)}{Math.round(historyAccount.currentBalance).toLocaleString()}</strong></span>
                        </div>

                        {historyAccount.history.length === 0 ? (
                            <EmptyState
                                icon={<LuHistory size={26} />}
                                title="No account movements yet"
                                description="Transactions or statement reconciliations linked to this account will appear chronologically here."
                                height="160px"
                            />
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {historyAccount.history.map((item, i) => {
                                    const sym = getCurrencySymbol(historyAccount.currency);
                                    const isPositiveDelta = item.delta >= 0;
                                    return (
                                        <div key={`${item.id}-${i}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", gap: 10 }}>
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>{item.description}</div>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>
                                                    {item.date} · {item.category}
                                                </div>
                                            </div>
                                            <div style={{ textAlign: "right", flexShrink: 0 }}>
                                                <div style={{ fontSize: 13, fontWeight: 800, fontFamily: "var(--mono-family)", color: isPositiveDelta ? "var(--success)" : "var(--danger)" }}>
                                                    {isPositiveDelta ? "+" : "-"}{sym}{Math.abs(Math.round(item.delta * 100) / 100).toLocaleString()}
                                                </div>
                                                <div style={{ fontSize: 10, color: "var(--text-tertiary)", fontFamily: "var(--mono-family)" }}>
                                                    Bal: {sym}{Math.round(item.balanceAfter * 100) / 100}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
