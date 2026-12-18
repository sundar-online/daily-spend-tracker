import { useState, useEffect, useCallback, useRef } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { CURRENT_MONTH, CURRENT_YEAR, DEFAULT_CATS } from "../utils/constants";
import { monthKey } from "../utils/storage";
import { auth } from "../utils/firebaseClient";
import { toLocalDateString } from "../utils/formatters";
import { deriveMonthKeyFromDate, generateStableId } from "../utils/financeCalculations";
import {
    fetchUserData,
    upsertBudget,
    insertExpense,
    updateExpenseById,
    deleteExpenseById,
    bulkInsertTransactions,
    upsertCategories,
    saveAllNotes,
    createRecurringExpense,
    updateRecurringExpense,
    deleteRecurringExpense,
    generateRecurringExpensesForMonth,
    createSavingsGoal,
    updateSavingsGoal,
    addSavingsContribution,
    deleteSavingsGoal,
    ensureMonthInitialized,
    createInvestment,
    updateInvestment,
    updateInvestmentValuation,
    deleteInvestment,
    createInvestmentTransaction,
    deleteInvestmentTransaction,
    createAsset,
    updateAsset,
    deleteAsset,
    createLiability,
    updateLiability,
    deleteLiability,
    updateAccountBalances,
    createFinancialAccount,
    updateFinancialAccount,
    deleteFinancialAccount,
    reconcileFinancialAccount,
    upsertBudgetSettings,
    saveMoneyDistribution,
    clearAllUserData,
} from "../utils/firebaseStorage";
import {
    addIncomeEntry as fbAddIncomeEntry,
    updateIncomeEntry as fbUpdateIncomeEntry,
    deleteIncomeEntry as fbDeleteIncomeEntry,
} from "../utils/incomeStorage";
import {
    insertCreditCardTransaction,
    decrementCardBalance,
    deleteCardTransactionByExpenseId,
} from "../utils/creditCardStorage";

/**
 * Custom hook that encapsulates all the app-level state management:
 * user auth, budget operations, expense CRUD, categories, and notes.
 * Powered by Firebase Auth + Firestore.
 */
