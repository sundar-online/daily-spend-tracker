import { useState, useCallback, useMemo, useEffect } from 'react';
import {
    fetchAllCreditCardData,
    createCard,
    updateCard,
    deleteCard,
    recordCardPayment,
    insertCreditCardTransaction,
    createEmi,
    markEmiMonthPaid,
    closeEmi,
    deleteEmi,
    createRewardEntry,
} from '../utils/creditCardStorage';

/**
 * useCreditCards — Standalone hook for Credit Card module.
 *
 * Intentionally kept separate from useExpenseManager to avoid
 * touching existing state management and causing regressions.
 *
 * @param {string|null} userId   — Firebase UID from the parent component
 * @param {Function}    showToast
 * @param {Function}    askConfirm
 */
export function useCreditCards(userId, showToast, askConfirm) {
    const [cards, setCards]                       = useState([]);
    const [cardBills, setCardBills]               = useState({});
    const [cardTransactions, setCardTransactions] = useState({});
    const [emis, setEmis]                         = useState({});
    const [rewardHistory, setRewardHistory]       = useState({});
    const [loading, setLoading]                   = useState(false);

    // ── Load all data ─────────────────────────────────────────
    const loadAll = useCallback(async () => {
        if (!userId) return;
        setLoading(true);
        try {
            const data = await fetchAllCreditCardData(userId);
            setCards(data.cards);
            setCardBills(data.cardBills);
            setCardTransactions(data.cardTransactions);
            setEmis(data.emis);
            setRewardHistory(data.rewardHistory);
        } catch (err) {
            console.error('[useCreditCards] Failed to load:', err);
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        if (userId) {
            loadAll();
        } else {
            setCards([]);
            setCardBills({});
            setCardTransactions({});
            setEmis({});
            setRewardHistory({});
        }
    }, [userId, loadAll]);

    // ── Derived KPI aggregates ────────────────────────────────
    const {
        totalCreditLimit,
        totalOutstanding,
        totalAvailableCredit,
        avgUtilization,
        upcomingDueCard,
        totalCashback,
        totalRewardPoints,
    } = useMemo(() => {
        if (!cards.length) return {
            totalCreditLimit: 0, totalOutstanding: 0, totalAvailableCredit: 0,
            avgUtilization: 0, upcomingDueCard: null, totalCashback: 0, totalRewardPoints: 0,
        };

        const totalCreditLimit    = cards.reduce((s, c) => s + (c.creditLimit || 0), 0);
        const totalOutstanding    = cards.reduce((s, c) => s + (c.outstandingBalance || 0), 0);
        const totalAvailableCredit = totalCreditLimit - totalOutstanding;
        const avgUtilization      = totalCreditLimit > 0
            ? Math.round((totalOutstanding / totalCreditLimit) * 100)
            : 0;
        const totalCashback       = cards.reduce((s, c) => s + (c.cashbackEarned || 0), 0);
        const totalRewardPoints   = cards.reduce((s, c) => s + (c.rewardPoints || 0), 0);

        // Find card with nearest upcoming due date
        const today = new Date();
        let upcomingDueCard = null;
        let minDays = Infinity;
        cards.forEach(card => {
            if (!card.dueDate) return;
            const due = card.dueDate; // day of month 1–31
            // Find next occurrence of this day
            let candidate = new Date(today.getFullYear(), today.getMonth(), due);
            if (candidate <= today) {
                candidate = new Date(today.getFullYear(), today.getMonth() + 1, due);
            }
            const days = Math.ceil((candidate - today) / (1000 * 60 * 60 * 24));
            if (days < minDays) {
                minDays = days;
                upcomingDueCard = { ...card, daysUntilDue: days };
            }
        });

        return { totalCreditLimit, totalOutstanding, totalAvailableCredit, avgUtilization, upcomingDueCard, totalCashback, totalRewardPoints };
    }, [cards]);

    // ── Actions ───────────────────────────────────────────────

    const addCard = useCallback(async (payload) => {
        try {
            await createCard(userId, payload);
            await loadAll();
            showToast('Credit card added successfully!', 'success');
        } catch (err) {
            console.error('[useCreditCards] addCard:', err);
            showToast('Failed to add card. Please try again.', 'error');
        }
    }, [userId, loadAll, showToast]);

    const editCard = useCallback(async (cardId, payload) => {
        try {
            await updateCard(userId, cardId, payload);
            await loadAll();
            showToast('Card updated successfully!', 'success');
        } catch (err) {
            console.error('[useCreditCards] editCard:', err);
            showToast('Failed to update card. Please try again.', 'error');
        }
    }, [userId, loadAll, showToast]);

    const removeCard = useCallback((cardId) => {
        askConfirm(
            'This will freeze the card and hide it from your dashboard. All transaction history will be preserved.',
            async () => {
                try {
                    await deleteCard(userId, cardId);
                    await loadAll();
                    showToast('Card removed.', 'info');
                } catch (err) {
                    console.error('[useCreditCards] removeCard:', err);
                    showToast('Failed to remove card.', 'error');
                }
            },
            { title: 'Remove Credit Card', isDestructive: true, confirmText: 'Remove Card' }
        );
    }, [userId, loadAll, showToast, askConfirm]);

    const payBill = useCallback(async (payload) => {
        try {
            await recordCardPayment(userId, payload);
            // If there's a current bill, upsert its status
            if (payload.billId) {
                // handled inside recordCardPayment
            }
            await loadAll();
            showToast('Payment recorded successfully!', 'success');
        } catch (err) {
            console.error('[useCreditCards] payBill:', err);
            showToast('Failed to record payment.', 'error');
        }
    }, [userId, loadAll, showToast]);

    const addCardTransaction = useCallback(async (payload) => {
        try {
            await insertCreditCardTransaction(userId, payload);
            await loadAll();
        } catch (err) {
            console.error('[useCreditCards] addCardTransaction:', err);
        }
    }, [userId, loadAll]);

    const addEmi = useCallback(async (payload) => {
        try {
            await createEmi(userId, payload);
            await loadAll();
            showToast('EMI created!', 'success');
        } catch (err) {
            console.error('[useCreditCards] addEmi:', err);
            showToast('Failed to create EMI.', 'error');
        }
    }, [userId, loadAll, showToast]);

    const payEmiMonth = useCallback(async (emiId, currentPaidMonths, totalMonths) => {
        try {
            if (currentPaidMonths + 1 >= totalMonths) {
                await closeEmi(userId, emiId);
                showToast('EMI fully paid off!', 'success');
            } else {
                await markEmiMonthPaid(userId, emiId, currentPaidMonths);
                showToast('EMI month marked as paid.', 'success');
            }
            await loadAll();
        } catch (err) {
            console.error('[useCreditCards] payEmiMonth:', err);
            showToast('Failed to update EMI.', 'error');
        }
    }, [userId, loadAll, showToast]);

    const removeEmi = useCallback((emiId) => {
        askConfirm(
            'Delete this EMI record? This action cannot be undone.',
            async () => {
                try {
                    await deleteEmi(userId, emiId);
                    await loadAll();
                    showToast('EMI record deleted.', 'info');
                } catch {
                    showToast('Failed to delete EMI.', 'error');
                }
            },
            { title: 'Delete EMI', isDestructive: true, confirmText: 'Delete' }
        );
    }, [userId, loadAll, showToast, askConfirm]);

    const redeemReward = useCallback(async (payload) => {
        try {
            await createRewardEntry(userId, payload);
            await loadAll();
            showToast('Reward redeemed!', 'success');
        } catch (err) {
            console.error('[useCreditCards] redeemReward:', err);
            showToast('Failed to record redemption.', 'error');
        }
    }, [userId, loadAll, showToast]);

    return {
        // Data
        cards,
        cardBills,
        cardTransactions,
        emis,
        rewardHistory,
        loading,
        // KPIs
        totalCreditLimit,
        totalOutstanding,
        totalAvailableCredit,
        avgUtilization,
        upcomingDueCard,
        totalCashback,
        totalRewardPoints,
        // Actions
        addCard,
        editCard,
        removeCard,
        payBill,
        addCardTransaction,
        addEmi,
        payEmiMonth,
        removeEmi,
        redeemReward,
        refreshCards: loadAll,
    };
}
