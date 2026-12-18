import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import {
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell,
    Tooltip,
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Legend,
} from "recharts";
import {
    LuTrendingUp,
    LuPlus,
    LuPencil,
    LuTrash2,
    LuRefreshCw,
    LuChartPie,
    LuGem,
    LuScale,
    LuInfo,
    LuX,
    LuArrowUpRight,
} from "react-icons/lu";
import { S, useThemeTooltip } from "../../styles/shared.jsx";
import {
    INVESTMENT_ASSET_CLASSES,
    INVESTMENT_TRANSACTION_TYPES,
    ASSET_CATEGORIES,
    LIABILITY_CATEGORIES,
} from "../../utils/constants";
import { getCurrencySymbol, toLocalDateString } from "../../utils/formatters";
import { summarizeAssetsAndLiabilities } from "../../utils/investmentCalculations";
import SectionHeading from "../ui/SectionHeading";
import StatCard from "../ui/StatCard";
import EmptyState from "../ui/EmptyState";
import CustomDropdown from "../CustomDropdown";

const ASSET_CLASS_MAP = Object.fromEntries(INVESTMENT_ASSET_CLASSES.map((c) => [c.id, c]));
const INV_TX_MAP = Object.fromEntries(INVESTMENT_TRANSACTION_TYPES.map((t) => [t.id, t]));
const ASSET_CAT_MAP = Object.fromEntries(ASSET_CATEGORIES.map((c) => [c.id, c.label]));
const LIAB_CAT_MAP = Object.fromEntries(LIABILITY_CATEGORIES.map((c) => [c.id, c.label]));

function HoldingModal({ editingHolding, defaultCurrency, financialAccounts = [], onSave, onClose, showToast }) {
    const [name, setName] = useState(() => editingHolding?.name || "");
    const [symbol, setSymbol] = useState(() => editingHolding?.symbol || "");
    const [assetClass, setAssetClass] = useState(() => editingHolding?.assetClass || "stocks");
    const [valuationMode, setValuationMode] = useState(() => editingHolding?.valuationMode || "per_unit");
    const [currency, setCurrency] = useState(() => editingHolding?.currency || defaultCurrency || "INR");
    const [linkedAccountId, setLinkedAccountId] = useState(() => editingHolding?.linkedAccountId || "");
    const [initialUnits, setInitialUnits] = useState("");
    const [initialAmount, setInitialAmount] = useState("");
    const [initialDate, setInitialDate] = useState(() => toLocalDateString(new Date()));
    const [notes, setNotes] = useState(() => editingHolding?.notes || "");
    const [saving, setSaving] = useState(false);

    const activeAccounts = financialAccounts.filter((a) => a.status !== "closed");

    const submit = async () => {
        if (!name.trim()) {
            if (showToast) showToast("Holding name is required.", "warning");
            return;
        }
        setSaving(true);
        await onSave({
            ...(editingHolding?.id ? { id: editingHolding.id } : {}),
            name: name.trim(),
            symbol: symbol.trim().toUpperCase(),
            assetClass,
            valuationMode,
            currency,
            linkedAccountId,
            date: initialDate,
            ...(!editingHolding?.id && Number(initialAmount || 0) > 0
                ? {
                    initialAmount: Number(initialAmount),
                    initialUnits: Number(initialUnits || 0),
                    initialPricePerUnit: Number(initialUnits) > 0 ? Number(initialAmount) / Number(initialUnits) : 0,
                    initialTxType: valuationMode === "per_unit" ? "buy" : "deposit",
                }
                : {}),
            notes: notes.trim(),
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000, alignItems: "flex-start", padding: "32px 16px", overflowY: "auto" }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500, width: "100%", overflow: "visible" }}>
                <div className="ss-modal-header" style={{ marginBottom: 18 }}>
                    <h3 className="ss-modal-title">
                        <LuTrendingUp style={{ color: "var(--primary)" }} />
                        {editingHolding ? "Edit Investment Holding" : "Add Investment Holding"}
                    </h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>Asset / Holding Name</label>
                        <input type="text" placeholder="e.g. Nifty 50 Index Fund, PPF, Gold" value={name} onChange={(e) => setName(e.target.value)} style={S.input} />
                    </div>
                    <div>
                        <label style={S.label}>Symbol / Code</label>
                        <input type="text" placeholder="Optional" value={symbol} onChange={(e) => setSymbol(e.target.value)} style={S.input} />
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>Asset Class</label>
                        <CustomDropdown
                            value={assetClass}
                            onChange={(val) => {
                                setAssetClass(val);
                                const defMode = ASSET_CLASS_MAP[val]?.defaultValuationMode || "total_value";
                                setValuationMode(defMode);
                            }}
                            options={INVESTMENT_ASSET_CLASSES.map((c) => ({ value: c.id, label: c.label }))}
                        />
                    </div>
                    <div>
                        <label style={S.label}>Valuation Method</label>
                        <CustomDropdown
                            value={valuationMode}
                            onChange={setValuationMode}
                            options={[
                                { value: "per_unit", label: "Per Unit / Share / NAV" },
                                { value: "total_value", label: "Total Asset Valuation" },
                            ]}
                        />
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>Currency</label>
                        <CustomDropdown value={currency} onChange={setCurrency} options={["INR", "USD", "EUR", "GBP"]} />
                    </div>
                    <div>
                        <label style={S.label}>Linked Account (optional)</label>
                        <CustomDropdown
                            value={linkedAccountId}
                            onChange={setLinkedAccountId}
                            options={[
                                { value: "", label: "Unassigned" },
                                ...activeAccounts.map((a) => ({ value: a.id, label: a.name })),
                            ]}
                        />
                    </div>
                </div>

                {!editingHolding && (
                    <div style={{ padding: 12, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", marginBottom: 14 }}>
                        <div style={{ fontSize: 11, fontWeight: 800, color: "var(--text-secondary)", marginBottom: 10 }}>
                            Optional Initial Buy / Deposit Transaction
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: valuationMode === "per_unit" ? "1fr 1fr 130px" : "1fr 140px", gap: 8 }}>
                            <div>
                                <label style={{ ...S.label, fontSize: 10 }}>Invested Amount</label>
                                <input type="number" min="0" step="0.01" placeholder="0" value={initialAmount} onChange={(e) => setInitialAmount(e.target.value)} style={S.input} />
                            </div>
                            {valuationMode === "per_unit" && (
                                <div>
                                    <label style={{ ...S.label, fontSize: 10 }}>Units / Shares</label>
                                    <input type="number" min="0" step="0.0001" placeholder="0" value={initialUnits} onChange={(e) => setInitialUnits(e.target.value)} style={S.input} />
                                </div>
                            )}
                            <div>
                                <label style={{ ...S.label, fontSize: 10 }}>Date</label>
                                <input type="date" value={initialDate} onChange={(e) => setInitialDate(e.target.value)} style={S.input} />
                            </div>
                        </div>
                    </div>
                )}

                <label style={S.label}>Notes (optional)</label>
                <input type="text" placeholder="Folio number, broker, lock-in details..." value={notes} onChange={(e) => setNotes(e.target.value)} style={{ ...S.input, marginBottom: 18 }} />

                <button type="button" disabled={saving} onClick={submit} className="ss-btn ss-btn-primary" style={{ width: "100%", padding: 13 }}>
                    {saving ? "Saving..." : (editingHolding ? "Update Holding" : "Save Holding")}
                </button>
            </div>
        </div>,
        document.body
    );
}

