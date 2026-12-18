import {
    buildTransactionFingerprint,
    deriveMonthKeyFromDate,
    generateStableId,
    normalizeTransactionType,
} from "./financeCalculations";
import { toLocalDateString } from "./formatters";

const CSV_HEADERS = [
    "txId",
    "date",
    "type",
    "amount",
    "currency",
    "description",
    "category",
    "subCategory",
    "account",
    "toAccount",
    "paymentMethod",
    "essential",
    "note",
];

function escapeCsvCell(value) {
    const str = String(value ?? "");
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

/**
 * Serialize unified transactions into RFC 4180 CSV text.
 */
export function exportTransactionsToCSV(transactions = []) {
    const lines = [CSV_HEADERS.join(",")];
    (transactions || []).forEach((tx) => {
        const row = [
            tx.txId || tx.id || "",
            tx.date || "",
            normalizeTransactionType(tx),
            Number(tx.amount || 0),
            tx.currency || "INR",
            tx.name || tx.source || "",
            tx.category || "",
            tx.subCategory || "",
            tx.accountName || "",
            tx.toAccountName || "",
            tx.paymentMethod || "",
            tx.essential === true ? "true" : tx.essential === false ? "false" : "",
            tx.note || "",
        ].map(escapeCsvCell);
        lines.push(row.join(","));
    });
    return lines.join("\n");
}

/**
 * Parse a single CSV line handling quoted fields and escaped quotes ("").
 */
function parseCsvLine(line) {
    const cells = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i += 1;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === "," && !inQuotes) {
            cells.push(current.trim());
            current = "";
        } else {
            current += ch;
        }
    }
    cells.push(current.trim());
    return cells;
}

