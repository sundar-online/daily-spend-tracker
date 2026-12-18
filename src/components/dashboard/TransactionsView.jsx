import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import {
    LuSearch,
    LuTrash2,
    LuReceipt,
    LuX,
    LuPencil,
    LuDownload,
    LuUpload,
    LuPaperclip,
    LuChevronLeft,
    LuChevronRight,
    LuPlus,
    LuCircleCheck,
    LuTriangleAlert,
} from "react-icons/lu";
import CustomDropdown from "../CustomDropdown";
import EmptyState from "../ui/EmptyState";
import CategoryIcon from "../CategoryIcon";
import { TRANSACTION_TYPES } from "../../utils/constants";
import { getCurrencySymbol, toLocalDateString } from "../../utils/formatters";
import {
    getSignedExpenseAmount,
    normalizeTransactionType,
} from "../../utils/financeCalculations";
import {
    exportTransactionsToCSV,
    parseTransactionsCSV,
} from "../../utils/csvTransactions";

const TYPE_META = Object.fromEntries(TRANSACTION_TYPES.map((t) => [t.id, t]));

const SORT_OPTIONS = [
    { value: "date_desc", label: "Date (Newest)" },
    { value: "date_asc", label: "Date (Oldest)" },
    { value: "amount_desc", label: "Amount (High → Low)" },
    { value: "amount_asc", label: "Amount (Low → High)" },
    { value: "category_asc", label: "Category (A → Z)" },
];