function InvestmentTxModal({ holdings = [], financialAccounts = [], initialHoldingId = "", onSave, onClose, showToast }) {
    const [holdingId, setHoldingId] = useState(() => initialHoldingId || holdings[0]?.id || "");
    const [type, setType] = useState("buy");
    const [date, setDate] = useState(() => toLocalDateString(new Date()));
    const [units, setUnits] = useState("");
    const [pricePerUnit, setPricePerUnit] = useState("");
    const [amount, setAmount] = useState("");
    const [fees, setFees] = useState("");
    const [reinvested, setReinvested] = useState(false);
    const [actionType, setActionType] = useState("bonus");
    const [unitDelta, setUnitDelta] = useState("");
    const [splitRatio, setSplitRatio] = useState("");
    const [accountId, setAccountId] = useState("");
    const [recordCashFlowExpense, setRecordCashFlowExpense] = useState(false);
    const [notes, setNotes] = useState("");
    const [saving, setSaving] = useState(false);

    const activeAccounts = financialAccounts.filter((a) => a.status !== "closed");
    const selectedHolding = holdings.find((h) => h.id === holdingId);
    const needsUnits = type === "buy" || type === "sell" || type === "sip";

    const handlePriceOrUnitsChange = (nextUnits, nextPrice) => {
        setUnits(nextUnits);
        setPricePerUnit(nextPrice);
        if (Number(nextUnits) > 0 && Number(nextPrice) > 0) {
            setAmount(String(Math.round(Number(nextUnits) * Number(nextPrice) * 100) / 100));
        }
    };

    const submit = async () => {
        if (!holdingId) {
            if (showToast) showToast("Select a holding first.", "warning");
            return;
        }
        const amt = Number(amount || 0);
        if (type !== "corporate_action" && amt <= 0) {
            if (showToast) showToast("Enter a positive transaction amount.", "warning");
            return;
        }
        if (type === "sell" && selectedHolding?.usesUnits && Number(units || 0) > Number(selectedHolding?.unitsHeld || 0)) {
            if (showToast) showToast(`Cannot sell more than held units (${selectedHolding.unitsHeld}).`, "warning");
            return;
        }
        const acc = activeAccounts.find((a) => a.id === accountId);
        setSaving(true);
        await onSave({
            holdingId,
            holdingName: selectedHolding?.name || "",
            type,
            date,
            units: Number(units || 0),
            pricePerUnit: Number(pricePerUnit || 0),
            amount: amt,
            fees: Number(fees || 0),
            reinvested: (type === "dividend" || type === "interest") ? reinvested : false,
            actionType: type === "corporate_action" ? actionType : "",
            unitDelta: type === "corporate_action" ? Number(unitDelta || 0) : 0,
            splitRatio: type === "corporate_action" ? Number(splitRatio || 0) : 0,
            accountId: acc?.id || "",
            accountName: acc?.name || "",
            recordCashFlowExpense,
            notes: notes.trim(),
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000, alignItems: "flex-start", padding: "32px 16px", overflowY: "auto" }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500, width: "100%", overflow: "visible" }}>
                <div className="ss-modal-header" style={{ marginBottom: 18 }}>
                    <h3 className="ss-modal-title"><LuPlus style={{ color: "var(--primary)" }} /> Log Investment Transaction</h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <label style={S.label}>Holding</label>
                <div style={{ marginBottom: 14 }}>
                    <CustomDropdown
                        value={holdingId}
                        onChange={setHoldingId}
                        options={holdings.map((h) => ({ value: h.id, label: h.name }))}
                    />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>Transaction Type</label>
                        <CustomDropdown
                            value={type}
                            onChange={setType}
                            options={INVESTMENT_TRANSACTION_TYPES.map((t) => ({ value: t.id, label: t.label }))}
                        />
                    </div>
                    <div>
                        <label style={S.label}>Date</label>
                        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={S.input} />
                    </div>
                </div>

                {needsUnits && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                        <div>
                            <label style={S.label}>Units / Quantity</label>
                            <input type="number" min="0" step="0.0001" placeholder="Optional for lump-sum" value={units} onChange={(e) => handlePriceOrUnitsChange(e.target.value, pricePerUnit)} style={S.input} />
                        </div>
                        <div>
                            <label style={S.label}>Price / NAV per Unit</label>
                            <input type="number" min="0" step="0.01" placeholder="0" value={pricePerUnit} onChange={(e) => handlePriceOrUnitsChange(units, e.target.value)} style={S.input} />
                        </div>
                    </div>
                )}

                {type === "corporate_action" && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14 }}>
                        <div>
                            <label style={S.label}>Action Kind</label>
                            <CustomDropdown
                                value={actionType}
                                onChange={setActionType}
                                options={[
                                    { value: "bonus", label: "Bonus Units" },
                                    { value: "split", label: "Stock Split" },
                                    { value: "cash", label: "Cash Payout Only" },
                                ]}
                            />
                        </div>
                        <div>
                            <label style={S.label}>{actionType === "split" ? "Split Multiplier (e.g. 2 for 2:1)" : "Bonus Unit Delta"}</label>
                            <input
                                type="number"
                                step="0.0001"
                                value={actionType === "split" ? splitRatio : unitDelta}
                                onChange={(e) => actionType === "split" ? setSplitRatio(e.target.value) : setUnitDelta(e.target.value)}
                                style={S.input}
                            />
                        </div>
                    </div>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "1fr 130px", gap: 10, marginBottom: 14 }}>
                    <div>
                        <label style={S.label}>{type === "corporate_action" ? "Cash-in-lieu (optional)" : "Amount"}</label>
                        <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ ...S.input, fontFamily: "var(--mono-family)" }} />
                    </div>
                    <div>
                        <label style={S.label}>Brokerage / Fees</label>
                        <input type="number" min="0" step="0.01" placeholder="0" value={fees} onChange={(e) => setFees(e.target.value)} style={{ ...S.input, fontFamily: "var(--mono-family)" }} />
                    </div>
                </div>

                {(type === "dividend" || type === "interest") && (
                    <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                        <input type="checkbox" checked={reinvested} onChange={(e) => setReinvested(e.target.checked)} />
                        Reinvested / compounded inside this holding (FD / PPF interest accrual)
                    </label>
                )}

                {activeAccounts.length > 0 && (type === "buy" || type === "sip" || type === "deposit") && (
                    <div style={{ marginBottom: 14, padding: 10, borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
                        <label style={S.label}>Funding Account (optional)</label>
                        <CustomDropdown
                            value={accountId}
                            onChange={setAccountId}
                            options={[
                                { value: "", label: "Unassigned" },
                                ...activeAccounts.map((a) => ({ value: a.id, label: a.name })),
                            ]}
                        />
                        {accountId && (
                            <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 11, cursor: "pointer" }}>
                                <input type="checkbox" checked={recordCashFlowExpense} onChange={(e) => setRecordCashFlowExpense(e.target.checked)} />
                                Also log cash debit transaction on this account (excluded from expenses)
                            </label>
                        )}
                    </div>
                )}

                <label style={S.label}>Notes (optional)</label>
                <input type="text" placeholder="Contract note, remarks..." value={notes} onChange={(e) => setNotes(e.target.value)} style={{ ...S.input, marginBottom: 18 }} />

                <button type="button" disabled={saving} onClick={submit} className="ss-btn ss-btn-primary" style={{ width: "100%", padding: 13 }}>
                    {saving ? "Recording..." : "Save Transaction"}
                </button>
            </div>
        </div>,
        document.body
    );
}