export function useExpenseManager() {
    const [user, setUser] = useState(null);        // { id, email }
    const [screen, setScreen] = useState("auth");
    const [allUserData, setAllUserData] = useState(null);
    const [loading, setLoading] = useState(true);   // initial session check

    // Custom alerts and confirmation states
    const [toasts, setToasts] = useState([]);
    const [confirmDialog, setConfirmDialog] = useState(null);

    // Deduplication refs to prevent double-loads on auth state changes / month switches
    const activeLoadRef = useRef({ uid: null, promise: null });
    const recurringCheckedRef = useRef(new Set());
    const initializedMonthsRef = useRef(new Set());

    const showToast = useCallback((message, type = "info") => {
        const id = Date.now() + Math.random();
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, 4000);
    }, []);

    const removeToast = useCallback((id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    const askConfirm = useCallback((message, onConfirm, options = {}) => {
        const isDestructive = options.isDestructive ?? (
            message.toLowerCase().includes("delete") ||
            message.toLowerCase().includes("remove")
        );
        setConfirmDialog({
            message,
            title: options.title || "Confirm Action",
            confirmText: options.confirmText || "Confirm",
            cancelText: options.cancelText || "Cancel",
            isDestructive,
            onConfirm: () => {
                onConfirm();
                setConfirmDialog(null);
            },
            onCancel: () => {
                if (options.onCancel) options.onCancel();
                setConfirmDialog(null);
            }
        });
    }, []);

    const closeConfirm = useCallback(() => {
        setConfirmDialog(null);
    }, []);

    // Load user data from Firestore (deduplicated per concurrent uid load)
    const loadData = useCallback(async (userId, { force = false } = {}) => {
        if (!userId) return null;
        if (!force && activeLoadRef.current.uid === userId && activeLoadRef.current.promise) {
            return activeLoadRef.current.promise;
        }

        const run = (async () => {
            try {
                let data = await fetchUserData(userId);
                const curKey = monthKey(CURRENT_MONTH, CURRENT_YEAR);
                if (!data.months?.[curKey]?.budget) {
                    const initRes = await ensureMonthInitialized(
                        userId,
                        CURRENT_MONTH,
                        CURRENT_YEAR,
                        data.months || {}
                    );
                    if (initRes.months) {
                        data = { ...data, months: initRes.months };
                    }
                }
                Object.keys(data.months || {}).forEach(k => {
                    if (data.months[k]?.budget) initializedMonthsRef.current.add(k);
                });
                setAllUserData(data);
                setScreen("dashboard");
                return data;
            } catch (err) {
                console.error("Failed to load data:", err);
                showToast("Failed to load data from server. Check your connection and retry.", "error");
                return null;
            } finally {
                if (activeLoadRef.current.uid === userId) {
                    activeLoadRef.current = { uid: null, promise: null };
                }
            }
        })();

        activeLoadRef.current = { uid: userId, promise: run };
        return run;
    }, [showToast]);

    // Firebase Auth — onAuthStateChanged handles session restore automatically
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                const u = { id: firebaseUser.uid, email: firebaseUser.email };
                setUser(u);
                await loadData(u.id);
            } else {
                setUser(null);
                setScreen("auth");
                setAllUserData(null);
                recurringCheckedRef.current.clear();
                initializedMonthsRef.current.clear();
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, [loadData]);

    const login = async (authUser) => {
        // onAuthStateChanged fires automatically; deduplicated loadData ensures only 1 fetch runs
        setUser(authUser);
        setLoading(true);
        await loadData(authUser.id);
        setLoading(false);
    };

    const logout = async () => {
        await signOut(auth);
    };

    const saveBudget = async (budget) => {
        if (!user) return;
        try {
            const targetMonth = typeof budget.month === "number" ? budget.month : CURRENT_MONTH;
            const targetYear = typeof budget.year === "number" ? budget.year : CURRENT_YEAR;
            const normalizedBudget = { ...budget, month: targetMonth, year: targetYear };
            const res = await upsertBudget(user.id, normalizedBudget, allUserData?.months || null);
            if (res.updatedMonths) {
                setAllUserData(prev => prev ? { ...prev, months: res.updatedMonths } : prev);
            } else {
                await loadData(user.id, { force: true });
            }
            setScreen("dashboard");
            showToast("Budget saved successfully!", "success");
        } catch (err) {
            console.error("Failed to save budget:", err);
            showToast("Failed to save budget: " + (err.message || JSON.stringify(err)), "error");
        }
    };

    const addExpense = async (expense) => {
        if (!user) return null;
        try {
            const txType = expense.type || (expense.category === "Savings" ? "savings_contribution" : "expense");
            const isIncomeType = txType === "income" || txType === "interest" || txType === "dividend";

            if (isIncomeType) {
                const createdIncome = await fbAddIncomeEntry(user.id, {
                    ...expense,
                    type: txType,
                    source: expense.name || expense.source || expense.category || "Income",
                });
                setAllUserData(prev => prev ? {
                    ...prev,
                    incomeEntries: [createdIncome, ...(prev.incomeEntries || [])],
                } : prev);
                showToast("Income transaction added!", "success");
                return { income: createdIncome, creditCardLinked: false };
            }

            const key = deriveMonthKeyFromDate(expense.date, CURRENT_MONTH, CURRENT_YEAR);

            // If adding a new subcategory, update custom categories first
            let nextCustomCategories = allUserData?.customCategories || null;
            if (expense.isNewSub) {
                const currentCats = allUserData?.customCategories || {};
                const base = DEFAULT_CATS[expense.category]
                    ? { ...DEFAULT_CATS[expense.category] }
                    : { icon: "💳", color: "#f97316", subs: [] };
                const existing = currentCats[expense.category]
                    ? { ...currentCats[expense.category], subs: [...(currentCats[expense.category].subs || [])] }
                    : { ...base, subs: [...(base.subs || [])] };
                if (!existing.subs.includes(expense.subCategory)) {
                    existing.subs.push(expense.subCategory);
                }
                nextCustomCategories = { ...currentCats, [expense.category]: existing };
                await upsertCategories(user.id, nextCustomCategories);
            }

            const created = await insertExpense(user.id, { ...expense, type: txType }, key, allUserData?.months || null);

            // Link Credit Card transaction + bill update if payment method is Credit Card
            let creditCardLinked = false;
            if (expense.paymentMethod === "Credit Card" && expense.cardId) {
                await insertCreditCardTransaction(user.id, {
                    cardId: expense.cardId,
                    expenseId: created.id,
                    amount: created.amount,
                    merchantName: expense.merchantName || expense.name || expense.subCategory || "",
                    category: expense.category,
                    date: expense.date,
                    billMonth: key,
                });
                creditCardLinked = true;
            }

            if (created.updatedMonths) {
                setAllUserData(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        ...(nextCustomCategories ? { customCategories: nextCustomCategories } : {}),
                        months: created.updatedMonths,
                    };
                });
            } else {
                await loadData(user.id, { force: true });
            }

            showToast("Transaction added successfully!", "success");
            return { expense: created, creditCardLinked };
        } catch (err) {
            console.error("Failed to add transaction:", err);
            showToast("Failed to add transaction. Please try again.", "error");
            return null;
        }
    };

    const editTransaction = async (updatedTx, originalTx = null) => {
        if (!user || !updatedTx?.id) return null;
        try {
            const origSource = originalTx?.recordSource || updatedTx.recordSource || "expense_col";
            const nextType = updatedTx.type || (updatedTx.category === "Savings" ? "savings_contribution" : "expense");
            const nextIsIncome = nextType === "income" || nextType === "interest" || nextType === "dividend";
            const origIsIncome = origSource === "income_col";

            // Case A: Both original & updated belong in incomeEntries
            if (origIsIncome && nextIsIncome) {
                const updatedInc = await fbUpdateIncomeEntry(user.id, updatedTx.id, {
                    ...updatedTx,
                    type: nextType,
                    source: updatedTx.name || updatedTx.source || "",
                });
                setAllUserData(prev => prev ? {
                    ...prev,
                    incomeEntries: (prev.incomeEntries || []).map(e =>
                        e.id === updatedTx.id ? { ...e, ...updatedInc } : e
                    ),
                } : prev);
                showToast("Transaction updated!", "success");
                return { updated: updatedInc, creditCardLinked: false };
            }

            // Case B: Switched between incomeEntries <-> expenses collections
            if (origIsIncome && !nextIsIncome) {
                await fbDeleteIncomeEntry(user.id, updatedTx.id);
                const key = deriveMonthKeyFromDate(updatedTx.date, CURRENT_MONTH, CURRENT_YEAR);
                const created = await insertExpense(user.id, { ...updatedTx, type: nextType }, key, allUserData?.months || null);
                setAllUserData(prev => prev ? {
                    ...prev,
                    incomeEntries: (prev.incomeEntries || []).filter(e => e.id !== updatedTx.id),
                    months: created.updatedMonths || prev.months,
                } : prev);
                showToast("Transaction updated!", "success");
                return { updated: created, creditCardLinked: false };
            }

            if (!origIsIncome && nextIsIncome) {
                const oldKey = originalTx?.monthKey || updatedTx.monthKey;
                let creditCardLinked = false;
                if (originalTx?.paymentMethod === "Credit Card" && originalTx?.cardId) {
                    await decrementCardBalance(user.id, originalTx.cardId, originalTx.amount);
                    await deleteCardTransactionByExpenseId(user.id, updatedTx.id);
                    creditCardLinked = true;
                }
                const afterDeleteMonths = await deleteExpenseById(user.id, updatedTx.id, oldKey, allUserData?.months || null);
                const createdInc = await fbAddIncomeEntry(user.id, {
                    ...updatedTx,
                    type: nextType,
                    source: updatedTx.name || updatedTx.source || "",
                });
                setAllUserData(prev => prev ? {
                    ...prev,
                    months: afterDeleteMonths || prev.months,
                    incomeEntries: [createdInc, ...(prev.incomeEntries || [])],
                } : prev);
                showToast("Transaction updated!", "success");
                return { updated: createdInc, creditCardLinked };
            }

            // Case C: Stayed in expenses collection (supports cross-month date moves)
            const oldKey = originalTx?.monthKey || updatedTx.monthKey;
            const res = await updateExpenseById(
                user.id,
                updatedTx.id,
                oldKey,
                { ...updatedTx, type: nextType },
                allUserData?.months || null
            );

            // Reconcile credit card link if card, method, amount, or date changed
            let creditCardLinked = false;
            const wasCC = originalTx?.paymentMethod === "Credit Card" && originalTx?.cardId;
            const isCC = updatedTx.paymentMethod === "Credit Card" && updatedTx.cardId;
            if (wasCC && (!isCC || originalTx.cardId !== updatedTx.cardId || Number(originalTx.amount) !== Number(updatedTx.amount) || originalTx.date !== updatedTx.date)) {
                await decrementCardBalance(user.id, originalTx.cardId, originalTx.amount);
                await deleteCardTransactionByExpenseId(user.id, updatedTx.id);
                creditCardLinked = true;
            }
            if (isCC && (!wasCC || originalTx.cardId !== updatedTx.cardId || Number(originalTx.amount) !== Number(updatedTx.amount) || originalTx.date !== updatedTx.date)) {
                const newKey = deriveMonthKeyFromDate(updatedTx.date, CURRENT_MONTH, CURRENT_YEAR);
                await insertCreditCardTransaction(user.id, {
                    cardId: updatedTx.cardId,
                    expenseId: updatedTx.id,
                    amount: Number(updatedTx.amount),
                    merchantName: updatedTx.merchantName || updatedTx.name || updatedTx.subCategory || "",
                    category: updatedTx.category,
                    date: updatedTx.date,
                    billMonth: newKey,
                });
                creditCardLinked = true;
            }

            if (res.updatedMonths) {
                setAllUserData(prev => prev ? { ...prev, months: res.updatedMonths } : prev);
            } else {
                await loadData(user.id, { force: true });
            }
            showToast("Transaction updated!", "success");
            return { updated: res, creditCardLinked };
        } catch (err) {
            console.error("Failed to edit transaction:", err);
            showToast("Failed to update transaction. Please try again.", "error");
            return null;
        }
    };

    const deleteTransaction = async (tx) => {
        if (!tx) return null;
        if (tx.recordSource === "income_col") {
            await deleteIncomeEntryAction(tx.id);
            return { deleted: true, creditCardLinked: false };
        }
        return await deleteExpense(tx.id, tx.monthKey);
    };

    const bulkImportTransactions = async (rows) => {
        if (!user || !Array.isArray(rows) || rows.length === 0) return null;
        try {
            const res = await bulkInsertTransactions(user.id, rows, allUserData?.months || null);
            setAllUserData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    months: res.updatedMonths || prev.months,
                    incomeEntries: [...(res.insertedIncomeEntries || []), ...(prev.incomeEntries || [])],
                };
            });
            showToast(`Imported ${res.insertedCount} transaction(s) successfully!`, "success");
            return res;
        } catch (err) {
            console.error("Bulk import failed:", err);
            showToast("Failed to import CSV transactions. Please try again.", "error");
            return null;
        }
    };

    const deleteExpense = async (expenseId, targetMonthKey = null) => {
        if (!user) return null;
        try {
            let foundKey = targetMonthKey;
            let foundExpense = null;

            const monthsMap = allUserData?.months || {};
            if (foundKey && monthsMap[foundKey]?.expenses) {
                foundExpense = monthsMap[foundKey].expenses.find(e => e.id === expenseId) || null;
            }
            if (!foundExpense) {
                for (const [mKey, slice] of Object.entries(monthsMap)) {
                    const match = (slice?.expenses || []).find(e => e.id === expenseId);
                    if (match) {
                        foundKey = mKey;
                        foundExpense = match;
                        break;
                    }
                }
            }

            const key = foundKey || deriveMonthKeyFromDate(foundExpense?.date, CURRENT_MONTH, CURRENT_YEAR);
            const updatedMonths = await deleteExpenseById(
                user.id,
                expenseId,
                key,
                allUserData?.months || null
            );

            let creditCardLinked = false;
            if (foundExpense?.paymentMethod === "Credit Card" && foundExpense?.cardId) {
                await decrementCardBalance(user.id, foundExpense.cardId, foundExpense.amount);
                await deleteCardTransactionByExpenseId(user.id, expenseId);
                creditCardLinked = true;
            }

            if (updatedMonths) {
                setAllUserData(prev => prev ? { ...prev, months: updatedMonths } : prev);
            } else {
                await loadData(user.id, { force: true });
            }

            showToast("Expense deleted successfully!", "success");
            return { deleted: true, creditCardLinked };
        } catch (err) {
            console.error("Failed to delete expense:", err);
            showToast("Failed to delete expense. Please try again.", "error");
            return null;
        }
    };

    const saveCategories = async (customCats) => {
        if (!user) return;
        try {
            await upsertCategories(user.id, customCats);
            setAllUserData(prev => prev ? { ...prev, customCategories: customCats } : prev);
            showToast("Categories updated successfully!", "success");
        } catch (err) {
            console.error("Failed to save categories:", err);
            showToast("Failed to save categories. Please try again.", "error");
        }
    };

    const saveNotes = async (notes) => {
        if (!user) return;
        const previousNotes = allUserData?.notes || [];
        // Optimistically update local state immediately
        setAllUserData(prev => {
            if (!prev) return prev;
            return {
                ...prev,
                notes,
            };
        });

        try {
            await saveAllNotes(user.id, notes, previousNotes);
        } catch (err) {
            console.error("Failed to save notes:", err);
            // Rollback local state on error without full Firestore re-fetch
            setAllUserData(prev => prev ? { ...prev, notes: previousNotes } : prev);
            showToast("Failed to sync notes with the server. Please try again.", "error");
        }
    };

    const ensureRecurringForMonth = useCallback(async (month, year) => {
        if (!user) return;
        const key = monthKey(month, year);
        const rules = allUserData?.recurringExpenses || [];
        if (rules.length === 0) return;

        // Avoid repeating Firestore queries on every re-render for the same month+rules hash
        const checkSignature = `${key}::${rules.length}::${rules.map(r => `${r.id}:${r.isActive}`).join(",")}`;
        if (recurringCheckedRef.current.has(checkSignature)) return;
        recurringCheckedRef.current.add(checkSignature);

        try {
            const res = await generateRecurringExpensesForMonth(
                user.id,
                rules,
                month,
                year,
                allUserData?.months || null
            );
            if (res && res.inserted > 0) {
                setAllUserData(prev => {
                    if (!prev) return prev;
                    if (res.updatedMonths) {
                        return { ...prev, months: res.updatedMonths };
                    }
                    const prevMonths = prev.months || {};
                    const slice = prevMonths[key] || { expenses: [] };
                    return {
                        ...prev,
                        months: {
                            ...prevMonths,
                            [key]: {
                                ...slice,
                                expenses: [...res.generatedExpenses, ...(slice.expenses || [])],
                            },
                        },
                    };
                });
            }
        } catch (err) {
            recurringCheckedRef.current.delete(checkSignature);
            console.error("Failed to generate recurring expenses:", err);
        }
    }, [user, allUserData?.recurringExpenses, allUserData?.months]);

    const saveRecurringRule = async (rule) => {
        if (!user) return;
        try {
            if (rule.id) {
                await updateRecurringExpense(user.id, rule.id, rule);
                setAllUserData(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        recurringExpenses: (prev.recurringExpenses || []).map(r =>
                            r.id === rule.id ? { ...r, ...rule, amount: Number(rule.amount) } : r
                        ),
                    };
                });
                showToast("Recurring rule updated!", "success");
            } else {
                const newId = await createRecurringExpense(user.id, rule);
                const createdRule = {
                    ...rule,
                    id: newId,
                    amount: Number(rule.amount),
                    isActive: rule.isActive !== false,
                };
                setAllUserData(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        recurringExpenses: [createdRule, ...(prev.recurringExpenses || [])],
                    };
                });
                showToast("Recurring rule created!", "success");
            }
        } catch (err) {
            console.error("Failed to save recurring rule:", err);
            showToast("Failed to save recurring rule. Please try again.", "error");
        }
    };

    const removeRecurringRule = async (recurringId) => {
        if (!user) return;
        try {
            await deleteRecurringExpense(user.id, recurringId);
            setAllUserData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    recurringExpenses: (prev.recurringExpenses || []).filter(r => r.id !== recurringId),
                };
            });
            showToast("Recurring rule deleted.", "success");
        } catch (err) {
            console.error("Failed to delete recurring rule:", err);
            showToast("Failed to delete recurring rule. Please try again.", "error");
        }
    };

    const saveSavingsGoal = async (goal) => {
        if (!user) return;
        try {
            if (goal.id) {
                const updated = await updateSavingsGoal(user.id, goal.id, goal);
                setAllUserData(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        savingsGoals: (prev.savingsGoals || []).map(g =>
                            g.id === goal.id ? { ...g, ...updated } : g
                        ),
                    };
                });
                showToast("Financial goal updated!", "success");
            } else {
                const created = await createSavingsGoal(user.id, goal);
                setAllUserData(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        savingsGoals: [created, ...(prev.savingsGoals || [])],
                    };
                });
                showToast("Financial goal created successfully!", "success");
            }
        } catch (err) {
            console.error("Failed to save savings goal:", err);
            showToast("Failed to save financial goal. Please try again.", "error");
        }
    };

    const contributeToGoal = async (goalId, amount, currentSavedAmount, goalName, options = {}) => {
        if (!user) return;
        const numAmount = Number(amount);
        if (!numAmount || numAmount <= 0) {
            showToast("Enter a valid positive savings amount.", "warning");
            return;
        }
        try {
            const targetGoal = (allUserData?.savingsGoals || []).find(g => g.id === goalId);
            const targetAmt = Number(targetGoal?.targetAmount || 0);
            const nextSaved = Number(currentSavedAmount || 0) + numAmount;
            const dateStr = options.date || toLocalDateString(new Date());
            const completedNow = targetAmt > 0 && nextSaved >= targetAmt;
            const extraPatch = completedNow
                ? { status: "completed", completedAt: targetGoal?.completedAt || dateStr }
                : {};

            await addSavingsContribution(user.id, goalId, numAmount, currentSavedAmount, extraPatch);

            const key = deriveMonthKeyFromDate(dateStr, CURRENT_MONTH, CURRENT_YEAR);

            let nextCustomCategories = allUserData?.customCategories || null;
            const currentCats = allUserData?.customCategories || {};
            const existing = currentCats["Savings"]
                ? { ...currentCats["Savings"], subs: [...(currentCats["Savings"].subs || [])] }
                : { icon: "🎯", color: "#0D9488", subs: [] };
            if (!existing.subs.includes(goalName)) {
                existing.subs.push(goalName);
                nextCustomCategories = { ...currentCats, Savings: existing };
                await upsertCategories(user.id, nextCustomCategories);
            }

            const expense = {
                type: "savings_contribution",
                goalId,
                amount: numAmount,
                category: "Savings",
                subCategory: goalName,
                name: `Savings: ${goalName}`,
                note: options.note || `Savings Goal: ${goalName}`,
                date: dateStr,
                accountId: options.accountId || targetGoal?.linkedAccountId || "",
                accountName: options.accountName || "",
            };

            const created = await insertExpense(user.id, expense, key, allUserData?.months || null);

            setAllUserData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    ...(nextCustomCategories ? { customCategories: nextCustomCategories } : {}),
                    months: created.updatedMonths || prev.months,
                    savingsGoals: (prev.savingsGoals || []).map(g =>
                        g.id === goalId
                            ? {
                                ...g,
                                savedAmount: nextSaved,
                                ...(completedNow ? { status: "completed", completedAt: g.completedAt || dateStr } : {}),
                            }
                            : g
                    ),
                };
            });
            showToast(completedNow ? `Goal "${goalName}" completed!` : "Savings contribution saved!", "success");
        } catch (err) {
            console.error("Failed to add savings contribution:", err);
            showToast("Failed to add contribution. Please try again.", "error");
        }
    };

    const removeSavingsGoal = async (goalId) => {
        if (!user) return;
        try {
            await deleteSavingsGoal(user.id, goalId);
            setAllUserData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    savingsGoals: (prev.savingsGoals || []).filter(g => g.id !== goalId),
                };
            });
            showToast("Savings goal deleted.", "success");
        } catch (err) {
            console.error("Failed to delete savings goal:", err);
            showToast("Failed to delete savings goal. Please try again.", "error");
        }
    };

    const ensureMonthInitializedAction = useCallback(async (month, year) => {
        if (!user) return;
        const key = monthKey(month, year);
        if (initializedMonthsRef.current.has(key) || allUserData?.months?.[key]?.budget) {
            initializedMonthsRef.current.add(key);
            return;
        }
        initializedMonthsRef.current.add(key);
        try {
            const res = await ensureMonthInitialized(user.id, month, year, allUserData?.months || null);
            if (res.initialized && res.months) {
                setAllUserData(prev => prev ? { ...prev, months: res.months } : prev);
            }
        } catch (err) {
            initializedMonthsRef.current.delete(key);
            console.error("Failed to ensure month initialized:", err);
        }
    }, [user, allUserData?.months]);

    const saveInvestmentAction = async (investment) => {
        if (!user) return null;
        try {
            if (investment.id) {
                const updated = await updateInvestment(user.id, investment.id, investment);
                setAllUserData(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        investments: (prev.investments || []).map(i =>
                            i.id === investment.id ? { ...i, ...updated } : i
                        ),
                    };
                });
                showToast("Holding updated successfully!", "success");
                return updated;
            }
            const created = await createInvestment(user.id, investment);
            let createdInitialTx = null;
            if (Number(investment.initialAmount) > 0 || Number(investment.initialUnits) > 0) {
                createdInitialTx = await createInvestmentTransaction(user.id, {
                    holdingId: created.id,
                    holdingName: created.name,
                    type: investment.initialTxType || "buy",
                    date: investment.date || toLocalDateString(new Date()),
                    units: Number(investment.initialUnits || 0),
                    pricePerUnit: Number(investment.initialPricePerUnit || 0),
                    amount: Number(investment.initialAmount || (Number(investment.initialUnits || 0) * Number(investment.initialPricePerUnit || 0))),
                    fees: Number(investment.initialFees || 0),
                    accountId: investment.linkedAccountId || "",
                    notes: "Initial holding entry",
                });
            }
            setAllUserData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    investments: [created, ...(prev.investments || [])],
                    investmentTransactions: createdInitialTx
                        ? [createdInitialTx, ...(prev.investmentTransactions || [])]
                        : (prev.investmentTransactions || []),
                };
            });
            showToast("Investment holding added!", "success");
            return created;
        } catch (err) {
            console.error("Failed to save investment:", err);
            showToast("Failed to save investment. Please try again.", "error");
            return null;
        }
    };

    const updateInvestmentValuationAction = async (holdingId, { currentPrice, currentValue, date, totalPortfolioValueSnapshot, note }) => {
        if (!user || !holdingId) return null;
        try {
            const holding = (allUserData?.investments || []).find(h => h.id === holdingId);
            if (!holding) return null;
            const dateStr = date || toLocalDateString(new Date());
            const snapshotVal = Number(totalPortfolioValueSnapshot ?? currentValue ?? 0);
            const nextHistory = [
                ...(holding.valuationHistory || []),
                {
                    id: generateStableId("val"),
                    date: dateStr,
                    value: snapshotVal,
                    unitPrice: currentPrice !== undefined && currentPrice !== null && currentPrice !== "" ? Number(currentPrice) : null,
                    note: (note || "").trim(),
                },
            ];
            const patch = await updateInvestmentValuation(user.id, holdingId, {
                currentPrice,
                currentValue,
                lastValuedAt: dateStr,
                valuationHistory: nextHistory,
            });
            setAllUserData(prev => prev ? {
                ...prev,
                investments: (prev.investments || []).map(h =>
                    h.id === holdingId ? { ...h, ...patch } : h
                ),
            } : prev);
            showToast("Valuation updated!", "success");
            return patch;
        } catch (err) {
            console.error("Failed to update valuation:", err);
            showToast("Failed to update valuation.", "error");
            return null;
        }
    };

    const removeInvestmentAction = async (invId) => {
        if (!user) return;
        try {
            await deleteInvestment(user.id, invId, { cascadeTransactions: true });
            setAllUserData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    investments: (prev.investments || []).filter(i => i.id !== invId),
                    investmentTransactions: (prev.investmentTransactions || []).filter(tx => tx.holdingId !== invId),
                };
            });
            showToast("Investment holding deleted.", "success");
        } catch (err) {
            console.error("Failed to delete investment:", err);
            showToast("Failed to delete investment. Please try again.", "error");
        }
    };

    const saveInvestmentTransactionAction = async (txPayload) => {
        if (!user) return null;
        try {
            const created = await createInvestmentTransaction(user.id, txPayload);
            let nextMonths = allUserData?.months || null;
            if (txPayload.recordCashFlowExpense && txPayload.accountId && (txPayload.type === "buy" || txPayload.type === "sip" || txPayload.type === "deposit")) {
                const dateStr = txPayload.date || toLocalDateString(new Date());
                const mKey = deriveMonthKeyFromDate(dateStr, CURRENT_MONTH, CURRENT_YEAR);
                const cashRes = await insertExpense(user.id, {
                    type: "investment_contribution",
                    name: `${txPayload.type.toUpperCase()}: ${txPayload.holdingName || "Investment"}`,
                    amount: Number(txPayload.amount || 0) + Number(txPayload.fees || 0),
                    category: "Investment",
                    subCategory: txPayload.holdingName || "Investment",
                    date: dateStr,
                    accountId: txPayload.accountId,
                    accountName: txPayload.accountName || "",
                    note: txPayload.notes || "",
                }, mKey, nextMonths);
                nextMonths = cashRes.updatedMonths || nextMonths;
            }
            setAllUserData(prev => prev ? {
                ...prev,
                months: nextMonths || prev.months,
                investmentTransactions: [created, ...(prev.investmentTransactions || [])],
            } : prev);
            showToast("Investment transaction recorded!", "success");
            return created;
        } catch (err) {
            console.error("Failed to record investment transaction:", err);
            showToast("Failed to record investment transaction.", "error");
            return null;
        }
    };

    const removeInvestmentTransactionAction = async (txId) => {
        if (!user) return;
        try {
            await deleteInvestmentTransaction(user.id, txId);
            setAllUserData(prev => prev ? {
                ...prev,
                investmentTransactions: (prev.investmentTransactions || []).filter(tx => tx.id !== txId),
            } : prev);
            showToast("Investment transaction removed.", "success");
        } catch (err) {
            console.error("Failed to remove investment transaction:", err);
            showToast("Failed to remove investment transaction.", "error");
        }
    };

    const saveAssetAction = async (assetPayload) => {
        if (!user) return null;
        try {
            if (assetPayload.id) {
                const updated = await updateAsset(user.id, assetPayload.id, assetPayload);
                setAllUserData(prev => prev ? {
                    ...prev,
                    assets: (prev.assets || []).map(a => a.id === assetPayload.id ? { ...a, ...updated } : a),
                } : prev);
                showToast("Asset updated!", "success");
                return updated;
            }
            const created = await createAsset(user.id, assetPayload);
            setAllUserData(prev => prev ? {
                ...prev,
                assets: [created, ...(prev.assets || [])],
            } : prev);
            showToast("Asset added!", "success");
            return created;
        } catch (err) {
            console.error("Failed to save asset:", err);
            showToast("Failed to save asset.", "error");
            return null;
        }
    };

    const removeAssetAction = async (assetId) => {
        if (!user) return;
        try {
            await deleteAsset(user.id, assetId);
            setAllUserData(prev => prev ? {
                ...prev,
                assets: (prev.assets || []).filter(a => a.id !== assetId),
            } : prev);
            showToast("Asset deleted.", "success");
        } catch (err) {
            console.error("Failed to delete asset:", err);
            showToast("Failed to delete asset.", "error");
        }
    };

    const saveLiabilityAction = async (liabilityPayload) => {
        if (!user) return null;
        try {
            if (liabilityPayload.id) {
                const updated = await updateLiability(user.id, liabilityPayload.id, liabilityPayload);
                setAllUserData(prev => prev ? {
                    ...prev,
                    liabilities: (prev.liabilities || []).map(l => l.id === liabilityPayload.id ? { ...l, ...updated } : l),
                } : prev);
                showToast("Liability updated!", "success");
                return updated;
            }
            const created = await createLiability(user.id, liabilityPayload);
            setAllUserData(prev => prev ? {
                ...prev,
                liabilities: [created, ...(prev.liabilities || [])],
            } : prev);
            showToast("Liability added!", "success");
            return created;
        } catch (err) {
            console.error("Failed to save liability:", err);
            showToast("Failed to save liability.", "error");
            return null;
        }
    };

    const removeLiabilityAction = async (liabilityId) => {
        if (!user) return;
        try {
            await deleteLiability(user.id, liabilityId);
            setAllUserData(prev => prev ? {
                ...prev,
                liabilities: (prev.liabilities || []).filter(l => l.id !== liabilityId),
            } : prev);
            showToast("Liability removed.", "success");
        } catch (err) {
            console.error("Failed to delete liability:", err);
            showToast("Failed to delete liability.", "error");
        }
    };

    const recordLiabilityPaymentAction = async (liability, { amount, date, accountId, accountName, note }) => {
        if (!user || !liability?.id) return;
        const payAmt = Number(amount || 0);
        if (payAmt <= 0) {
            showToast("Enter a valid positive repayment amount.", "warning");
            return;
        }
        try {
            const nextOutstanding = Math.max(0, Number(liability.outstandingBalance || 0) - payAmt);
            const updated = await updateLiability(user.id, liability.id, {
                ...liability,
                outstandingBalance: nextOutstanding,
                status: nextOutstanding <= 0 ? "closed" : "active",
            });
            let nextMonths = allUserData?.months || null;
            if (accountId) {
                const dateStr = date || toLocalDateString(new Date());
                const key = deriveMonthKeyFromDate(dateStr, CURRENT_MONTH, CURRENT_YEAR);
                const expRes = await insertExpense(user.id, {
                    type: "debt_repayment",
                    name: `Repayment: ${liability.name}`,
                    amount: payAmt,
                    category: "Financial charges",
                    subCategory: liability.name,
                    date: dateStr,
                    accountId,
                    accountName: accountName || "",
                    note: note || `Liability repayment for ${liability.name}`,
                }, key, nextMonths);
                nextMonths = expRes.updatedMonths || nextMonths;
            }
            setAllUserData(prev => prev ? {
                ...prev,
                months: nextMonths || prev.months,
                liabilities: (prev.liabilities || []).map(l => l.id === liability.id ? { ...l, ...updated } : l),
            } : prev);
            showToast("Liability repayment recorded!", "success");
        } catch (err) {
            console.error("Failed to record liability payment:", err);
            showToast("Failed to record repayment.", "error");
        }
    };

    const saveAccountBalances = async (balances) => {
        if (!user) return;
        try {
            const normalized = {
                Slice: Number(balances.Slice ?? 0),
                Cash: Number(balances.Cash ?? 0),
                Bank: Number(balances.Bank ?? 0),
            };
            await updateAccountBalances(user.id, normalized);
            setAllUserData(prev => prev ? { ...prev, accounts: normalized } : prev);
            showToast("Account balances updated successfully!", "success");
        } catch (err) {
            console.error("Failed to update account balances:", err);
            showToast("Failed to update account balances. Please try again.", "error");
        }
    };

    const addIncomeEntryAction = async (entry) => {
        if (!user) return;
        try {
            const created = await fbAddIncomeEntry(user.id, entry);
            setAllUserData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    incomeEntries: [created, ...(prev.incomeEntries || [])],
                };
            });
            showToast('Income entry added!', 'success');
        } catch (err) {
            console.error('Failed to add income entry:', err);
            showToast('Failed to add income entry. Please try again.', 'error');
        }
    };

    const deleteIncomeEntryAction = async (entryId) => {
        if (!user) return;
        try {
            await fbDeleteIncomeEntry(user.id, entryId);
            setAllUserData(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    incomeEntries: (prev.incomeEntries || []).filter(e => e.id !== entryId),
                };
            });
            showToast('Income entry deleted.', 'success');
        } catch (err) {
            console.error('Failed to delete income entry:', err);
            showToast('Failed to delete income entry. Please try again.', 'error');
        }
    };

    const saveFinancialAccountAction = async (accountPayload) => {
        if (!user) return null;
        try {
            if (accountPayload.id) {
                const updated = await updateFinancialAccount(user.id, accountPayload.id, accountPayload);
                setAllUserData(prev => prev ? {
                    ...prev,
                    financialAccounts: (prev.financialAccounts || []).map(a =>
                        a.id === accountPayload.id ? { ...a, ...updated } : a
                    ),
                } : prev);
                showToast("Account updated successfully!", "success");
                return updated;
            }
            const created = await createFinancialAccount(user.id, accountPayload);
            setAllUserData(prev => prev ? {
                ...prev,
                financialAccounts: [created, ...(prev.financialAccounts || [])],
            } : prev);
            showToast("Account created successfully!", "success");
            return created;
        } catch (err) {
            console.error("Failed to save financial account:", err);
            showToast("Failed to save account. Please try again.", "error");
            return null;
        }
    };

    const removeFinancialAccountAction = async (accountId) => {
        if (!user) return;
        try {
            await deleteFinancialAccount(user.id, accountId);
            setAllUserData(prev => prev ? {
                ...prev,
                financialAccounts: (prev.financialAccounts || []).filter(a => a.id !== accountId),
            } : prev);
            showToast("Account removed.", "success");
        } catch (err) {
            console.error("Failed to delete financial account:", err);
            showToast("Failed to delete account. Please try again.", "error");
        }
    };

    const reconcileAccountAction = async (accountId, { statementBalance, computedBalance, date, note }) => {
        if (!user) return null;
        try {
            const targetAcc = (allUserData?.financialAccounts || []).find(a => a.id === accountId);
            if (!targetAcc) return null;
            const adjustment = Number(statementBalance) - Number(computedBalance);
            const recEntry = {
                id: generateStableId("rec"),
                date: date || toLocalDateString(new Date()),
                computedBalance: Number(computedBalance),
                statementBalance: Number(statementBalance),
                adjustment,
                note: (note || "").trim(),
            };
            const nextRecs = [...(targetAcc.reconciliations || []), recEntry];
            await reconcileFinancialAccount(user.id, accountId, nextRecs);
            setAllUserData(prev => prev ? {
                ...prev,
                financialAccounts: (prev.financialAccounts || []).map(a =>
                    a.id === accountId ? { ...a, reconciliations: nextRecs } : a
                ),
            } : prev);
            showToast("Account reconciled with statement balance.", "success");
            return recEntry;
        } catch (err) {
            console.error("Failed to reconcile account:", err);
            showToast("Failed to reconcile account. Please try again.", "error");
            return null;
        }
    };

    const importLegacyAccountsAction = async (currency = "INR") => {
        if (!user) return 0;
        try {
            const existingNames = new Set((allUserData?.financialAccounts || []).map(a => a.name.toLowerCase()));
            const legacy = allUserData?.accounts || {};
            const candidates = [
                { name: "Primary Bank Account", legacyKey: "Bank", type: "savings", institution: "Imported Legacy" },
                { name: "Cash Wallet", legacyKey: "Cash", type: "cash", institution: "Physical Cash" },
                { name: "Slice UPI Wallet", legacyKey: "Slice", type: "upi_wallet", institution: "Slice" },
            ];
            const createdList = [];
            for (const item of candidates) {
                if (existingNames.has(item.name.toLowerCase())) continue;
                const bal = Number(legacy[item.legacyKey] ?? 0);
                if (bal === 0 && createdList.length > 0) continue;
                const created = await createFinancialAccount(user.id, {
                    name: item.name,
                    type: item.type,
                    openingBalance: bal,
                    currency,
                    status: "active",
                    institution: item.institution,
                });
                createdList.push(created);
            }
            if (createdList.length > 0) {
                setAllUserData(prev => prev ? {
                    ...prev,
                    financialAccounts: [...createdList, ...(prev.financialAccounts || [])],
                } : prev);
                showToast(`Imported ${createdList.length} legacy account(s).`, "success");
            } else {
                showToast("No new legacy accounts needed importing.", "info");
            }
            return createdList.length;
        } catch (err) {
            console.error("Failed to import legacy accounts:", err);
            showToast("Failed to import legacy accounts.", "error");
            return 0;
        }
    };

    const saveBudgetSettingsAction = async (nextSettings) => {
        if (!user) return;
        try {
            await upsertBudgetSettings(user.id, nextSettings);
            setAllUserData(prev => prev ? { ...prev, budgetSettings: nextSettings } : prev);
            showToast("Budget preferences updated!", "success");
        } catch (err) {
            console.error("Failed to save budget settings:", err);
            showToast("Failed to save budget settings.", "error");
        }
    };

    const saveMoneyDistributionAction = async (mKey, distribution) => {
        if (!user) return;
        try {
            await saveMoneyDistribution(user.id, mKey, distribution);
            setAllUserData(prev => {
                if (!prev) return prev;
                const prevMonths = prev.months || {};
                const slice = prevMonths[mKey] || { expenses: [] };
                return {
                    ...prev,
                    months: {
                        ...prevMonths,
                        [mKey]: {
                            ...slice,
                            budget: slice.budget
                                ? { ...slice.budget, moneyDistribution: distribution }
                                : { id: mKey, total: 0, sources: [], moneyDistribution: distribution },
                        },
                    },
                };
            });
            showToast("Money distribution updated successfully!", "success");
        } catch (err) {
            console.error("Failed to save money distribution:", err);
            showToast("Failed to save money distribution: " + (err.message || JSON.stringify(err)), "error");
        }
    };

    const clearAllData = async () => {
        if (!user) return;
        try {
            await clearAllUserData(user.id);
            recurringCheckedRef.current.clear();
            initializedMonthsRef.current.clear();
            setAllUserData(null);
            await loadData(user.id, { force: true });
            showToast("All data cleared successfully.", "success");
        } catch (err) {
            console.error("Failed to clear data:", err);
            showToast("Failed to clear data: " + (err.message || JSON.stringify(err)), "error");
        }
    };

    const currentKey = monthKey(CURRENT_MONTH, CURRENT_YEAR);
    const currentBudget = allUserData?.months?.[currentKey]?.budget || null;

    return {
        user,
        screen,
        setScreen,
        allUserData,
        currentBudget,
        loading,
        toasts,
        showToast,
        removeToast,
        confirmDialog,
        askConfirm,
        closeConfirm,
        login,
        logout,
        saveBudget,
        addExpense,
        editTransaction,
        deleteExpense,
        deleteTransaction,
        bulkImportTransactions,
        saveCategories,
        saveNotes,
        ensureRecurringForMonth,
        saveRecurringRule,
        removeRecurringRule,
        saveSavingsGoal,
        contributeToGoal,
        removeSavingsGoal,
        ensureMonthInitializedAction,
        addIncomeEntry: addIncomeEntryAction,
        deleteIncomeEntry: deleteIncomeEntryAction,
        saveInvestment: saveInvestmentAction,
        updateInvestmentValuation: updateInvestmentValuationAction,
        deleteInvestment: removeInvestmentAction,
        saveInvestmentTransaction: saveInvestmentTransactionAction,
        deleteInvestmentTransaction: removeInvestmentTransactionAction,
        saveAsset: saveAssetAction,
        deleteAsset: removeAssetAction,
        saveLiability: saveLiabilityAction,
        deleteLiability: removeLiabilityAction,
        recordLiabilityPayment: recordLiabilityPaymentAction,
        saveAccountBalances,
        saveFinancialAccount: saveFinancialAccountAction,
        deleteFinancialAccount: removeFinancialAccountAction,
        reconcileFinancialAccount: reconcileAccountAction,
        importLegacyAccounts: importLegacyAccountsAction,
        saveBudgetSettings: saveBudgetSettingsAction,
        saveMoneyDistribution: saveMoneyDistributionAction,
        clearAllData,
    };
}
