import { useMemo } from "react";
import { calculateYearlySummary } from "../utils/financeCalculations";

/**
 * useYearlyAnalytics
 *
 * Computes per-month stats, financial health score, and year-end forecast
 * using shared calculation rules (excluding savings transfers from expenses).
 *
 * @param {object} allUserData   Full Firestore user document
 * @param {number} viewYear      Currently viewed year (4-digit)
 * @returns {{ monthlyStats, healthScore, forecast }}
 */
export function useYearlyAnalytics(allUserData, viewYear) {
    return useMemo(
        () => calculateYearlySummary(allUserData, viewYear),
        [allUserData, viewYear]
    );
}