function ValuationModal({ holding, onSaveValuation, onClose, showToast }) {
    const isPerUnit = holding.valuationMode === "per_unit" && holding.usesUnits && Number(holding.unitsHeld) > 0;
    const [unitPrice, setUnitPrice] = useState(() => (
        holding.currentPrice !== null && holding.currentPrice !== undefined ? String(holding.currentPrice) : ""
    ));
    const [totalValue, setTotalValue] = useState(() => String(holding.currentValue ?? holding.investedCapital ?? 0));
    const [date, setDate] = useState(() => toLocalDateString(new Date()));
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);

    const previewValue = isPerUnit && unitPrice !== ""
        ? Math.round(Number(unitPrice) * holding.unitsHeld * 100) / 100
        : Number(totalValue || 0);

    const submit = async () => {
        if (isPerUnit && (unitPrice === "" || Number(unitPrice) < 0)) {
            if (showToast) showToast("Enter a valid non-negative unit price / NAV.", "warning");
            return;
        }
        if (!isPerUnit && (totalValue === "" || Number(totalValue) < 0)) {
            if (showToast) showToast("Enter a valid non-negative valuation.", "warning");
            return;
        }
        setSaving(true);
        await onSaveValuation(holding.id, {
            currentPrice: isPerUnit ? Number(unitPrice) : null,
            currentValue: isPerUnit ? null : Number(totalValue),
            totalPortfolioValueSnapshot: previewValue,
            date,
            note,
        });
        setSaving(false);
        onClose();
    };

    const sym = getCurrencySymbol(holding.currency || "INR");

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420, width: "100%" }}>
                <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                    <h3 className="ss-modal-title"><LuRefreshCw style={{ color: "var(--primary)" }} /> Manual Valuation — {holding.name}</h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                {isPerUnit ? (
                    <>
                        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 10 }}>
                            Units Held: <strong>{holding.unitsHeld.toLocaleString()}</strong> · Avg Cost: <strong>{sym}{holding.avgPurchasePrice.toLocaleString()}</strong>
                        </div>
                        <label style={S.label}>Current Market Price / NAV ({sym})</label>
                        <input type="number" min="0" step="0.01" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} style={{ ...S.input, fontFamily: "var(--mono-family)", marginBottom: 12 }} />
                    </>
                ) : (
                    <>
                        <label style={S.label}>Current Valuation ({sym})</label>
                        <input type="number" min="0" step="0.01" value={totalValue} onChange={(e) => setTotalValue(e.target.value)} style={{ ...S.input, fontFamily: "var(--mono-family)", marginBottom: 12 }} />
                    </>
                )}

                <div style={{ padding: 10, borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", fontSize: 12, marginBottom: 12, display: "flex", justifyContent: "space-between" }}>
                    <span>Resulting Holding Value:</span>
                    <strong style={{ fontFamily: "var(--mono-family)", color: "var(--primary)" }}>{sym}{previewValue.toLocaleString()}</strong>
                </div>

                <label style={S.label}>Valuation Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                <label style={S.label}>Source Note (optional)</label>
                <input type="text" placeholder="e.g. NSE closing price, AMFI NAV" value={note} onChange={(e) => setNote(e.target.value)} style={{ ...S.input, marginBottom: 16 }} />

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                    <button type="button" onClick={onClose} className="ss-btn ss-btn-secondary ss-btn-sm">Cancel</button>
                    <button type="button" disabled={saving} onClick={submit} className="ss-btn ss-btn-primary ss-btn-sm">
                        {saving ? "Updating..." : "Save Valuation"}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

function AssetFormModal({ editingAsset, currency, onSave, onClose, showToast }) {
    const [name, setName] = useState(() => editingAsset?.name || "");
    const [category, setCategory] = useState(() => editingAsset?.category || "real_estate");
    const [purchaseValue, setPurchaseValue] = useState(() => (editingAsset ? String(editingAsset.purchaseValue || 0) : "0"));
    const [currentValue, setCurrentValue] = useState(() => (editingAsset ? String(editingAsset.currentValue || 0) : ""));
    const [valuationDate, setValuationDate] = useState(() => editingAsset?.valuationDate || toLocalDateString(new Date()));
    const [notes, setNotes] = useState(() => editingAsset?.notes || "");
    const [saving, setSaving] = useState(false);

    const submit = async () => {
        if (!name.trim() || Number(currentValue) < 0 || currentValue === "") {
            if (showToast) showToast("Enter an asset name and valid current value.", "warning");
            return;
        }
        setSaving(true);
        await onSave({
            ...(editingAsset?.id ? { id: editingAsset.id } : {}),
            name: name.trim(),
            category,
            purchaseValue: Number(purchaseValue || 0),
            currentValue: Number(currentValue),
            valuationDate,
            currency,
            notes: notes.trim(),
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 450, width: "100%", overflow: "visible" }}>
                <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                    <h3 className="ss-modal-title"><LuGem style={{ color: "var(--primary)" }} /> {editingAsset ? "Edit Asset" : "Add Physical / Other Asset"}</h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <label style={S.label}>Asset Name</label>
                <input type="text" placeholder="e.g. Residential Flat, Gold Coins, Security Deposit" value={name} onChange={(e) => setName(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                <label style={S.label}>Category</label>
                <div style={{ marginBottom: 12 }}>
                    <CustomDropdown value={category} onChange={setCategory} options={ASSET_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                    <div>
                        <label style={S.label}>Purchase Cost</label>
                        <input type="number" min="0" value={purchaseValue} onChange={(e) => setPurchaseValue(e.target.value)} style={S.input} />
                    </div>
                    <div>
                        <label style={S.label}>Current Value</label>
                        <input type="number" min="0" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} style={S.input} />
                    </div>
                </div>

                <label style={S.label}>Valuation Date</label>
                <input type="date" value={valuationDate} onChange={(e) => setValuationDate(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                <label style={S.label}>Notes</label>
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ ...S.input, marginBottom: 16 }} />

                <button type="button" disabled={saving} onClick={submit} className="ss-btn ss-btn-primary" style={{ width: "100%", padding: 12 }}>
                    {saving ? "Saving..." : (editingAsset ? "Update Asset" : "Add Asset")}
                </button>
            </div>
        </div>,
        document.body
    );
}

function LiabilityFormModal({ editingLiability, currency, onSave, onClose, showToast }) {
    const [name, setName] = useState(() => editingLiability?.name || "");
    const [category, setCategory] = useState(() => editingLiability?.category || "home_loan");
    const [lender, setLender] = useState(() => editingLiability?.lender || "");
    const [originalPrincipal, setOriginalPrincipal] = useState(() => (editingLiability ? String(editingLiability.originalPrincipal || 0) : ""));
    const [outstandingBalance, setOutstandingBalance] = useState(() => (editingLiability ? String(editingLiability.outstandingBalance || 0) : ""));
    const [interestRatePct, setInterestRatePct] = useState(() => (editingLiability ? String(editingLiability.interestRatePct || 0) : ""));
    const [emiAmount, setEmiAmount] = useState(() => (editingLiability ? String(editingLiability.emiAmount || 0) : ""));
    const [notes, setNotes] = useState(() => editingLiability?.notes || "");
    const [saving, setSaving] = useState(false);

    const submit = async () => {
        if (!name.trim() || outstandingBalance === "" || Number(outstandingBalance) < 0) {
            if (showToast) showToast("Enter liability name and non-negative outstanding balance.", "warning");
            return;
        }
        setSaving(true);
        await onSave({
            ...(editingLiability?.id ? { id: editingLiability.id } : {}),
            name: name.trim(),
            category,
            lender: lender.trim(),
            originalPrincipal: Number(originalPrincipal || outstandingBalance || 0),
            outstandingBalance: Number(outstandingBalance),
            interestRatePct: Number(interestRatePct || 0),
            emiAmount: Number(emiAmount || 0),
            currency,
            notes: notes.trim(),
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460, width: "100%", overflow: "visible" }}>
                <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                    <h3 className="ss-modal-title"><LuScale style={{ color: "var(--danger)" }} /> {editingLiability ? "Edit Liability" : "Add Liability / Loan"}</h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <label style={S.label}>Liability / Loan Name</label>
                <input type="text" placeholder="e.g. SBI Home Loan, Car Loan" value={name} onChange={(e) => setName(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                    <div>
                        <label style={S.label}>Category</label>
                        <CustomDropdown value={category} onChange={setCategory} options={LIABILITY_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} />
                    </div>
                    <div>
                        <label style={S.label}>Lender</label>
                        <input type="text" placeholder="Bank / Institution" value={lender} onChange={(e) => setLender(e.target.value)} style={S.input} />
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                    <div>
                        <label style={S.label}>Original Principal</label>
                        <input type="number" min="0" value={originalPrincipal} onChange={(e) => setOriginalPrincipal(e.target.value)} style={S.input} />
                    </div>
                    <div>
                        <label style={S.label}>Outstanding Balance</label>
                        <input type="number" min="0" value={outstandingBalance} onChange={(e) => setOutstandingBalance(e.target.value)} style={S.input} />
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                    <div>
                        <label style={S.label}>Interest Rate (% p.a.)</label>
                        <input type="number" min="0" step="0.01" value={interestRatePct} onChange={(e) => setInterestRatePct(e.target.value)} style={S.input} />
                    </div>
                    <div>
                        <label style={S.label}>Monthly EMI</label>
                        <input type="number" min="0" value={emiAmount} onChange={(e) => setEmiAmount(e.target.value)} style={S.input} />
                    </div>
                </div>

                <label style={S.label}>Notes</label>
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} style={{ ...S.input, marginBottom: 16 }} />

                <button type="button" disabled={saving} onClick={submit} className="ss-btn ss-btn-primary" style={{ width: "100%", padding: 12 }}>
                    {saving ? "Saving..." : (editingLiability ? "Update Liability" : "Save Liability")}
                </button>
            </div>
        </div>,
        document.body
    );
}

function RepayLiabilityModal({ liability, financialAccounts = [], currencySymbol, onRepay, onClose, showToast }) {
    const [amount, setAmount] = useState(() => String(liability.emiAmount > 0 ? Math.min(liability.outstandingBalance, liability.emiAmount) : ""));
    const [date, setDate] = useState(() => toLocalDateString(new Date()));
    const [accountId, setAccountId] = useState("");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);

    const activeAccounts = financialAccounts.filter((a) => a.status !== "closed");

    const submit = async () => {
        const num = Number(amount);
        if (!num || num <= 0) {
            if (showToast) showToast("Enter a positive payment amount.", "warning");
            return;
        }
        const acc = activeAccounts.find((a) => a.id === accountId);
        setSaving(true);
        await onRepay(liability, {
            amount: num,
            date,
            accountId: acc?.id || "",
            accountName: acc?.name || "",
            note,
        });
        setSaving(false);
        onClose();
    };

    return createPortal(
        <div className="ss-modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
            <div className="ss-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420, width: "100%", overflow: "visible" }}>
                <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                    <h3 className="ss-modal-title">Record Repayment — {liability.name}</h3>
                    <button type="button" onClick={onClose} className="ss-modal-close"><LuX size={16} /></button>
                </div>

                <label style={S.label}>Payment Amount ({currencySymbol})</label>
                <input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ ...S.input, fontFamily: "var(--mono-family)", marginBottom: 12 }} />

                <label style={S.label}>Payment Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...S.input, marginBottom: 12 }} />

                {activeAccounts.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                        <label style={S.label}>Paying Account (optional debit entry)</label>
                        <CustomDropdown
                            value={accountId}
                            onChange={setAccountId}
                            options={[
                                { value: "", label: "Update balance only" },
                                ...activeAccounts.map((a) => ({ value: a.id, label: a.name })),
                            ]}
                        />
                    </div>
                )}

                <label style={S.label}>Note</label>
                <input type="text" placeholder="e.g. Monthly EMI payment" value={note} onChange={(e) => setNote(e.target.value)} style={{ ...S.input, marginBottom: 16 }} />

                <button type="button" disabled={saving} onClick={submit} className="ss-btn ss-btn-primary" style={{ width: "100%", padding: 12 }}>
                    {saving ? "Recording..." : "Record Repayment"}
                </button>
            </div>
        </div>,
        document.body
    );
}