function normalizeHeader(h) {
    return String(h || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function mapRawType(rawType) {
    const normalized = String(rawType || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (!normalized) return "expense";
    const aliases = {
        expense: "expense",
        debit: "expense",
        income: "income",
        credit: "income",
        salary: "income",
        savings: "savings_contribution",
        savings_contribution: "savings_contribution",
        investment: "investment_contribution",
        investment_contribution: "investment_contribution",
        transfer: "transfer",
        refund: "refund",
        debt_repayment: "debt_repayment",
        loan_repayment: "debt_repayment",
        interest: "interest",
        dividend: "dividend",
    };
    return aliases[normalized] || "expense";
}

function normalizeDateCell(rawDate) {
    const trimmed = String(rawDate || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const dmyMatch = trimmed.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (dmyMatch) {
        return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
        return toLocalDateString(parsed);
    }
    return "";
}

/**
 * Parse CSV text into validated, deduplicated transaction import candidates.
 */
export function parseTransactionsCSV(
    csvText,
    existingTransactions = [],
    { defaultCurrency = "INR", accounts = [] } = {}
) {
    const rawLines = String(csvText || "")
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .split("\n")
        .filter((l) => l.trim() !== "");

    if (rawLines.length < 2) {
        return {
            validRows: [],
            duplicates: [],
            errors: [{ rowNumber: 1, reason: "CSV must contain a header row and at least one data row." }],
        };
    }

    const headerCells = parseCsvLine(rawLines[0]).map(normalizeHeader);
    const colIndex = {
        txId: headerCells.findIndex((h) => h === "txid" || h === "id" || h === "transactionid"),
        date: headerCells.findIndex((h) => h === "date" || h === "transactiondate" || h === "txdate"),
        type: headerCells.findIndex((h) => h === "type" || h === "transactiontype"),
        amount: headerCells.findIndex((h) => h === "amount" || h === "value"),
        currency: headerCells.findIndex((h) => h === "currency"),
        description: headerCells.findIndex((h) => h === "description" || h === "name" || h === "source" || h === "title"),
        category: headerCells.findIndex((h) => h === "category"),
        subCategory: headerCells.findIndex((h) => h === "subcategory" || h === "sub"),
        account: headerCells.findIndex((h) => h === "account" || h === "accountname"),
        toAccount: headerCells.findIndex((h) => h === "toaccount" || h === "toaccountname"),
        paymentMethod: headerCells.findIndex((h) => h === "paymentmethod" || h === "method"),
        essential: headerCells.findIndex((h) => h === "essential"),
        note: headerCells.findIndex((h) => h === "note" || h === "notes"),
    };

    if (colIndex.date === -1 || colIndex.amount === -1) {
        return {
            validRows: [],
            duplicates: [],
            errors: [{ rowNumber: 1, reason: "Missing required CSV columns: 'date' and 'amount'." }],
        };
    }

    const existingFpSet = new Set(
        (existingTransactions || []).map((tx) => buildTransactionFingerprint(tx))
    );
    const existingTxIdSet = new Set(
        (existingTransactions || []).map((tx) => tx?.txId).filter(Boolean)
    );
    const accountByName = new Map(
        (accounts || []).map((a) => [String(a.name || "").trim().toLowerCase(), a])
    );

    const validRows = [];
    const duplicates = [];
    const errors = [];

    for (let i = 1; i < rawLines.length; i++) {
        const rowNumber = i + 1;
        const cells = parseCsvLine(rawLines[i]);
        const getVal = (idx) => (idx >= 0 && idx < cells.length ? cells[idx] : "");

        const date = normalizeDateCell(getVal(colIndex.date));
        const amount = Number(String(getVal(colIndex.amount)).replace(/[^0-9.-]/g, ""));
        if (!date) {
            errors.push({ rowNumber, reason: `Invalid or missing date "${getVal(colIndex.date)}"` });
            continue;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
            errors.push({ rowNumber, reason: `Invalid or non-positive amount "${getVal(colIndex.amount)}"` });
            continue;
        }

        const type = mapRawType(getVal(colIndex.type));
        const description = getVal(colIndex.description) || getVal(colIndex.subCategory) || getVal(colIndex.category) || "Imported Transaction";
        const defaultCategory = type === "income" || type === "interest" || type === "dividend"
            ? "Others"
            : type === "savings_contribution"
                ? "Savings"
                : "Others";
        const category = getVal(colIndex.category) || defaultCategory;
        const subCategory = getVal(colIndex.subCategory) || description;
        const accountRaw = getVal(colIndex.account);
        const toAccountRaw = getVal(colIndex.toAccount);
        const matchedAccount = accountRaw ? accountByName.get(accountRaw.toLowerCase()) : null;
        const matchedToAccount = toAccountRaw ? accountByName.get(toAccountRaw.toLowerCase()) : null;
        const rawEssential = getVal(colIndex.essential).toLowerCase();

        const txCandidate = {
            txId: getVal(colIndex.txId) || generateStableId("imp"),
            date,
            monthKey: deriveMonthKeyFromDate(date),
            type,
            amount,
            currency: (getVal(colIndex.currency) || defaultCurrency).toUpperCase(),
            name: description,
            source: description,
            category,
            subCategory,
            accountId: matchedAccount?.id || "",
            accountName: matchedAccount?.name || accountRaw,
            toAccountId: matchedToAccount?.id || "",
            toAccountName: matchedToAccount?.name || toAccountRaw,
            paymentMethod: getVal(colIndex.paymentMethod),
            essential: rawEssential === "true" ? true : rawEssential === "false" ? false : undefined,
            note: getVal(colIndex.note),
            recordSource: type === "income" || type === "interest" || type === "dividend" ? "income_col" : "expense_col",
        };

        const fp = buildTransactionFingerprint(txCandidate);
        if (existingTxIdSet.has(txCandidate.txId) || existingFpSet.has(fp)) {
            duplicates.push({ rowNumber, ...txCandidate });
            continue;
        }

        existingTxIdSet.add(txCandidate.txId);
        existingFpSet.add(fp);
        validRows.push(txCandidate);
    }

    return { validRows, duplicates, errors };
}