function formatTxDate(dateStr) {
    if (!dateStr) return "—";
    const now = new Date();
    const today = toLocalDateString(now);
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const yesterday = toLocalDateString(yest);
    if (dateStr === today) return "Today";
    if (dateStr === yesterday) return "Yesterday";
    try {
        return new Date(dateStr + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    } catch {
        return dateStr;
    }
}

export default function TransactionsView({
    expenses = [],
    unifiedTransactions = [],
    viewedMonthKey,
    cats = {},
    incomeCats = {},
    financialAccounts = [],
    currencySymbol = "₹",
    filterCat,
    setFilterCat,
    searchQuery,
    setSearchQuery,
    onDelete,
    onEdit,
    onOpenAddTransaction,
    onBulkImport,
    showToast,
    askConfirm,
}) {
    const [scope, setScope] = useState("month"); // "month" | "all"
    const [filterType, setFilterType] = useState("All");
    const [filterAccountId, setFilterAccountId] = useState("All");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [sortBy, setSortBy] = useState("date_desc");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);

    // Attachment viewer & CSV import modals
    const [previewAttachment, setPreviewAttachment] = useState(null);
    const [showImportModal, setShowImportModal] = useState(false);
    const [csvText, setCsvText] = useState("");
    const [isImporting, setIsImporting] = useState(false);

    const allCategoriesMap = useMemo(
        () => ({ ...incomeCats, ...cats }),
        [incomeCats, cats]
    );

    const sourceList = useMemo(() => {
        if (unifiedTransactions && unifiedTransactions.length > 0) {
            if (scope === "all" || dateFrom || dateTo) return unifiedTransactions;
            return unifiedTransactions.filter((tx) => tx.monthKey === viewedMonthKey);
        }
        return expenses;
    }, [unifiedTransactions, expenses, scope, viewedMonthKey, dateFrom, dateTo]);

    const filterCategories = useMemo(() => {
        const names = new Set(["All", ...Object.keys(cats), ...sourceList.map((e) => e.category).filter(Boolean)]);
        return Array.from(names);
    }, [cats, sourceList]);

    const accountOptions = useMemo(() => {
        return [
            { value: "All", label: "All Accounts" },
            ...(financialAccounts || []).map((a) => ({ value: a.id, label: a.name })),
        ];
    }, [financialAccounts]);

    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const result = sourceList.filter((tx) => {
            const t = normalizeTransactionType(tx);
            if (filterType !== "All" && t !== filterType) return false;
            if (filterCat !== "All" && tx.category !== filterCat) return false;
            if (filterAccountId !== "All" && tx.accountId !== filterAccountId && tx.toAccountId !== filterAccountId) {
                return false;
            }
            if (dateFrom && String(tx.date || "") < dateFrom) return false;
            if (dateTo && String(tx.date || "") > dateTo) return false;
            if (q) {
                const hay = [
                    tx.name,
                    tx.source,
                    tx.category,
                    tx.subCategory,
                    tx.note,
                    tx.accountName,
                    tx.toAccountName,
                    tx.paymentMethod,
                    tx.merchantName,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        result.sort((a, b) => {
            if (sortBy === "date_asc") return String(a.date || "").localeCompare(String(b.date || ""));
            if (sortBy === "amount_desc") return (Number(b.amount) || 0) - (Number(a.amount) || 0);
            if (sortBy === "amount_asc") return (Number(a.amount) || 0) - (Number(b.amount) || 0);
            if (sortBy === "category_asc") return String(a.category || "").localeCompare(String(b.category || ""));
            return String(b.date || "").localeCompare(String(a.date || ""));
        });

        return result;
    }, [sourceList, filterType, filterCat, filterAccountId, dateFrom, dateTo, searchQuery, sortBy]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const pagedItems = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filtered.slice(start, start + pageSize);
    }, [filtered, currentPage, pageSize]);

    const summaryTotals = useMemo(() => {
        let netSpent = 0;
        let totalIncome = 0;
        let totalTransfers = 0;
        filtered.forEach((tx) => {
            const t = normalizeTransactionType(tx);
            const amt = Number(tx.amount) || 0;
            if (t === "income" || t === "interest" || t === "dividend") {
                totalIncome += amt;
            } else if (t === "transfer" || t === "savings_contribution" || t === "investment_contribution" || t === "debt_repayment") {
                totalTransfers += amt;
            } else {
                netSpent += getSignedExpenseAmount(tx);
            }
        });
        return { netSpent, totalIncome, totalTransfers };
    }, [filtered]);

    const isFiltered =
        filterCat !== "All" ||
        filterType !== "All" ||
        filterAccountId !== "All" ||
        searchQuery !== "" ||
        dateFrom !== "" ||
        dateTo !== "";

    const resetFilters = () => {
        setSearchQuery("");
        setFilterCat("All");
        setFilterType("All");
        setFilterAccountId("All");
        setDateFrom("");
        setDateTo("");
        setPage(1);
    };

    const handleExportCSV = () => {
        if (filtered.length === 0) {
            if (showToast) showToast("No transactions to export.", "warning");
            return;
        }
        const csv = exportTransactionsToCSV(filtered);
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `spendsmart-transactions-${scope === "all" ? "all" : viewedMonthKey || "export"}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        if (showToast) showToast(`Exported ${filtered.length} transaction(s) to CSV.`, "success");
    };

    const importPreview = useMemo(() => {
        if (!csvText.trim()) return null;
        return parseTransactionsCSV(csvText, unifiedTransactions, {
            accounts: financialAccounts,
        });
    }, [csvText, unifiedTransactions, financialAccounts]);

    const handleCsvFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => setCsvText(String(reader.result || ""));
        reader.readAsText(file);
    };

    const confirmBulkImport = async () => {
        if (!importPreview?.validRows?.length || !onBulkImport) return;
        setIsImporting(true);
        await onBulkImport(importPreview.validRows);
        setIsImporting(false);
        setCsvText("");
        setShowImportModal(false);
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {/* Top Toolbar & Actions */}
            <div className="ss-card" style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    {/* Scope Toggle */}
                    <div style={{ display: "inline-flex", padding: 3, borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)" }}>
                        {[
                            { id: "month", label: "Viewed Month" },
                            { id: "all", label: "All History" },
                        ].map((s) => (
                            <button
                                key={s.id}
                                type="button"
                                onClick={() => { setScope(s.id); setPage(1); }}
                                style={{
                                    padding: "6px 12px",
                                    borderRadius: 8,
                                    border: "none",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    fontFamily: "inherit",
                                    background: scope === s.id ? "var(--primary-gradient)" : "transparent",
                                    color: scope === s.id ? "#FFFFFF" : "var(--text-secondary)",
                                }}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {onOpenAddTransaction && (
                            <button
                                type="button"
                                onClick={() => onOpenAddTransaction("expense")}
                                className="ss-btn ss-btn-primary ss-btn-sm ph-btn"
                                style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}
                            >
                                <LuPlus size={14} /> Add Transaction
                            </button>
                        )}
                        {onBulkImport && (
                            <button
                                type="button"
                                onClick={() => setShowImportModal(true)}
                                className="ss-btn ss-btn-secondary ss-btn-sm ph-btn"
                                style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}
                            >
                                <LuUpload size={13} /> Import CSV
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleExportCSV}
                            className="ss-btn ss-btn-secondary ss-btn-sm ph-btn"
                            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}
                        >
                            <LuDownload size={13} /> Export CSV
                        </button>
                    </div>
                </div>

                {/* Search & Dropdown Filters */}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <div style={{ position: "relative", flex: "1 1 220px", minWidth: 180 }}>
                        <LuSearch size={15} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", pointerEvents: "none" }} />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
                            placeholder="Search name, category, note, account..."
                            className="ss-input"
                            style={{ paddingLeft: 36 }}
                        />
                    </div>

                    <div style={{ width: 155, flexShrink: 0 }}>
                        <CustomDropdown
                            value={filterType}
                            onChange={v => { setFilterType(v); setPage(1); }}
                            options={[
                                { value: "All", label: "All Types" },
                                ...TRANSACTION_TYPES.map((t) => ({ value: t.id, label: t.label })),
                            ]}
                        />
                    </div>

                    <div style={{ width: 150, flexShrink: 0 }}>
                        <CustomDropdown
                            value={filterCat}
                            onChange={v => { setFilterCat(v); setPage(1); }}
                            options={filterCategories}
                        />
                    </div>

                    {financialAccounts.length > 0 && (
                        <div style={{ width: 155, flexShrink: 0 }}>
                            <CustomDropdown
                                value={filterAccountId}
                                onChange={v => { setFilterAccountId(v); setPage(1); }}
                                options={accountOptions}
                            />
                        </div>
                    )}

                    <div style={{ width: 165, flexShrink: 0 }}>
                        <CustomDropdown
                            value={sortBy}
                            onChange={v => { setSortBy(v); setPage(1); }}
                            options={SORT_OPTIONS}
                        />
                    </div>
                </div>

                {/* Date Range Row + Summary */}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)" }}>Date Range:</span>
                        <input
                            type="date"
                            aria-label="From date"
                            value={dateFrom}
                            onChange={e => { setDateFrom(e.target.value); setPage(1); }}
                            className="ss-input"
                            style={{ width: 145, padding: "6px 10px", fontSize: 12 }}
                        />
                        <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>to</span>
                        <input
                            type="date"
                            aria-label="To date"
                            value={dateTo}
                            onChange={e => { setDateTo(e.target.value); setPage(1); }}
                            className="ss-input"
                            style={{ width: 145, padding: "6px 10px", fontSize: 12 }}
                        />
                        {isFiltered && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="ss-btn ss-btn-ghost ph-btn"
                                style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 10px", fontSize: 11 }}
                            >
                                <LuX size={13} /> Clear Filters
                            </button>
                        )}
                    </div>

                    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12 }}>
                        <span style={{ color: "var(--text-secondary)" }}>
                            Net Expenses: <strong style={{ color: "var(--danger)", fontFamily: "var(--mono-family)" }}>{currencySymbol}{Math.round(summaryTotals.netSpent).toLocaleString()}</strong>
                        </span>
                        {summaryTotals.totalIncome > 0 && (
                            <span style={{ color: "var(--text-secondary)" }}>
                                Income: <strong style={{ color: "var(--success)", fontFamily: "var(--mono-family)" }}>{currencySymbol}{Math.round(summaryTotals.totalIncome).toLocaleString()}</strong>
                            </span>
                        )}
                        {summaryTotals.totalTransfers > 0 && (
                            <span style={{ color: "var(--text-secondary)" }}>
                                Transfers/Savings: <strong style={{ color: "var(--primary)", fontFamily: "var(--mono-family)" }}>{currencySymbol}{Math.round(summaryTotals.totalTransfers).toLocaleString()}</strong>
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Transaction Log Card */}
            <div className="ss-card">
                <div className="section-header" style={{ flexWrap: "wrap", gap: 10 }}>
                    <h4>
                        Transaction Ledger
                        {filtered.length > 0 && (
                            <span className="ss-badge ss-badge-primary" style={{ marginLeft: 10, fontSize: 11 }}>
                                {filtered.length}
                            </span>
                        )}
                    </h4>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>Rows:</span>
                        <select
                            value={pageSize}
                            onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
                            aria-label="Rows per page"
                            className="ss-input"
                            style={{ width: 70, padding: "4px 8px", fontSize: 12 }}
                        >
                            {[15, 20, 35, 50].map((n) => (
                                <option key={n} value={n}>{n}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {pagedItems.length === 0 ? (
                    <EmptyState
                        icon={<LuReceipt size={28} />}
                        title={isFiltered ? "No matching transactions" : "No transactions yet"}
                        description={isFiltered
                            ? "Try adjusting your search, date range, or category/account filters."
                            : "Add a transaction or import a CSV file to build your financial ledger."}
                        action={isFiltered ? { label: "Clear Filters", onClick: resetFilters } : undefined}
                        height="220px"
                    />
                ) : (
                    <>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {pagedItems.map((tx, idx) => {
                                const txType = normalizeTransactionType(tx);
                                const typeMeta = TYPE_META[txType] || TYPE_META.expense;
                                const catInfo = allCategoriesMap[tx.category] || { icon: "LuCreditCard", color: "var(--primary)" };
                                const txSymbol = tx.currency ? getCurrencySymbol(tx.currency) : currencySymbol;

                                let sign = "-";
                                let amountColor = "var(--danger)";
                                if (txType === "income" || txType === "interest" || txType === "dividend" || txType === "refund") {
                                    sign = "+";
                                    amountColor = "var(--success)";
                                } else if (txType === "transfer" || txType === "savings_contribution" || txType === "investment_contribution" || txType === "debt_repayment") {
                                    sign = txType === "savings_contribution" ? "+" : "⇄ ";
                                    amountColor = txType === "savings_contribution" ? "var(--success)" : "var(--primary)";
                                }

                                return (
                                    <div
                                        key={`${tx.recordSource || "e"}-${tx.id || idx}`}
                                        className="ph-row"
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            padding: "11px 14px",
                                            background: "var(--input-bg)",
                                            border: "1px solid var(--card-border)",
                                            borderRadius: "var(--radius-md)",
                                            gap: 12,
                                        }}
                                    >
                                        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}>
                                            <div style={{
                                                width: 36, height: 36, borderRadius: "var(--radius-md)",
                                                background: (catInfo.color || "var(--primary)") + "18",
                                                display: "flex", alignItems: "center", justifyContent: "center",
                                                color: catInfo.color || "var(--primary)", flexShrink: 0,
                                            }}>
                                                <CategoryIcon icon={catInfo.icon} size={16} />
                                            </div>

                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                                    <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                        {tx.name || tx.source || tx.category}
                                                    </span>
                                                    {txType !== "expense" && (
                                                        <span style={{ fontSize: 9, fontWeight: 800, padding: "2px 6px", borderRadius: 4, background: "rgba(99,102,241,0.12)", color: typeMeta.color }}>
                                                            {typeMeta.label.toUpperCase()}
                                                        </span>
                                                    )}
                                                    {tx.isRecurring && (
                                                        <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 6px", borderRadius: 4, background: "rgba(16,185,129,0.12)", color: "var(--success)" }}>
                                                            RECURRING
                                                        </span>
                                                    )}
                                                </div>

                                                <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 8px", marginTop: 3, fontSize: 11, color: "var(--text-tertiary)" }}>
                                                    <span style={{ color: catInfo.color || "var(--primary)", fontWeight: 700 }}>
                                                        {tx.category || "Others"}{tx.subCategory ? ` · ${tx.subCategory}` : ""}
                                                    </span>
                                                    <span>· {formatTxDate(tx.date)}</span>
                                                    {tx.accountName && (
                                                        <span>· {tx.accountName}{tx.toAccountName ? ` → ${tx.toAccountName}` : ""}</span>
                                                    )}
                                                    {tx.paymentMethod && <span>· {tx.paymentMethod}</span>}
                                                    {tx.note && <span style={{ fontStyle: "italic" }}>· {tx.note}</span>}
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                                            {tx.attachment?.dataUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewAttachment(tx.attachment)}
                                                    className="ph-btn"
                                                    title={`View attachment: ${tx.attachment.name}`}
                                                    style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", borderRadius: "var(--radius-sm)", width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--primary)", cursor: "pointer" }}
                                                >
                                                    <LuPaperclip size={12} />
                                                </button>
                                            )}

                                            <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--mono-family)", color: amountColor }}>
                                                {sign}{txSymbol}{Number(tx.amount || 0).toLocaleString()}
                                            </span>

                                            {onEdit && (
                                                <button
                                                    type="button"
                                                    onClick={() => onEdit(tx)}
                                                    className="ph-btn"
                                                    aria-label={`Edit transaction: ${tx.name || tx.category}`}
                                                    style={{ background: "var(--card-bg)", border: "1px solid var(--card-border)", borderRadius: "var(--radius-sm)", width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)", cursor: "pointer" }}
                                                >
                                                    <LuPencil size={12} />
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => askConfirm(`Delete "${tx.name || tx.category}"?`, () => onDelete(tx))}
                                                className="ph-btn"
                                                aria-label={`Delete transaction: ${tx.name || tx.category}`}
                                                style={{
                                                    background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.15)",
                                                    borderRadius: "var(--radius-sm)", width: 28, height: 28,
                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                    color: "var(--danger)", cursor: "pointer",
                                                }}
                                            >
                                                <LuTrash2 size={12} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Pagination Bar */}
                        {filtered.length > pageSize && (
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--card-border)", fontSize: 12 }}>
                                <span style={{ color: "var(--text-tertiary)" }}>
                                    Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)} of {filtered.length}
                                </span>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <button
                                        type="button"
                                        disabled={currentPage <= 1}
                                        onClick={() => setPage(p => Math.max(1, p - 1))}
                                        className="ss-btn ss-btn-secondary ss-btn-sm"
                                        style={{ padding: "5px 10px" }}
                                    >
                                        <LuChevronLeft size={14} /> Prev
                                    </button>
                                    <span style={{ fontWeight: 700, padding: "0 8px" }}>
                                        Page {currentPage} / {totalPages}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={currentPage >= totalPages}
                                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                        className="ss-btn ss-btn-secondary ss-btn-sm"
                                        style={{ padding: "5px 10px" }}
                                    >
                                        Next <LuChevronRight size={14} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Bulk CSV Import Modal */}
            {showImportModal && createPortal(
                <div className="ss-modal-overlay" onClick={() => setShowImportModal(false)} style={{ zIndex: 10000 }}>
                    <div className="ss-modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 560, width: "100%" }}>
                        <div className="ss-modal-header" style={{ marginBottom: 16 }}>
                            <h3 className="ss-modal-title">
                                <LuUpload style={{ color: "var(--primary)" }} /> Bulk Import Transactions (CSV)
                            </h3>
                            <button type="button" onClick={() => setShowImportModal(false)} className="ss-modal-close">
                                <LuX size={16} />
                            </button>
                        </div>

                        <p style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 0 }}>
                            Required columns: <strong>date</strong>, <strong>amount</strong>. Optional: <code>type</code>, <code>description</code>, <code>category</code>, <code>subCategory</code>, <code>account</code>, <code>paymentMethod</code>, <code>currency</code>, <code>essential</code>, <code>note</code>. Duplicate entries are automatically skipped.
                        </p>

                        <div style={{ marginBottom: 12 }}>
                            <label className="ss-btn ss-btn-secondary ss-btn-sm" style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
                                <LuUpload size={13} /> Choose CSV File
                                <input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} style={{ display: "none" }} />
                            </label>
                        </div>

                        <textarea
                            rows={6}
                            value={csvText}
                            onChange={e => setCsvText(e.target.value)}
                            placeholder={`date,type,amount,description,category,account\n2026-03-01,expense,450,Lunch,Food,Cash Wallet`}
                            className="ss-input"
                            style={{ fontFamily: "var(--mono-family)", fontSize: 11, width: "100%", marginBottom: 14 }}
                        />

                        {importPreview && (
                            <div style={{ padding: 12, borderRadius: 10, background: "var(--input-bg)", border: "1px solid var(--card-border)", marginBottom: 16, fontSize: 12, display: "flex", flexDirection: "column", gap: 6 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--success)", fontWeight: 700 }}>
                                    <LuCircleCheck size={14} /> Ready to import: {importPreview.validRows.length} transaction(s)
                                </div>
                                {importPreview.duplicates.length > 0 && (
                                    <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--warning)" }}>
                                        <LuTriangleAlert size={14} /> Duplicates skipped: {importPreview.duplicates.length}
                                    </div>
                                )}
                                {importPreview.errors.length > 0 && (
                                    <div style={{ color: "var(--danger)" }}>
                                        Skipped rows with errors: {importPreview.errors.length} (e.g. Row {importPreview.errors[0].rowNumber}: {importPreview.errors[0].reason})
                                    </div>
                                )}
                            </div>
                        )}

                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                            <button type="button" onClick={() => setShowImportModal(false)} className="ss-btn ss-btn-secondary ss-btn-sm">
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isImporting || !importPreview?.validRows?.length}
                                onClick={confirmBulkImport}
                                className="ss-btn ss-btn-primary ss-btn-sm"
                            >
                                {isImporting ? "Importing..." : `Import ${importPreview?.validRows?.length || 0} Row(s)`}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Receipt Attachment Viewer Modal */}
            {previewAttachment && createPortal(
                <div className="ss-modal-overlay" onClick={() => setPreviewAttachment(null)} style={{ zIndex: 10000 }}>
                    <div className="ss-modal-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 500, width: "100%" }}>
                        <div className="ss-modal-header" style={{ marginBottom: 14 }}>
                            <h3 className="ss-modal-title">{previewAttachment.name || "Receipt Attachment"}</h3>
                            <button type="button" onClick={() => setPreviewAttachment(null)} className="ss-modal-close">
                                <LuX size={16} />
                            </button>
                        </div>
                        {previewAttachment.mimeType?.startsWith("image/") ? (
                            <img src={previewAttachment.dataUrl} alt={previewAttachment.name} style={{ width: "100%", borderRadius: 12, maxHeight: "65vh", objectFit: "contain" }} />
                        ) : (
                            <div style={{ textAlign: "center", padding: 20 }}>
                                <a href={previewAttachment.dataUrl} download={previewAttachment.name || "receipt"} className="ss-btn ss-btn-primary ss-btn-sm">
                                    Download {previewAttachment.name || "Attachment"}
                                </a>
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