export default function InvestmentsView({
    portfolioAnalytics,
    investmentTransactions = [],
    financialAccounts = [],
    accountAssets = 0,
    accountLiabilities = 0,
    creditCards = [],
    assets = [],
    liabilities = [],
    currencySymbol = "₹",
    currency = "INR",
    onSaveInvestment,
    onUpdateValuation,
    onDeleteInvestment,
    onSaveInvestmentTransaction,
    onDeleteInvestmentTransaction,
    onSaveAsset,
    onDeleteAsset,
    onSaveLiability,
    onDeleteLiability,
    onRecordLiabilityPayment,
    askConfirm,
    showToast,
}) {
    const { tooltipStyle } = useThemeTooltip();
    const [subTab, setSubTab] = useState("portfolio"); // "portfolio" | "transactions" | "assets_liabilities"
    const [filterTxType, setFilterTxType] = useState("all");
    const [filterHoldingId, setFilterHoldingId] = useState("all");

    // Modals
    const [showHoldingModal, setShowHoldingModal] = useState(false);
    const [editingHolding, setEditingHolding] = useState(null);
    const [showTxModal, setShowTxModal] = useState(false);
    const [txInitialHoldingId, setTxInitialHoldingId] = useState("");
    const [valuingHolding, setValuingHolding] = useState(null);

    const [showAssetModal, setShowAssetModal] = useState(false);
    const [editingAsset, setEditingAsset] = useState(null);
    const [showLiabilityModal, setShowLiabilityModal] = useState(false);
    const [editingLiability, setEditingLiability] = useState(null);
    const [repayingLiability, setRepayingLiability] = useState(null);

    const holdings = useMemo(() => portfolioAnalytics?.holdings || [], [portfolioAnalytics]);

    const filteredInvTransactions = useMemo(() => {
        return [...(investmentTransactions || [])]
            .filter((tx) => (filterTxType === "all" || tx.type === filterTxType) && (filterHoldingId === "all" || tx.holdingId === filterHoldingId))
            .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    }, [investmentTransactions, filterTxType, filterHoldingId]);

    const netWorthSummary = useMemo(
        () => summarizeAssetsAndLiabilities({
            accountAssets,
            accountLiabilities,
            portfolioValue: portfolioAnalytics?.currentPortfolioValue || 0,
            assets,
            liabilities,
            creditCards,
        }),
        [accountAssets, accountLiabilities, portfolioAnalytics, assets, liabilities, creditCards]
    );

    const xirrDisplay = useMemo(() => {
        const res = portfolioAnalytics?.portfolioXirr;
        if (!res || res.status === "no_cashflows") return "N/A";
        if (res.status === "insufficient_period") return "< 1 day";
        if (res.status === "not_converged" || res.annualizedPct === null) return "N/A";
        return `${res.annualizedPct >= 0 ? "+" : ""}${res.annualizedPct.toFixed(2)}%`;
    }, [portfolioAnalytics]);

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <SectionHeading icon={<LuTrendingUp size={24} />}>
                    Investment Portfolio &amp; Wealth
                </SectionHeading>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                        type="button"
                        onClick={() => { setEditingHolding(null); setShowHoldingModal(true); }}
                        className="ss-btn ss-btn-primary ss-btn-sm ph-btn"
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}
                    >
                        <LuPlus size={14} /> Add Holding
                    </button>
                    {holdings.length > 0 && (
                        <button
                            type="button"
                            onClick={() => { setTxInitialHoldingId(""); setShowTxModal(true); }}
                            className="ss-btn ss-btn-secondary ss-btn-sm ph-btn"
                            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}
                        >
                            <LuArrowUpRight size={14} /> Log Txn
                        </button>
                    )}
                </div>
            </div>

            {/* Sub-Navigation Pills */}
            <div style={{ display: "inline-flex", padding: 4, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", alignSelf: "flex-start", flexWrap: "wrap", gap: 4 }}>
                {[
                    { id: "portfolio", label: `Portfolio (${holdings.length})` },
                    { id: "transactions", label: `Transactions (${investmentTransactions.length})` },
                    { id: "assets_liabilities", label: `Assets & Liabilities (${assets.length + liabilities.length})` },
                ].map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setSubTab(t.id)}
                        style={{
                            padding: "7px 14px",
                            borderRadius: 9,
                            border: "none",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                            fontFamily: "inherit",
                            background: subTab === t.id ? "var(--primary-gradient)" : "transparent",
                            color: subTab === t.id ? "#FFFFFF" : "var(--text-secondary)",
                        }}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ── SUB-TAB 1: PORTFOLIO DASHBOARD ── */}
            {subTab === "portfolio" && (
                <>
                    {/* KPI Summary Cards */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
                        <StatCard
                            label="Current Portfolio Value"
                            value={portfolioAnalytics?.currentPortfolioValue || 0}
                            symbol={currencySymbol}
                            accentColor="var(--primary)"
                            icon={<LuChartPie size={16} />}
                            sub={`Invested Cost: ${currencySymbol}${Math.round(portfolioAnalytics?.totalInvestedCapital || 0).toLocaleString()}`}
                        />
                        <StatCard
                            label="Total Profit / Loss"
                            value={portfolioAnalytics?.totalPnL || 0}
                            symbol={currencySymbol}
                            showSign
                            accentColor={(portfolioAnalytics?.totalPnL || 0) >= 0 ? "var(--success)" : "var(--danger)"}
                            icon={<LuTrendingUp size={16} />}
                            sub={`Absolute Return: ${(portfolioAnalytics?.absoluteReturnPct || 0) >= 0 ? "+" : ""}${(portfolioAnalytics?.absoluteReturnPct || 0).toFixed(2)}%`}
                        />
                        <StatCard
                            label="Unrealised P&L"
                            value={portfolioAnalytics?.unrealisedPnL || 0}
                            symbol={currencySymbol}
                            showSign
                            accentColor={(portfolioAnalytics?.unrealisedPnL || 0) >= 0 ? "var(--success)" : "var(--danger)"}
                            sub={`Realised P&L: ${currencySymbol}${Math.round(portfolioAnalytics?.realisedPnL || 0).toLocaleString()}`}
                        />
                        <div className="ph" style={{ ...S.card, display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 128 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-secondary)" }}>Portfolio XIRR / Yield</span>
                            <div style={{ fontSize: 26, fontWeight: 800, fontFamily: "var(--mono-family)", color: "var(--primary)" }}>
                                {xirrDisplay}
                            </div>
                            <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                Div + Int: {currencySymbol}{Math.round((portfolioAnalytics?.dividendIncome || 0) + (portfolioAnalytics?.interestIncome || 0)).toLocaleString()}
                                {portfolioAnalytics?.portfolioCagrPct !== null ? ` · CAGR: ${portfolioAnalytics.portfolioCagrPct}%` : ""}
                            </span>
                        </div>
                    </div>

                    {portfolioAnalytics?.unvaluedCount > 0 && (
                        <div className="ss-card" style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, border: "1px solid rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.06)", fontSize: 12 }}>
                            <LuInfo size={16} style={{ color: "var(--warning)", flexShrink: 0 }} />
                            <span>
                                <strong>{portfolioAnalytics.unvaluedCount} holding(s)</strong> currently display cost basis because no manual valuation has been recorded yet. Use <strong>Update Value</strong> on a holding to reflect market value.
                            </span>
                        </div>
                    )}

                    {/* Charts: Performance Over Time + Asset Allocation + Monthly Contributions */}
                    {holdings.length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
                            {/* Portfolio Performance Over Time */}
                            <div className="ss-card">
                                <h4 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 800 }}>Invested vs Valuation Over Time</h4>
                                {(portfolioAnalytics?.performanceTimeline || []).length === 0 ? (
                                    <EmptyState title="No timeline data" description="Log transactions or valuations to view performance history." height="180px" />
                                ) : (
                                    <div style={{ width: "100%", height: 220 }}>
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={portfolioAnalytics.performanceTimeline}>
                                                <XAxis dataKey="monthKey" tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} />
                                                <YAxis tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} width={52} />
                                                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${currencySymbol}${Number(v).toLocaleString()}`, undefined]} />
                                                <Legend wrapperStyle={{ fontSize: 11 }} />
                                                <Area type="monotone" dataKey="portfolioValue" name="Portfolio Value" stroke="#6366f1" fill="rgba(99,102,241,0.18)" strokeWidth={2} />
                                                <Area type="monotone" dataKey="invested" name="Invested Capital" stroke="#10b981" fill="rgba(16,185,129,0.10)" strokeWidth={2} strokeDasharray="4 4" />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}
                            </div>

                            {/* Asset Allocation */}
                            <div className="ss-card">
                                <h4 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 800 }}>Asset Allocation</h4>
                                {(portfolioAnalytics?.assetAllocation || []).length === 0 ? (
                                    <EmptyState title="No allocation yet" description="Add valued holdings to inspect asset class mix." height="180px" />
                                ) : (
                                    <div style={{ width: "100%", height: 220 }}>
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie data={portfolioAnalytics.assetAllocation} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={48} outerRadius={72} paddingAngle={3}>
                                                    {portfolioAnalytics.assetAllocation.map((a) => (
                                                        <Cell key={a.assetClass} fill={a.color} />
                                                    ))}
                                                </Pie>
                                                <Tooltip contentStyle={tooltipStyle} formatter={(v, _n, item) => [`${currencySymbol}${Number(v).toLocaleString()} (${item?.payload?.allocationPct || 0}%)`, item?.payload?.label]} />
                                                <Legend wrapperStyle={{ fontSize: 11 }} />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}
                            </div>

                            {/* Monthly Contributions */}
                            <div className="ss-card">
                                <h4 style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 800 }}>Monthly Investment Contributions</h4>
                                {(portfolioAnalytics?.monthlyContributions || []).length === 0 ? (
                                    <EmptyState title="No monthly contributions" description="Log buy, SIP, or deposit transactions." height="180px" />
                                ) : (
                                    <div style={{ width: "100%", height: 220 }}>
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart data={portfolioAnalytics.monthlyContributions}>
                                                <XAxis dataKey="monthKey" tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} />
                                                <YAxis tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} axisLine={false} tickLine={false} width={52} />
                                                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${currencySymbol}${Number(v).toLocaleString()}`, "Contributed"]} />
                                                <Bar dataKey="amount" fill="#6366f1" radius={[6, 6, 0, 0]} />
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Holdings List */}
                    <div className="ss-card">
                        <div className="section-header">
                            <h4>Portfolio Holdings</h4>
                            <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>Manual valuation ready for future price integrations</span>
                        </div>

                        {holdings.length === 0 ? (
                            <EmptyState
                                icon={<LuTrendingUp size={28} />}
                                title="No investment holdings yet"
                                description="Track Stocks, Mutual Funds, ETFs, Fixed/Recurring Deposits, Gold, Bonds, PPF, EPF, NPS, or Real Estate with accurate XIRR & P&L."
                                action={{ label: "Add First Holding", onClick: () => { setEditingHolding(null); setShowHoldingModal(true); } }}
                            />
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                {holdings.map((h) => {
                                    const sym = getCurrencySymbol(h.currency || "INR");
                                    const pnlPos = h.totalPnL >= 0;
                                    const holdingXirrStr = h.xirr?.status === "ok" && h.xirr.annualizedPct !== null
                                        ? `${h.xirr.annualizedPct >= 0 ? "+" : ""}${h.xirr.annualizedPct.toFixed(1)}%`
                                        : "—";

                                    return (
                                        <div key={h.id} className="ph-row" style={{ padding: 14, borderRadius: 12, background: "var(--input-bg)", border: "1px solid var(--card-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                                            <div style={{ minWidth: 200, flex: 1 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: h.assetColor }} />
                                                    <strong style={{ fontSize: 14 }}>{h.name}</strong>
                                                    {h.symbol && <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: "var(--card-bg)", border: "1px solid var(--card-border)" }}>{h.symbol}</span>}
                                                    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 12, background: h.assetColor + "18", color: h.assetColor }}>
                                                        {h.assetClassLabel}
                                                    </span>
                                                    {!h.hasManualValuation && !h.isPositionClosed && (
                                                        <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: 4, background: "rgba(245,158,11,0.14)", color: "var(--warning)" }}>
                                                            AT COST BASIS
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 4, display: "flex", flexWrap: "wrap", gap: "2px 12px" }}>
                                                    {h.usesUnits && <span>Units: <strong>{h.unitsHeld.toLocaleString()}</strong> · Avg: {sym}{h.avgPurchasePrice.toLocaleString()}</span>}
                                                    <span>Invested: <strong>{sym}{h.investedCapital.toLocaleString()}</strong></span>
                                                    <span>XIRR: <strong>{holdingXirrStr}</strong></span>
                                                    {h.lastValuedAt && <span>Valued: {h.lastValuedAt}</span>}
                                                </div>
                                            </div>

                                            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                                                <div style={{ textAlign: "right" }}>
                                                    <div style={{ fontSize: 15, fontWeight: 900, fontFamily: "var(--mono-family)" }}>
                                                        {sym}{h.currentValue.toLocaleString()}
                                                    </div>
                                                    <div style={{ fontSize: 11, fontWeight: 700, fontFamily: "var(--mono-family)", color: pnlPos ? "var(--success)" : "var(--danger)" }}>
                                                        {pnlPos ? "+" : "-"}{sym}{Math.abs(h.totalPnL).toLocaleString()} ({pnlPos ? "+" : ""}{h.absoluteReturnPct.toFixed(1)}%)
                                                    </div>
                                                </div>

                                                <div style={{ display: "flex", gap: 6 }}>
                                                    <button type="button" onClick={() => setValuingHolding(h)} className="ss-btn ss-btn-secondary ss-btn-sm" style={{ fontSize: 11, padding: "6px 10px" }}>
                                                        Update Value
                                                    </button>
                                                    <button type="button" onClick={() => { setTxInitialHoldingId(h.id); setShowTxModal(true); }} className="ss-btn ss-btn-secondary ss-btn-sm" style={{ fontSize: 11, padding: "6px 10px" }}>
                                                        + Txn
                                                    </button>
                                                    <button type="button" onClick={() => { setEditingHolding(h); setShowHoldingModal(true); }} aria-label={`Edit ${h.name}`} className="ss-btn ss-btn-secondary ss-btn-sm" style={{ fontSize: 11, padding: "6px 8px" }}>
                                                        <LuPencil size={12} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => askConfirm(`Delete holding "${h.name}" and its child transactions?`, () => onDeleteInvestment(h.id), { isDestructive: true })}
                                                        aria-label={`Delete ${h.name}`}
                                                        style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--danger)", borderRadius: 8, padding: "6px 8px", cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                                                    >
                                                        <LuTrash2 size={12} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* ── SUB-TAB 2: INVESTMENT TRANSACTIONS ── */}
            {subTab === "transactions" && (
                <div className="ss-card">
                    <div className="section-header" style={{ flexWrap: "wrap", gap: 10 }}>
                        <h4>Investment History ({filteredInvTransactions.length})</h4>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <div style={{ width: 170 }}>
                                <CustomDropdown
                                    value={filterHoldingId}
                                    onChange={setFilterHoldingId}
                                    options={[{ value: "all", label: "All Holdings" }, ...holdings.map((h) => ({ value: h.id, label: h.name }))]}
                                />
                            </div>
                            <div style={{ width: 160 }}>
                                <CustomDropdown
                                    value={filterTxType}
                                    onChange={setFilterTxType}
                                    options={[{ value: "all", label: "All Types" }, ...INVESTMENT_TRANSACTION_TYPES.map((t) => ({ value: t.id, label: t.label }))]}
                                />
                            </div>
                        </div>
                    </div>

                    {filteredInvTransactions.length === 0 ? (
                        <EmptyState
                            icon={<LuArrowUpRight size={26} />}
                            title="No investment transactions found"
                            description="Log buys, sells, SIPs, dividends, interest, deposits, withdrawals, fees, or corporate actions."
                            action={holdings.length > 0 ? { label: "Log Transaction", onClick: () => { setTxInitialHoldingId(""); setShowTxModal(true); } } : undefined}
                        />
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {filteredInvTransactions.map((tx) => {
                                const meta = INV_TX_MAP[tx.type] || INV_TX_MAP.buy;
                                const h = holdings.find((x) => x.id === tx.holdingId);
                                const sym = getCurrencySymbol(h?.currency || currency);
                                return (
                                    <div key={tx.id} className="ph-row" style={{ padding: "10px 14px", borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                                        <div>
                                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                                <strong>{tx.holdingName || h?.name || "Holding"}</strong>
                                                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 6, background: "var(--accent-glow)", color: "var(--primary)" }}>
                                                    {meta.label}
                                                </span>
                                                {tx.reinvested && <span style={{ fontSize: 9, fontWeight: 700, color: "var(--success)" }}>REINVESTED</span>}
                                            </div>
                                            <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>
                                                {tx.date}
                                                {tx.units > 0 ? ` · ${tx.units} units @ ${sym}${tx.pricePerUnit}` : ""}
                                                {tx.fees > 0 ? ` · Fee: ${sym}${tx.fees}` : ""}
                                                {tx.notes ? ` · ${tx.notes}` : ""}
                                            </div>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                            <strong style={{ fontFamily: "var(--mono-family)", color: meta.cashSign > 0 ? "var(--success)" : "var(--text-primary)" }}>
                                                {meta.cashSign > 0 ? "+" : ""}{sym}{Number(tx.amount || 0).toLocaleString()}
                                            </strong>
                                            <button
                                                type="button"
                                                onClick={() => askConfirm("Delete this investment transaction?", () => onDeleteInvestmentTransaction(tx.id), { isDestructive: true })}
                                                style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--danger)", borderRadius: 8, padding: "5px 8px", cursor: "pointer", display: "inline-flex", alignItems: "center" }}
                                            >
                                                <LuTrash2 size={12} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* ── SUB-TAB 3: ASSETS & LIABILITIES ── */}
            {subTab === "assets_liabilities" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                    {/* Summary KPI Row */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
                        <StatCard
                            label="Estimated Net Worth"
                            value={netWorthSummary.netWorth}
                            symbol={currencySymbol}
                            accentColor="var(--primary)"
                            sub="Accounts + Portfolio + Physical Assets - Liabilities"
                        />
                        <StatCard
                            label="Total Assets"
                            value={netWorthSummary.totalAssets}
                            symbol={currencySymbol}
                            accentColor="var(--success)"
                            sub={`Acct: ${currencySymbol}${netWorthSummary.accountAssets.toLocaleString()} · Inv: ${currencySymbol}${netWorthSummary.portfolioValue.toLocaleString()}`}
                        />
                        <StatCard
                            label="Total Liabilities"
                            value={netWorthSummary.totalLiabilities}
                            symbol={currencySymbol}
                            accentColor="var(--danger)"
                            sub={`Loans: ${currencySymbol}${netWorthSummary.standaloneLiabilitiesTotal.toLocaleString()} · Cards: ${currencySymbol}${netWorthSummary.creditCardsOutstanding.toLocaleString()}`}
                        />
                    </div>

                    <div className="money-workspace-grid">
                        {/* Other / Physical Assets */}
                        <div className="ss-card">
                            <div className="section-header">
                                <h4 style={{ display: "flex", alignItems: "center", gap: 6 }}><LuGem size={16} style={{ color: "var(--success)" }} /> Other Assets</h4>
                                <button type="button" onClick={() => { setEditingAsset(null); setShowAssetModal(true); }} className="ss-btn ss-btn-primary ss-btn-sm">
                                    + Add Asset
                                </button>
                            </div>
                            {assets.length === 0 ? (
                                <EmptyState title="No physical/other assets" description="Track real estate, physical gold, vehicles, deposits, or business equity." height="140px" />
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {assets.map((a) => {
                                        const gain = Number(a.currentValue || 0) - Number(a.purchaseValue || 0);
                                        return (
                                            <div key={a.id} style={{ padding: "10px 12px", borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: 13 }}>{a.name}</div>
                                                    <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                                        {ASSET_CAT_MAP[a.category] || a.category}{a.valuationDate ? ` · Valued ${a.valuationDate}` : ""}
                                                    </div>
                                                </div>
                                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                    <div style={{ textAlign: "right" }}>
                                                        <div style={{ fontWeight: 800, fontFamily: "var(--mono-family)", fontSize: 13 }}>{currencySymbol}{Number(a.currentValue).toLocaleString()}</div>
                                                        {Number(a.purchaseValue) > 0 && (
                                                            <div style={{ fontSize: 10, color: gain >= 0 ? "var(--success)" : "var(--danger)" }}>
                                                                {gain >= 0 ? "+" : "-"}{currencySymbol}{Math.abs(gain).toLocaleString()}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <button type="button" onClick={() => { setEditingAsset(a); setShowAssetModal(true); }} className="ss-btn ss-btn-secondary ss-btn-sm" style={{ padding: "5px 7px" }}><LuPencil size={12} /></button>
                                                    <button type="button" onClick={() => askConfirm(`Delete asset "${a.name}"?`, () => onDeleteAsset(a.id), { isDestructive: true })} style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--danger)", borderRadius: 8, padding: "5px 7px", cursor: "pointer" }}><LuTrash2 size={12} /></button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Liabilities & Loans */}
                        <div className="ss-card">
                            <div className="section-header">
                                <h4 style={{ display: "flex", alignItems: "center", gap: 6 }}><LuScale size={16} style={{ color: "var(--danger)" }} /> Liabilities &amp; Loans</h4>
                                <button type="button" onClick={() => { setEditingLiability(null); setShowLiabilityModal(true); }} className="ss-btn ss-btn-primary ss-btn-sm">
                                    + Add Liability
                                </button>
                            </div>
                            {liabilities.length === 0 ? (
                                <EmptyState title="No standalone liabilities" description="Track home, auto, education, or personal loans with EMI & repayment tracking." height="140px" />
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {liabilities.map((l) => (
                                        <div key={l.id} style={{ padding: "10px 12px", borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                                            <div>
                                                <div style={{ fontWeight: 700, fontSize: 13 }}>{l.name}</div>
                                                <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
                                                    {LIAB_CAT_MAP[l.category] || l.category}
                                                    {l.interestRatePct > 0 ? ` · ${l.interestRatePct}% p.a.` : ""}
                                                    {l.emiAmount > 0 ? ` · EMI ${currencySymbol}${l.emiAmount.toLocaleString()}` : ""}
                                                </div>
                                            </div>
                                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                <strong style={{ fontFamily: "var(--mono-family)", fontSize: 13, color: l.outstandingBalance > 0 ? "var(--danger)" : "var(--success)" }}>
                                                    {currencySymbol}{Number(l.outstandingBalance).toLocaleString()}
                                                </strong>
                                                {l.outstandingBalance > 0 && (
                                                    <button type="button" onClick={() => setRepayingLiability(l)} className="ss-btn ss-btn-secondary ss-btn-sm" style={{ fontSize: 10, padding: "4px 8px" }}>
                                                        Repay
                                                    </button>
                                                )}
                                                <button type="button" onClick={() => { setEditingLiability(l); setShowLiabilityModal(true); }} className="ss-btn ss-btn-secondary ss-btn-sm" style={{ padding: "5px 7px" }}><LuPencil size={12} /></button>
                                                <button type="button" onClick={() => askConfirm(`Delete liability "${l.name}"?`, () => onDeleteLiability(l.id), { isDestructive: true })} style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--danger)", borderRadius: 8, padding: "5px 7px", cursor: "pointer" }}><LuTrash2 size={12} /></button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modals */}
            {showHoldingModal && (
                <HoldingModal
                    editingHolding={editingHolding}
                    defaultCurrency={currency}
                    financialAccounts={financialAccounts}
                    onSave={onSaveInvestment}
                    onClose={() => { setShowHoldingModal(false); setEditingHolding(null); }}
                    showToast={showToast}
                />
            )}

            {showTxModal && (
                <InvestmentTxModal
                    holdings={holdings}
                    financialAccounts={financialAccounts}
                    initialHoldingId={txInitialHoldingId}
                    onSave={onSaveInvestmentTransaction}
                    onClose={() => setShowTxModal(false)}
                    showToast={showToast}
                />
            )}

            {valuingHolding && (
                <ValuationModal
                    holding={valuingHolding}
                    onSaveValuation={onUpdateValuation}
                    onClose={() => setValuingHolding(null)}
                    showToast={showToast}
                />
            )}

            {showAssetModal && (
                <AssetFormModal
                    editingAsset={editingAsset}
                    currency={currency}
                    onSave={onSaveAsset}
                    onClose={() => { setShowAssetModal(false); setEditingAsset(null); }}
                    showToast={showToast}
                />
            )}

            {showLiabilityModal && (
                <LiabilityFormModal
                    editingLiability={editingLiability}
                    currency={currency}
                    onSave={onSaveLiability}
                    onClose={() => { setShowLiabilityModal(false); setEditingLiability(null); }}
                    showToast={showToast}
                />
            )}

            {repayingLiability && (
                <RepayLiabilityModal
                    liability={repayingLiability}
                    financialAccounts={financialAccounts}
                    currencySymbol={currencySymbol}
                    onRepay={onRecordLiabilityPayment}
                    onClose={() => setRepayingLiability(null)}
                    showToast={showToast}
                />
            )}
        </div>
    );
}
