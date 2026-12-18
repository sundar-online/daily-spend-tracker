// ── Currency & Display Formatters ────────────────────────────────────────────

/**
 * Derive currency symbol from a currency code string.
 * @param {"INR"|"USD"|"EUR"|"GBP"} code
 * @returns {string} symbol
 */
export function getCurrencySymbol(code) {
    if (code === "USD") return "$";
    if (code === "EUR") return "€";
    if (code === "GBP") return "£";
    return "₹"; // default INR
}

/**
 * Format an absolute numeric amount with the currency symbol.
 * Rounds to nearest integer and uses locale thousands separator.
 * @param {number} amount
 * @param {string} symbol  e.g. "₹"
 * @returns {string}  e.g. "₹1,23,456"
 */
export function fmt(amount, symbol = "₹") {
    return `${symbol}${Math.abs(Math.round(amount)).toLocaleString()}`;
}

/**
 * Format a percentage to one decimal place.
 * @param {number} value  0-100
 * @returns {string}  e.g. "72.5%"
 */
export function fmtPct(value) {
    return `${Number(value).toFixed(1)}%`;
}

/**
 * Return a short month label like "Jun 2025".
 * @param {number} mIdx  0-based month index
 * @param {number} year
 * @returns {string}
 */
export function monthLabel(mIdx, year) {
    const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${MONTHS_SHORT[mIdx]} ${year}`;
}

/**
 * Format a Date object as local YYYY-MM-DD (avoiding UTC midnight shift).
 * @param {Date} [date]
 * @returns {string}
 */
export function toLocalDateString(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}
