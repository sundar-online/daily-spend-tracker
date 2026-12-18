import {
    doc,
    collection,
    getDocs,
    getDoc,
    setDoc,
    addDoc,
    deleteDoc,
    writeBatch,
    serverTimestamp,
    query,
    orderBy,
    where,
} from 'firebase/firestore';
import { db } from './firebaseClient';
import { monthKey } from './storage';
import { incomeCol } from './incomeStorage';
import { toLocalDateString } from './formatters';
import {
    calculateCarryForwardChain,
    deriveMonthKeyFromDate,
    generateStableId,
    getPrevMonthKey as calcPrevMonthKey,
    getNextMonthKey as calcNextMonthKey,
} from './financeCalculations';

function toDateStr(val, fallback = null) {
    if (!val) return fallback;
    if (typeof val.toDate === 'function') return toLocalDateString(val.toDate());
    if (typeof val === 'string') return val.split('T')[0];
    if (typeof val === 'object' && val.seconds) return toLocalDateString(new Date(val.seconds * 1000));
    return fallback;
}

// ─────────────────────────────────────────────────────────────
// Firestore path helpers
// Data is stored under: users/{userId}/<subcollection>/...
// ─────────────────────────────────────────────────────────────
const budgetRef   = (uid, mKey)  => doc(db, 'users', uid, 'budgets', mKey);
const expensesCol = (uid)        => collection(db, 'users', uid, 'expenses');
const expenseRef  = (uid, expId) => doc(db, 'users', uid, 'expenses', expId);
const notesCol    = (uid)        => collection(db, 'users', uid, 'notes');
const catsRef     = (uid)        => doc(db, 'users', uid, 'customCategories', 'default');
const recurringCol = (uid)       => collection(db, 'users', uid, 'recurringExpenses');
const recurringRef = (uid, id)   => doc(db, 'users', uid, 'recurringExpenses', id);
const goalsCol     = (uid)       => collection(db, 'users', uid, 'savingsGoals');
const goalRef      = (uid, id)   => doc(db, 'users', uid, 'savingsGoals', id);
const accountsRef = (uid)        => doc(db, 'users', uid, 'accounts', 'default');
const financialAccountsCol = (uid) => collection(db, 'users', uid, 'financialAccounts');
const financialAccountRef  = (uid, id) => doc(db, 'users', uid, 'financialAccounts', id);
const budgetSettingsRef    = (uid) => doc(db, 'users', uid, 'budgetSettings', 'default');
const investmentsCol = (uid)     => collection(db, 'users', uid, 'investments');
const investmentRef = (uid, id)   => doc(db, 'users', uid, 'investments', id);
const invTxCol       = (uid)     => collection(db, 'users', uid, 'investmentTransactions');
const invTxRef       = (uid, id) => doc(db, 'users', uid, 'investmentTransactions', id);
const assetsCol      = (uid)     => collection(db, 'users', uid, 'assets');
const assetRef       = (uid, id) => doc(db, 'users', uid, 'assets', id);
const liabilitiesCol = (uid)     => collection(db, 'users', uid, 'liabilities');
const liabilityRef   = (uid, id) => doc(db, 'users', uid, 'liabilities', id);

// ─────────────────────────────────────────────────────────────
// fetchUserData — mirrors the Supabase version:
// Returns { months: { "2025-01": { budget, expenses[] } }, customCategories, notes[] }
// ─────────────────────────────────────────────────────────────
export async function fetchUserData(userId) {
    const [
        budgetsSnap, expensesSnap, notesSnap, catsSnap, recurringSnap, goalsSnap,
        incomeSnap, investmentsSnap, accountsSnap, financialAccountsSnap, budgetSettingsSnap,
        invTxSnap, assetsSnap, liabilitiesSnap
    ] = await Promise.all([
        getDocs(collection(db, 'users', userId, 'budgets')),
        getDocs(query(expensesCol(userId), orderBy('createdAt', 'desc'))),
        getDocs(query(notesCol(userId),    orderBy('createdAt', 'desc'))),
        getDoc(catsRef(userId)),
        getDocs(query(recurringCol(userId), orderBy('createdAt', 'desc'))),
        getDocs(query(goalsCol(userId), orderBy('createdAt', 'desc'))),
        getDocs(query(incomeCol(userId), orderBy('createdAt', 'desc'))),
        getDocs(query(investmentsCol(userId), orderBy('createdAt', 'desc'))),
        getDoc(accountsRef(userId)),
        getDocs(query(financialAccountsCol(userId), orderBy('createdAt', 'desc'))),
        getDoc(budgetSettingsRef(userId)),
        getDocs(query(invTxCol(userId), orderBy('createdAt', 'desc'))),
        getDocs(query(assetsCol(userId), orderBy('createdAt', 'desc'))),
        getDocs(query(liabilitiesCol(userId), orderBy('createdAt', 'desc'))),
    ]);

    const months = {};

    // Build budgets into months
    budgetsSnap.forEach(snap => {
        const b   = snap.data();
        const key = snap.id; // stored as monthKey e.g. "2025-01"
        if (!months[key]) months[key] = { expenses: [] };
        
        let monthNum = 0;
        let yearNum = 2026;
        if (typeof b.month === 'string' && b.month.includes('-')) {
            const [yStr, mStr] = b.month.split('-');
            yearNum = parseInt(yStr, 10);
            monthNum = parseInt(mStr, 10) - 1; // 0-indexed
        } else if (typeof b.month === 'number') {
            monthNum = b.month;
            yearNum = b.year || 2026;
        } else {
            const [yStr, mStr] = key.split('-');
            yearNum = parseInt(yStr, 10);
            monthNum = parseInt(mStr, 10) - 1;
        }

        months[key].budget = {
            month:                     monthNum,
            year:                      yearNum,
            monthKeyStr:               typeof b.month === 'string' ? b.month : null,
            total:                     Number(b.total || 0),
            budget:                    Number(b.budget ?? b.total ?? 0),
            sources:                   b.sources || [],
            categoryLimits:            b.categoryLimits || {},
            weeklyLimit:               Number(b.weeklyLimit || 0),
            rolloverEnabled:           b.rolloverEnabled !== false,
            id:                        snap.id,
            spent:                     Number(b.spent ?? 0),
            remaining:                 Number(b.remaining ?? 0),
            carryForwardToNextMonth:   Number(b.carryForwardToNextMonth ?? 0),
            carryForwardFromPrevMonth: Number(b.carryForwardFromPrevMonth ?? 0),
            availableBudget:           Number(b.availableBudget ?? (b.total || 0)),
            moneyDistribution:         b.moneyDistribution || null,
        };
    });

    // Build expenses into months
    expensesSnap.forEach(snap => {
        const e = snap.data();
        if (!months[e.monthKey]) months[e.monthKey] = { expenses: [] };
        months[e.monthKey].expenses.push({
            id:            snap.id,
            txId:          e.txId || snap.id,
            type:          e.type || null,
            monthKey:      e.monthKey,
            amount:        Number(e.amount),
            currency:      e.currency || '',
            name:          e.name || '',
            category:      e.category,
            subCategory:   e.subCategory || '',
            date:          e.date,
            note:          e.note || '',
            isNewSub:      e.isNewSub || false,
            recurringId:   e.recurringId || null,
            isRecurring:   e.isRecurring || false,
            paymentMethod: e.paymentMethod || '',
            cardId:        e.cardId || null,
            merchantName:  e.merchantName || '',
            accountId:     e.accountId || '',
            accountName:   e.accountName || '',
            toAccountId:   e.toAccountId || '',
            toAccountName: e.toAccountName || '',
            essential:     typeof e.essential === 'boolean' ? e.essential : undefined,
            attachment:    e.attachment || null,
            createdAt:     toDateStr(e.createdAt, null),
            updatedAt:     toDateStr(e.updatedAt, null),
        });
    });

    // Custom categories — single document
    let customCategories = null;
    if (catsSnap && catsSnap.exists && catsSnap.exists()) {
        customCategories = catsSnap.data().categories || null;
    }

    // Notes
    const notes = [];
    notesSnap.forEach(snap => {
        const n = snap.data();
        notes.push({
            id:        snap.id,
            text:      n.text,
            amount:    n.amount !== undefined ? Number(n.amount) : null,
            pinned:    n.pinned  || false,
            done:      n.done    || false,
            createdAt: toDateStr(n.createdAt, toLocalDateString(new Date())),
        });
    });

    const recurringExpenses = [];
    recurringSnap.forEach(snap => {
        const r = snap.data();
        recurringExpenses.push({
            id: snap.id,
            name: r.name || '',
            amount: Number(r.amount || 0),
            category: r.category || '',
            subCategory: r.subCategory || '',
            frequency: r.frequency || 'monthly',
            startDate: toDateStr(r.startDate, ''),
            isActive: r.isActive !== false,
            createdAt: r.createdAt || null,
        });
    });

    const savingsGoals = [];
    goalsSnap.forEach(snap => {
        const g = snap.data();
        const targetAmount = Number(g.targetAmount || 0);
        const savedAmount = Number(g.savedAmount || 0);
        const completed = g.status === 'completed' || (targetAmount > 0 && savedAmount >= targetAmount);
        savingsGoals.push({
            id: snap.id,
            name: g.name || '',
            emoji: g.emoji || '🎯',
            goalType: g.goalType || 'custom',
            targetAmount,
            savedAmount,
            deadline: toDateStr(g.deadline, null),
            priority: g.priority || 'medium',
            monthlyContribution: Number(g.monthlyContribution || 0),
            linkedAccountId: g.linkedAccountId || '',
            status: completed ? 'completed' : (g.status === 'paused' ? 'paused' : 'active'),
            completedAt: g.completedAt || null,
            notes: g.notes || '',
            createdAt: toDateStr(g.createdAt, null),
        });
    });

    const incomeEntries = [];
    incomeSnap.forEach(snap => {
        const inc = snap.data();
        const storedAmount = Number(inc.amount || 0);
        // Skip any corrupted entries with non-positive amounts
        if (storedAmount <= 0) return;
        incomeEntries.push({
            id:            snap.id,
            txId:          inc.txId || snap.id,
            type:          inc.type || 'income',
            source:        inc.source || '',
            amount:        storedAmount,
            currency:      inc.currency || '',
            date:          inc.date || '',
            category:      inc.category || 'Other',
            subCategory:   inc.subCategory || '',
            accountId:     inc.accountId || '',
            accountName:   inc.accountName || '',
            paymentMethod: inc.paymentMethod || '',
            note:          inc.note || '',
            attachment:    inc.attachment || null,
            monthKey:      inc.monthKey || '', // stored by addIncomeEntry for reliable month lookup
            splits:        Array.isArray(inc.splits) ? inc.splits : [],
            createdAt:     toDateStr(inc.createdAt, null),
            updatedAt:     toDateStr(inc.updatedAt, null),
        });
    });

    const investments = [];
    investmentsSnap.forEach(snap => {
        const inv = snap.data();
        investments.push({
            id: snap.id,
            name: inv.name || '',
            symbol: inv.symbol || '',
            assetClass: inv.assetClass || inv.type || 'custom',
            type: inv.type || inv.assetClass || 'Other',
            amount: Number(inv.amount || 0),
            date: inv.date || '',
            currency: inv.currency || 'INR',
            valuationMode: inv.valuationMode || 'total_value',
            currentPrice: inv.currentPrice !== undefined && inv.currentPrice !== null ? Number(inv.currentPrice) : null,
            currentValue: inv.currentValue !== undefined && inv.currentValue !== null ? Number(inv.currentValue) : null,
            lastValuedAt: inv.lastValuedAt || null,
            valuationHistory: Array.isArray(inv.valuationHistory) ? inv.valuationHistory : [],
            linkedAccountId: inv.linkedAccountId || '',
            priceSource: inv.priceSource || 'manual',
            status: inv.status || 'active',
            notes: inv.notes || '',
            createdAt: toDateStr(inv.createdAt, null),
        });
    });

    const investmentTransactions = [];
    if (invTxSnap && typeof invTxSnap.forEach === 'function') {
        invTxSnap.forEach(snap => {
            const tx = snap.data();
            investmentTransactions.push({
                id: snap.id,
                holdingId: tx.holdingId || '',
                holdingName: tx.holdingName || '',
                type: tx.type || 'buy',
                date: tx.date || '',
                units: Number(tx.units || 0),
                pricePerUnit: Number(tx.pricePerUnit || 0),
                amount: Number(tx.amount || 0),
                fees: Number(tx.fees || 0),
                reinvested: Boolean(tx.reinvested),
                actionType: tx.actionType || '',
                splitRatio: Number(tx.splitRatio || 0),
                unitDelta: Number(tx.unitDelta || 0),
                accountId: tx.accountId || '',
                accountName: tx.accountName || '',
                notes: tx.notes || '',
                createdAt: toDateStr(tx.createdAt, null),
            });
        });
    }

    const assets = [];
    if (assetsSnap && typeof assetsSnap.forEach === 'function') {
        assetsSnap.forEach(snap => {
            const a = snap.data();
            assets.push({
                id: snap.id,
                name: a.name || '',
                category: a.category || 'custom',
                purchaseValue: Number(a.purchaseValue || 0),
                currentValue: Number(a.currentValue || 0),
                purchaseDate: a.purchaseDate || '',
                valuationDate: a.valuationDate || '',
                currency: a.currency || 'INR',
                notes: a.notes || '',
                createdAt: toDateStr(a.createdAt, null),
            });
        });
    }

    const liabilities = [];
    if (liabilitiesSnap && typeof liabilitiesSnap.forEach === 'function') {
        liabilitiesSnap.forEach(snap => {
            const l = snap.data();
            liabilities.push({
                id: snap.id,
                name: l.name || '',
                category: l.category || 'other_loan',
                lender: l.lender || '',
                originalPrincipal: Number(l.originalPrincipal || 0),
                outstandingBalance: Number(l.outstandingBalance || 0),
                interestRatePct: Number(l.interestRatePct || 0),
                emiAmount: Number(l.emiAmount || 0),
                dueDate: l.dueDate || '',
                startDate: l.startDate || '',
                currency: l.currency || 'INR',
                status: l.status || 'active',
                notes: l.notes || '',
                createdAt: toDateStr(l.createdAt, null),
            });
        });
    }

    const accounts = accountsSnap.exists() ? accountsSnap.data() : { Slice: 0, Cash: 0, Bank: 0 };

    const financialAccounts = [];
    if (financialAccountsSnap && typeof financialAccountsSnap.forEach === 'function') {
        financialAccountsSnap.forEach(snap => {
            const a = snap.data();
            financialAccounts.push({
                id: snap.id,
                name: a.name || '',
                type: a.type || 'savings',
                openingBalance: Number(a.openingBalance || 0),
                currency: a.currency || 'INR',
                status: a.status || 'active',
                institution: a.institution || '',
                notes: a.notes || '',
                reconciliations: Array.isArray(a.reconciliations) ? a.reconciliations : [],
                createdAt: toDateStr(a.createdAt, null),
                updatedAt: toDateStr(a.updatedAt, null),
            });
        });
    }

    const budgetSettings = budgetSettingsSnap && budgetSettingsSnap.exists && budgetSettingsSnap.exists()
        ? {
            annualBudgets: budgetSettingsSnap.data().annualBudgets || {},
            enable503020: budgetSettingsSnap.data().enable503020 !== false,
            alertThresholdPct: Number(budgetSettingsSnap.data().alertThresholdPct || 80),
        }
        : {
            annualBudgets: {},
            enable503020: true,
            alertThresholdPct: 80,
        };

    return {
        months,
        customCategories,
        notes,
        recurringExpenses,
        savingsGoals,
        incomeEntries,
        investments,
        investmentTransactions,
        assets,
        liabilities,
        accounts,
        financialAccounts,
        budgetSettings,
    };
}

// ─────────────────────────────────────────────────────────────
// upsertBudget — set/overwrite budget document for month
// ─────────────────────────────────────────────────────────────
export async function upsertBudget(userId, budget, existingMonths = null) {
    const key = monthKey(budget.month, budget.year);
    const ref = budgetRef(userId, key);
    const categoryLimits = budget.categoryLimits || {};
    const weeklyLimit = Number(budget.weeklyLimit || 0);
    const rolloverEnabled = budget.rolloverEnabled !== false;

    await setDoc(ref, {
        month:           key,
        year:            budget.year,
        total:           Number(budget.total || 0),
        budget:          Number(budget.total || 0),
        sources:         budget.sources || [],
        categoryLimits,
        weeklyLimit,
        rolloverEnabled,
        updatedAt:       serverTimestamp(),
    }, { merge: true });

    let nextMonths = existingMonths;
    if (existingMonths) {
        const prevMonthSlice = existingMonths[key] || { expenses: [] };
        nextMonths = {
            ...existingMonths,
            [key]: {
                ...prevMonthSlice,
                budget: {
                    ...(prevMonthSlice.budget || {}),
                    id: key,
                    month: budget.month,
                    year: budget.year,
                    monthKeyStr: key,
                    total: Number(budget.total || 0),
                    budget: Number(budget.total || 0),
                    sources: budget.sources || [],
                    categoryLimits,
                    weeklyLimit,
                    rolloverEnabled,
                },
            },
        };
    }

    const propagated = await recalculateAndPropagate(userId, key, nextMonths);
    return { id: key, ...budget, updatedMonths: propagated };
}

// ─────────────────────────────────────────────────────────────
// insertExpense — add a new typed transaction document
// ─────────────────────────────────────────────────────────────
export async function insertExpense(userId, expense, mKey, existingMonths = null) {
    const txId = expense.txId || generateStableId('exp');
    const payload = {
        txId,
        type:        expense.type || (expense.category === 'Savings' ? 'savings_contribution' : 'expense'),
        monthKey:    mKey,
        name:        expense.name || '',
        amount:      Number(expense.amount),
        category:    expense.category,
        subCategory: expense.subCategory || '',
        date:        expense.date,
        note:        expense.note || '',
        isNewSub:    expense.isNewSub || false,
        recurringId: expense.recurringId || null,
        isRecurring: expense.isRecurring || false,
        createdAt:   serverTimestamp(),
        updatedAt:   serverTimestamp(),
    };
    if (expense.currency) payload.currency = expense.currency;
    if (expense.paymentMethod) payload.paymentMethod = expense.paymentMethod;
    if (expense.cardId) payload.cardId = expense.cardId;
    if (expense.merchantName) payload.merchantName = expense.merchantName;
    if (expense.accountId) payload.accountId = expense.accountId;
    if (expense.accountName) payload.accountName = expense.accountName;
    if (expense.toAccountId) payload.toAccountId = expense.toAccountId;
    if (expense.toAccountName) payload.toAccountName = expense.toAccountName;
    if (typeof expense.essential === 'boolean') payload.essential = expense.essential;
    if (expense.attachment) payload.attachment = expense.attachment;

    const docRef = await addDoc(expensesCol(userId), payload);
    const createdExpense = {
        id: docRef.id,
        txId,
        type: payload.type,
        monthKey: mKey,
        name: payload.name,
        amount: payload.amount,
        currency: payload.currency || '',
        category: payload.category,
        subCategory: payload.subCategory,
        date: payload.date,
        note: payload.note,
        isNewSub: payload.isNewSub,
        recurringId: payload.recurringId,
        isRecurring: payload.isRecurring,
        paymentMethod: payload.paymentMethod || '',
        cardId: payload.cardId || null,
        merchantName: payload.merchantName || '',
        accountId: payload.accountId || '',
        accountName: payload.accountName || '',
        toAccountId: payload.toAccountId || '',
        toAccountName: payload.toAccountName || '',
        essential: payload.essential,
        attachment: payload.attachment || null,
    };

    let nextMonths = existingMonths;
    if (existingMonths) {
        const slice = existingMonths[mKey] || { expenses: [] };
        nextMonths = {
            ...existingMonths,
            [mKey]: {
                ...slice,
                expenses: [createdExpense, ...(slice.expenses || [])],
            },
        };
    }

    const propagated = await recalculateAndPropagate(userId, mKey, nextMonths);
    return { ...createdExpense, updatedMonths: propagated };
}

// ─────────────────────────────────────────────────────────────
// updateExpenseById — edit an existing expense/transfer/refund document
// ─────────────────────────────────────────────────────────────
export async function updateExpenseById(userId, expenseId, oldMonthKey, updatedExpense, existingMonths = null) {
    const newMonthKey = deriveMonthKeyFromDate(updatedExpense.date);
    const payload = {
        type:          updatedExpense.type || (updatedExpense.category === 'Savings' ? 'savings_contribution' : 'expense'),
        monthKey:      newMonthKey,
        name:          updatedExpense.name || '',
        amount:        Number(updatedExpense.amount),
        currency:      updatedExpense.currency || 'INR',
        category:      updatedExpense.category || '',
        subCategory:   updatedExpense.subCategory || '',
        date:          updatedExpense.date,
        note:          updatedExpense.note || '',
        paymentMethod: updatedExpense.paymentMethod || '',
        cardId:        updatedExpense.cardId || null,
        merchantName:  updatedExpense.merchantName || '',
        accountId:     updatedExpense.accountId || '',
        accountName:   updatedExpense.accountName || '',
        toAccountId:   updatedExpense.toAccountId || '',
        toAccountName: updatedExpense.toAccountName || '',
        attachment:    updatedExpense.attachment ?? null,
        updatedAt:     serverTimestamp(),
    };
    if (typeof updatedExpense.essential === 'boolean') {
        payload.essential = updatedExpense.essential;
    }

    await setDoc(expenseRef(userId, expenseId), payload, { merge: true });

    let nextMonths = existingMonths;
    if (existingMonths) {
        nextMonths = { ...existingMonths };
        if (oldMonthKey && nextMonths[oldMonthKey]) {
            nextMonths[oldMonthKey] = {
                ...nextMonths[oldMonthKey],
                expenses: (nextMonths[oldMonthKey].expenses || []).filter(e => e.id !== expenseId),
            };
        }
        const targetSlice = nextMonths[newMonthKey] || { expenses: [] };
        const updatedRecord = {
            ...(updatedExpense || {}),
            ...payload,
            id: expenseId,
        };
        nextMonths[newMonthKey] = {
            ...targetSlice,
            expenses: [
                updatedRecord,
                ...(targetSlice.expenses || []).filter(e => e.id !== expenseId),
            ],
        };
    }

    const startKey = oldMonthKey && oldMonthKey < newMonthKey ? oldMonthKey : newMonthKey;
    const propagated = await recalculateAndPropagate(userId, startKey, nextMonths);
    return {
        id: expenseId,
        ...updatedExpense,
        ...payload,
        updatedMonths: propagated,
    };
}

// ─────────────────────────────────────────────────────────────
// bulkInsertTransactions — batch-write imported transactions in chunks <= 450
// ─────────────────────────────────────────────────────────────
export async function bulkInsertTransactions(userId, rows = [], existingMonths = null) {
    const valid = (rows || []).filter(r => r && Number(r.amount) > 0 && r.date);
    if (valid.length === 0) {
        return { insertedCount: 0, updatedMonths: existingMonths, insertedIncomeEntries: [] };
    }

    const createdExpenses = [];
    const createdIncomes = [];
    const CHUNK = 450;

    for (let i = 0; i < valid.length; i += CHUNK) {
        const chunk = valid.slice(i, i + CHUNK);
        const batch = writeBatch(db);

        chunk.forEach((row) => {
            const mKey = row.monthKey || deriveMonthKeyFromDate(row.date);
            const txId = row.txId || generateStableId('imp');

            if (row.type === 'income' || row.type === 'interest' || row.type === 'dividend') {
                const ref = doc(incomeCol(userId));
                const docData = {
                    txId,
                    type: row.type,
                    source: (row.name || row.source || '').trim(),
                    amount: Number(row.amount),
                    currency: row.currency || 'INR',
                    date: row.date,
                    category: row.category || 'Others',
                    subCategory: row.subCategory || '',
                    accountId: row.accountId || '',
                    accountName: row.accountName || '',
                    paymentMethod: row.paymentMethod || '',
                    note: row.note || '',
                    attachment: null,
                    monthKey: mKey,
                    splits: [],
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                };
                batch.set(ref, docData);
                createdIncomes.push({ id: ref.id, ...docData });
            } else {
                const ref = doc(expensesCol(userId));
                const docData = {
                    txId,
                    type: row.type || 'expense',
                    monthKey: mKey,
                    name: row.name || '',
                    amount: Number(row.amount),
                    currency: row.currency || 'INR',
                    category: row.category || 'Others',
                    subCategory: row.subCategory || '',
                    date: row.date,
                    note: row.note || '',
                    isNewSub: false,
                    recurringId: null,
                    isRecurring: false,
                    paymentMethod: row.paymentMethod || '',
                    cardId: null,
                    merchantName: '',
                    accountId: row.accountId || '',
                    accountName: row.accountName || '',
                    toAccountId: row.toAccountId || '',
                    toAccountName: row.toAccountName || '',
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                };
                if (typeof row.essential === 'boolean') docData.essential = row.essential;
                batch.set(ref, docData);
                createdExpenses.push({ id: ref.id, ...docData });
            }
        });

        await batch.commit();
    }

    let updatedMonths = existingMonths;
    if (createdExpenses.length > 0 && existingMonths) {
        const merged = { ...existingMonths };
        let earliestKey = null;

        createdExpenses.forEach((exp) => {
            if (!earliestKey || exp.monthKey < earliestKey) earliestKey = exp.monthKey;
            const slice = merged[exp.monthKey] || { expenses: [] };
            merged[exp.monthKey] = {
                ...slice,
                expenses: [exp, ...(slice.expenses || [])],
            };
        });

        updatedMonths = await recalculateAndPropagate(userId, earliestKey, merged);
    }

    return {
        insertedCount: createdExpenses.length + createdIncomes.length,
        updatedMonths,
        insertedIncomeEntries: createdIncomes,
    };
}

// ─────────────────────────────────────────────────────────────
// deleteExpenseById — remove a single expense document
// ─────────────────────────────────────────────────────────────
export async function deleteExpenseById(userId, expenseId, mKey = null, existingMonths = null) {
    await deleteDoc(expenseRef(userId, expenseId));
    if (mKey) {
        let nextMonths = existingMonths;
        if (existingMonths && existingMonths[mKey]) {
            nextMonths = {
                ...existingMonths,
                [mKey]: {
                    ...existingMonths[mKey],
                    expenses: (existingMonths[mKey].expenses || []).filter(e => e.id !== expenseId),
                },
            };
        }
        return await recalculateAndPropagate(userId, mKey, nextMonths);
    }
    return null;
}

// ─────────────────────────────────────────────────────────────
// upsertCategories — store custom categories as a single doc
// ─────────────────────────────────────────────────────────────
export async function upsertCategories(userId, categories) {
    await setDoc(catsRef(userId), {
        categories,
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

// ─────────────────────────────────────────────────────────────
// saveAllNotes — diff-based note persistence (avoids deleting & rewriting unchanged notes)
// ─────────────────────────────────────────────────────────────
export async function saveAllNotes(userId, notes, previousNotes = null) {
    if (Array.isArray(previousNotes)) {
        const prevMap = new Map(previousNotes.map(n => [String(n.id), n]));
        const nextMap = new Map(notes.map(n => [String(n.id), n]));
        const batch = writeBatch(db);
        let ops = 0;

        for (const [idStr, prevNote] of prevMap.entries()) {
            if (!nextMap.has(idStr)) {
                batch.delete(doc(notesCol(userId), idStr));
                ops += 1;
            } else {
                const nextNote = nextMap.get(idStr);
                if (
                    prevNote.text !== nextNote.text ||
                    prevNote.amount !== nextNote.amount ||
                    Boolean(prevNote.pinned) !== Boolean(nextNote.pinned) ||
                    Boolean(prevNote.done) !== Boolean(nextNote.done)
                ) {
                    batch.set(doc(notesCol(userId), idStr), {
                        text: nextNote.text,
                        amount: nextNote.amount ?? null,
                        pinned: Boolean(nextNote.pinned),
                        done: Boolean(nextNote.done),
                    }, { merge: true });
                    ops += 1;
                }
            }
        }

        for (const [idStr, nextNote] of nextMap.entries()) {
            if (!prevMap.has(idStr)) {
                batch.set(doc(notesCol(userId), idStr), {
                    text: nextNote.text,
                    amount: nextNote.amount ?? null,
                    pinned: Boolean(nextNote.pinned),
                    done: Boolean(nextNote.done),
                    createdAt: nextNote.createdAt
                        ? new Date(nextNote.createdAt + 'T00:00:00').toISOString()
                        : new Date().toISOString(),
                });
                ops += 1;
            }
        }

        if (ops > 0) {
            await batch.commit();
        }
        return;
    }

    const existingSnap = await getDocs(notesCol(userId));
    const batch = writeBatch(db);
    existingSnap.forEach(snap => batch.delete(snap.ref));
    notes.forEach(n => {
        const ref = doc(notesCol(userId), String(n.id || doc(notesCol(userId)).id));
        batch.set(ref, {
            text:      n.text,
            amount:    n.amount ?? null,
            pinned:    n.pinned  || false,
            done:      n.done    || false,
            createdAt: n.createdAt
                ? new Date(n.createdAt + 'T00:00:00').toISOString()
                : new Date().toISOString(),
        });
    });
    await batch.commit();
}

export async function createRecurringExpense(userId, payload) {
    const ref = await addDoc(recurringCol(userId), {
        name: payload.name,
        amount: Number(payload.amount),
        category: payload.category,
        subCategory: payload.subCategory || '',
        frequency: payload.frequency,
        startDate: new Date(payload.startDate + 'T00:00:00'),
        isActive: payload.isActive !== false,
        createdAt: serverTimestamp(),
    });
    return ref.id;
}

export async function updateRecurringExpense(userId, recurringId, payload) {
    await setDoc(recurringRef(userId, recurringId), {
        name: payload.name,
        amount: Number(payload.amount),
        category: payload.category,
        subCategory: payload.subCategory || '',
        frequency: payload.frequency,
        startDate: new Date(payload.startDate + 'T00:00:00'),
        isActive: payload.isActive !== false,
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

export async function deleteRecurringExpense(userId, recurringId) {
    await deleteDoc(recurringRef(userId, recurringId));
}

function getRecurringDatesForMonth(rule, month, year) {
    const start = new Date(rule.startDate + 'T00:00:00');
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    if (start > monthEnd) return [];

    const activeStart = start > monthStart ? start : monthStart;
    const dates = [];

    if (rule.frequency === 'daily') {
        const cur = new Date(activeStart);
        while (cur <= monthEnd) {
            dates.push(toLocalDateString(cur));
            cur.setDate(cur.getDate() + 1);
        }
        return dates;
    }

    if (rule.frequency === 'weekly') {
        const targetDay = start.getDay();
        const cur = new Date(activeStart);
        while (cur.getDay() !== targetDay) cur.setDate(cur.getDate() + 1);
        while (cur <= monthEnd) {
            dates.push(toLocalDateString(cur));
            cur.setDate(cur.getDate() + 7);
        }
        return dates;
    }

    const targetDate = start.getDate();
    const maxDate = monthEnd.getDate();
    if (targetDate <= maxDate) {
        const d = new Date(year, month, targetDate);
        if (d >= activeStart) dates.push(toLocalDateString(d));
    }
    return dates;
}

export async function generateRecurringExpensesForMonth(userId, rules, month, year, existingMonths = null) {
    const activeRules = (rules || []).filter(r => r.isActive && r.startDate);
    if (activeRules.length === 0) return { inserted: 0, generatedExpenses: [], updatedMonths: existingMonths };

    const mKey = monthKey(month, year);
    const existingSnap = await getDocs(query(expensesCol(userId), where('monthKey', '==', mKey)));
    const existingKeys = new Set();
    existingSnap.forEach(snap => {
        const data = snap.data();
        if (data.recurringId && data.date) {
            existingKeys.add(`${data.recurringId}::${data.date}`);
        }
    });

    const generatedExpenses = [];
    let inserted = 0;
    const batch = writeBatch(db);

    activeRules.forEach((rule) => {
        const dates = getRecurringDatesForMonth(rule, month, year);
        dates.forEach((dateStr) => {
            const key = `${rule.id}::${dateStr}`;
            if (existingKeys.has(key)) return;
            const ref = doc(expensesCol(userId));
            const item = {
                monthKey: mKey,
                name: rule.name,
                amount: Number(rule.amount),
                category: rule.category,
                subCategory: rule.subCategory || rule.name,
                date: dateStr,
                note: '',
                isNewSub: false,
                recurringId: rule.id,
                isRecurring: true,
            };
            batch.set(ref, {
                ...item,
                createdAt: serverTimestamp(),
            });
            generatedExpenses.push({ id: ref.id, ...item, paymentMethod: '', cardId: null, merchantName: '' });
            existingKeys.add(key);
            inserted += 1;
        });
    });

    let updatedMonths = existingMonths;
    if (inserted > 0) {
        await batch.commit();
        let monthsInput = existingMonths;
        if (monthsInput) {
            const slice = monthsInput[mKey] || { expenses: [] };
            monthsInput = {
                ...monthsInput,
                [mKey]: {
                    ...slice,
                    expenses: [...generatedExpenses, ...(slice.expenses || [])],
                },
            };
        }
        updatedMonths = await recalculateAndPropagate(userId, mKey, monthsInput);
    }
    return { inserted, generatedExpenses, updatedMonths };
}

export async function createSavingsGoal(userId, payload) {
    const targetAmount = Number(payload.targetAmount || 0);
    const savedAmount = Number(payload.savedAmount || 0);
    const isCompleted = payload.status === 'completed' || (targetAmount > 0 && savedAmount >= targetAmount);
    const docData = {
        name: payload.name,
        emoji: payload.emoji || '🎯',
        goalType: payload.goalType || 'custom',
        targetAmount,
        savedAmount,
        deadline: payload.deadline ? new Date(payload.deadline + 'T00:00:00') : null,
        priority: payload.priority || 'medium',
        monthlyContribution: Number(payload.monthlyContribution || 0),
        linkedAccountId: payload.linkedAccountId || '',
        status: isCompleted ? 'completed' : (payload.status === 'paused' ? 'paused' : 'active'),
        completedAt: isCompleted ? (payload.completedAt || toLocalDateString(new Date())) : null,
        notes: payload.notes || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(goalsCol(userId), docData);
    return {
        id: docRef.id,
        ...docData,
        deadline: payload.deadline || null,
        createdAt: toLocalDateString(new Date()),
    };
}

export async function updateSavingsGoal(userId, goalId, payload) {
    const targetAmount = Number(payload.targetAmount || 0);
    const savedAmount = Number(payload.savedAmount || 0);
    const isCompleted = payload.status === 'completed' || (targetAmount > 0 && savedAmount >= targetAmount);
    const patch = {
        name: payload.name,
        emoji: payload.emoji || '🎯',
        goalType: payload.goalType || 'custom',
        targetAmount,
        savedAmount,
        deadline: payload.deadline ? new Date(payload.deadline + 'T00:00:00') : null,
        priority: payload.priority || 'medium',
        monthlyContribution: Number(payload.monthlyContribution || 0),
        linkedAccountId: payload.linkedAccountId || '',
        status: isCompleted ? 'completed' : (payload.status === 'paused' ? 'paused' : 'active'),
        completedAt: isCompleted ? (payload.completedAt || toLocalDateString(new Date())) : null,
        notes: payload.notes || '',
        updatedAt: serverTimestamp(),
    };
    await setDoc(goalRef(userId, goalId), patch, { merge: true });
    return {
        id: goalId,
        ...payload,
        ...patch,
        deadline: payload.deadline || null,
    };
}

export async function addSavingsContribution(userId, goalId, amount, currentSavedAmount, extraPatch = {}) {
    await setDoc(goalRef(userId, goalId), {
        savedAmount: Number(currentSavedAmount || 0) + Number(amount || 0),
        ...extraPatch,
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

export async function deleteSavingsGoal(userId, goalId) {
    await deleteDoc(goalRef(userId, goalId));
}

// ─────────────────────────────────────────────────────────────
// Carry Forward Helper and Propagation logic
// ─────────────────────────────────────────────────────────────

export function getPrevMonthKey(key) {
    return calcPrevMonthKey(key);
}

export function getNextMonthKey(key) {
    return calcNextMonthKey(key);
}

export async function recalculateAndPropagate(userId, startKey = null, existingMonths = null) {
    const monthsObj = existingMonths || (await fetchUserData(userId)).months || {};

    // Normalize budget objects so calculateCarryForwardChain compares stored string monthKey accurately
    const normalizedMonths = {};
    for (const [k, slice] of Object.entries(monthsObj)) {
        if (!slice?.budget) {
            normalizedMonths[k] = slice;
            continue;
        }
        normalizedMonths[k] = {
            ...slice,
            budget: {
                ...slice.budget,
                month: slice.budget.monthKeyStr || (typeof slice.budget.month === 'string' ? slice.budget.month : k),
            },
        };
    }

    const chain = calculateCarryForwardChain(normalizedMonths, startKey);
    if (chain.length === 0) return monthsObj;

    const batch = writeBatch(db);
    let hasChanges = false;
    const updatedMonths = { ...monthsObj };

    for (const item of chain) {
        const prevSlice = updatedMonths[item.key] || { expenses: [] };
        if (prevSlice.budget) {
            updatedMonths[item.key] = {
                ...prevSlice,
                budget: {
                    ...prevSlice.budget,
                    monthKeyStr: item.key,
                    total: item.baseBudget,
                    budget: item.baseBudget,
                    spent: item.spent,
                    remaining: item.remaining,
                    rolloverEnabled: item.rolloverEnabled,
                    carryForwardToNextMonth: item.carryForwardToNextMonth,
                    carryForwardFromPrevMonth: item.carryForwardFromPrevMonth,
                    availableBudget: item.availableBudget,
                },
            };
        }

        if (item.needsUpdate) {
            hasChanges = true;
            const ref = doc(db, 'users', userId, 'budgets', item.key);
            batch.set(ref, {
                month: item.key,
                budget: item.baseBudget,
                total: item.baseBudget,
                spent: item.spent,
                remaining: item.remaining,
                rolloverEnabled: item.rolloverEnabled,
                carryForwardToNextMonth: item.carryForwardToNextMonth,
                carryForwardFromPrevMonth: item.carryForwardFromPrevMonth,
                availableBudget: item.availableBudget,
                sources: item.sources,
                year: item.year,
                updatedAt: serverTimestamp(),
            }, { merge: true });
        }
    }

    if (hasChanges) {
        await batch.commit();
    }
    return updatedMonths;
}

export async function ensureMonthInitialized(userId, month, year, existingMonths = null) {
    const key = monthKey(month, year);
    if (existingMonths?.[key]?.budget) {
        return { initialized: false, months: existingMonths };
    }

    const ref = doc(db, 'users', userId, 'budgets', key);
    const snap = await getDoc(ref);

    if (snap.exists()) {
        return { initialized: false, months: existingMonths };
    }

    const monthsObj = existingMonths || (await fetchUserData(userId)).months || {};
    const prevKey = getPrevMonthKey(key);
    const prevBudget = monthsObj?.[prevKey]?.budget;

    let sources = [];
    let total = 0;

    if (prevBudget && prevBudget.sources && prevBudget.sources.length > 0) {
        sources = prevBudget.sources.map(s => ({ name: s.name, amount: Number(s.amount) || 0 }));
        total = sources.reduce((sum, s) => sum + s.amount, 0);
    } else {
        sources = [
            { name: "Parents", amount: 0 },
            { name: "Earnings", amount: 0 }
        ];
        total = 0;
    }

    await setDoc(ref, {
        month: key, // Store as string "YYYY-MM"
        year,
        total,
        budget: total,
        spent: 0,
        remaining: 0,
        carryForwardToNextMonth: 0,
        carryForwardFromPrevMonth: 0,
        availableBudget: total,
        sources,
        updatedAt: serverTimestamp(),
    });

    const nextMonths = {
        ...monthsObj,
        [key]: {
            ...(monthsObj[key] || { expenses: [] }),
            budget: {
                id: key,
                month,
                year,
                monthKeyStr: key,
                total,
                budget: total,
                spent: 0,
                remaining: 0,
                carryForwardToNextMonth: 0,
                carryForwardFromPrevMonth: 0,
                availableBudget: total,
                sources,
                moneyDistribution: null,
            },
        },
    };

    const propagated = await recalculateAndPropagate(userId, null, nextMonths);
    return { initialized: true, months: propagated };
}

// ─────────────────────────────────────────────────────────────
// saveMoneyDistribution — update the moneyDistribution inside monthly budget document
// ─────────────────────────────────────────────────────────────
export async function saveMoneyDistribution(userId, monthKey, distribution) {
    const ref = budgetRef(userId, monthKey);
    await setDoc(ref, {
        moneyDistribution: distribution,
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

// ─────────────────────────────────────────────────────────────
// updateAccountBalances — update the bank, cash, slice balance settings document
// ─────────────────────────────────────────────────────────────
export async function updateAccountBalances(userId, balances) {
    const ref = accountsRef(userId);
    await setDoc(ref, {
        Slice: Number(balances.Slice ?? 0),
        Cash: Number(balances.Cash ?? 0),
        Bank: Number(balances.Bank ?? 0),
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

// ─────────────────────────────────────────────────────────────
// Financial Accounts CRUD & Reconciliation (users/{uid}/financialAccounts)
// ─────────────────────────────────────────────────────────────
export async function createFinancialAccount(userId, payload) {
    const docData = {
        name: (payload.name || '').trim(),
        type: payload.type || 'savings',
        openingBalance: Number(payload.openingBalance || 0),
        currency: payload.currency || 'INR',
        status: payload.status || 'active',
        institution: (payload.institution || '').trim(),
        notes: (payload.notes || '').trim(),
        reconciliations: Array.isArray(payload.reconciliations) ? payload.reconciliations : [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(financialAccountsCol(userId), docData);
    return {
        id: docRef.id,
        ...docData,
        createdAt: toLocalDateString(new Date()),
        updatedAt: toLocalDateString(new Date()),
    };
}

export async function updateFinancialAccount(userId, accountId, payload) {
    const ref = financialAccountRef(userId, accountId);
    const patch = {
        name: (payload.name || '').trim(),
        type: payload.type || 'savings',
        openingBalance: Number(payload.openingBalance || 0),
        currency: payload.currency || 'INR',
        status: payload.status || 'active',
        institution: (payload.institution || '').trim(),
        notes: (payload.notes || '').trim(),
        updatedAt: serverTimestamp(),
    };
    if (Array.isArray(payload.reconciliations)) {
        patch.reconciliations = payload.reconciliations;
    }
    await setDoc(ref, patch, { merge: true });
    return {
        id: accountId,
        ...payload,
        ...patch,
        updatedAt: toLocalDateString(new Date()),
    };
}

export async function deleteFinancialAccount(userId, accountId) {
    await deleteDoc(financialAccountRef(userId, accountId));
}

export async function reconcileFinancialAccount(userId, accountId, reconciliations = []) {
    await setDoc(financialAccountRef(userId, accountId), {
        reconciliations,
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

// ─────────────────────────────────────────────────────────────
// Budget Settings (Annual budgets, 50/30/20 toggle, thresholds)
// ─────────────────────────────────────────────────────────────
export async function upsertBudgetSettings(userId, settings) {
    await setDoc(budgetSettingsRef(userId), {
        annualBudgets: settings.annualBudgets || {},
        enable503020: settings.enable503020 !== false,
        alertThresholdPct: Number(settings.alertThresholdPct || 80),
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

// ─────────────────────────────────────────────────────────────
// investments & investmentTransactions CRUD
// ─────────────────────────────────────────────────────────────
export async function createInvestment(userId, inv) {
    const docData = {
        name: inv.name || '',
        symbol: inv.symbol || '',
        assetClass: inv.assetClass || inv.type || 'custom',
        type: inv.assetClass || inv.type || 'custom',
        amount: Number(inv.amount || 0),
        date: inv.date || toLocalDateString(new Date()),
        currency: inv.currency || 'INR',
        valuationMode: inv.valuationMode || 'total_value',
        currentPrice: inv.currentPrice !== undefined && inv.currentPrice !== null && inv.currentPrice !== '' ? Number(inv.currentPrice) : null,
        currentValue: inv.currentValue !== undefined && inv.currentValue !== null && inv.currentValue !== '' ? Number(inv.currentValue) : null,
        lastValuedAt: inv.lastValuedAt || null,
        valuationHistory: Array.isArray(inv.valuationHistory) ? inv.valuationHistory : [],
        linkedAccountId: inv.linkedAccountId || '',
        priceSource: inv.priceSource || 'manual',
        status: inv.status || 'active',
        notes: inv.notes || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(investmentsCol(userId), docData);
    return {
        id: docRef.id,
        ...docData,
        createdAt: toLocalDateString(new Date()),
    };
}

export async function updateInvestment(userId, id, inv) {
    const ref = investmentRef(userId, id);
    const patch = {
        name: inv.name || '',
        symbol: inv.symbol || '',
        assetClass: inv.assetClass || inv.type || 'custom',
        type: inv.assetClass || inv.type || 'custom',
        amount: Number(inv.amount || 0),
        date: inv.date || '',
        currency: inv.currency || 'INR',
        valuationMode: inv.valuationMode || 'total_value',
        currentPrice: inv.currentPrice !== undefined && inv.currentPrice !== null && inv.currentPrice !== '' ? Number(inv.currentPrice) : null,
        currentValue: inv.currentValue !== undefined && inv.currentValue !== null && inv.currentValue !== '' ? Number(inv.currentValue) : null,
        lastValuedAt: inv.lastValuedAt || null,
        linkedAccountId: inv.linkedAccountId || '',
        priceSource: inv.priceSource || 'manual',
        status: inv.status || 'active',
        notes: inv.notes || '',
        updatedAt: serverTimestamp(),
    };
    if (Array.isArray(inv.valuationHistory)) {
        patch.valuationHistory = inv.valuationHistory;
    }
    await setDoc(ref, patch, { merge: true });
    return { id, ...inv, ...patch };
}

export async function updateInvestmentValuation(userId, holdingId, valuation) {
    const patch = {
        currentPrice: valuation.currentPrice !== undefined && valuation.currentPrice !== null && valuation.currentPrice !== '' ? Number(valuation.currentPrice) : null,
        currentValue: valuation.currentValue !== undefined && valuation.currentValue !== null && valuation.currentValue !== '' ? Number(valuation.currentValue) : null,
        lastValuedAt: valuation.lastValuedAt || toLocalDateString(new Date()),
        valuationHistory: Array.isArray(valuation.valuationHistory) ? valuation.valuationHistory : [],
        updatedAt: serverTimestamp(),
    };
    await setDoc(investmentRef(userId, holdingId), patch, { merge: true });
    return patch;
}

export async function deleteInvestment(userId, id, { cascadeTransactions = true } = {}) {
    await deleteDoc(investmentRef(userId, id));
    if (cascadeTransactions) {
        const linkedSnap = await getDocs(query(invTxCol(userId), where('holdingId', '==', id)));
        if (!linkedSnap.empty) {
            const batch = writeBatch(db);
            linkedSnap.forEach(s => batch.delete(s.ref));
            await batch.commit();
        }
    }
}

export async function createInvestmentTransaction(userId, tx) {
    const docData = {
        holdingId: tx.holdingId || '',
        holdingName: tx.holdingName || '',
        type: tx.type || 'buy',
        date: tx.date || toLocalDateString(new Date()),
        units: Number(tx.units || 0),
        pricePerUnit: Number(tx.pricePerUnit || 0),
        amount: Number(tx.amount || 0),
        fees: Number(tx.fees || 0),
        reinvested: Boolean(tx.reinvested),
        actionType: tx.actionType || '',
        splitRatio: Number(tx.splitRatio || 0),
        unitDelta: Number(tx.unitDelta || 0),
        accountId: tx.accountId || '',
        accountName: tx.accountName || '',
        notes: tx.notes || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(invTxCol(userId), docData);
    return { id: docRef.id, ...docData, createdAt: toLocalDateString(new Date()) };
}

export async function deleteInvestmentTransaction(userId, txId) {
    await deleteDoc(invTxRef(userId, txId));
}

// ─────────────────────────────────────────────────────────────
// Assets & Liabilities CRUD (users/{uid}/assets & liabilities)
// ─────────────────────────────────────────────────────────────
export async function createAsset(userId, payload) {
    const docData = {
        name: (payload.name || '').trim(),
        category: payload.category || 'custom',
        purchaseValue: Number(payload.purchaseValue || 0),
        currentValue: Number(payload.currentValue || 0),
        purchaseDate: payload.purchaseDate || '',
        valuationDate: payload.valuationDate || toLocalDateString(new Date()),
        currency: payload.currency || 'INR',
        notes: (payload.notes || '').trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(assetsCol(userId), docData);
    return { id: ref.id, ...docData, createdAt: toLocalDateString(new Date()) };
}

export async function updateAsset(userId, assetId, payload) {
    const patch = {
        name: (payload.name || '').trim(),
        category: payload.category || 'custom',
        purchaseValue: Number(payload.purchaseValue || 0),
        currentValue: Number(payload.currentValue || 0),
        purchaseDate: payload.purchaseDate || '',
        valuationDate: payload.valuationDate || toLocalDateString(new Date()),
        currency: payload.currency || 'INR',
        notes: (payload.notes || '').trim(),
        updatedAt: serverTimestamp(),
    };
    await setDoc(assetRef(userId, assetId), patch, { merge: true });
    return { id: assetId, ...payload, ...patch };
}

export async function deleteAsset(userId, assetId) {
    await deleteDoc(assetRef(userId, assetId));
}

export async function createLiability(userId, payload) {
    const docData = {
        name: (payload.name || '').trim(),
        category: payload.category || 'other_loan',
        lender: (payload.lender || '').trim(),
        originalPrincipal: Number(payload.originalPrincipal || 0),
        outstandingBalance: Number(payload.outstandingBalance || 0),
        interestRatePct: Number(payload.interestRatePct || 0),
        emiAmount: Number(payload.emiAmount || 0),
        dueDate: payload.dueDate || '',
        startDate: payload.startDate || '',
        currency: payload.currency || 'INR',
        status: payload.status || (Number(payload.outstandingBalance || 0) <= 0 ? 'closed' : 'active'),
        notes: (payload.notes || '').trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    const ref = await addDoc(liabilitiesCol(userId), docData);
    return { id: ref.id, ...docData, createdAt: toLocalDateString(new Date()) };
}

export async function updateLiability(userId, liabilityId, payload) {
    const outstandingBalance = Math.max(0, Number(payload.outstandingBalance || 0));
    const patch = {
        name: (payload.name || '').trim(),
        category: payload.category || 'other_loan',
        lender: (payload.lender || '').trim(),
        originalPrincipal: Number(payload.originalPrincipal || 0),
        outstandingBalance,
        interestRatePct: Number(payload.interestRatePct || 0),
        emiAmount: Number(payload.emiAmount || 0),
        dueDate: payload.dueDate || '',
        startDate: payload.startDate || '',
        currency: payload.currency || 'INR',
        status: outstandingBalance <= 0 ? 'closed' : (payload.status || 'active'),
        notes: (payload.notes || '').trim(),
        updatedAt: serverTimestamp(),
    };
    await setDoc(liabilityRef(userId, liabilityId), patch, { merge: true });
    return { id: liabilityId, ...payload, ...patch };
}

export async function deleteLiability(userId, liabilityId) {
    await deleteDoc(liabilityRef(userId, liabilityId));
}

// ─────────────────────────────────────────────────────────────
// clearAllUserData — deletes ALL data for a user across every
// subcollection. Uses batched writes for efficiency.
// ─────────────────────────────────────────────────────────────
export async function clearAllUserData(userId) {
    // All top-level collections that store documents
    const collections = [
        collection(db, 'users', userId, 'expenses'),
        collection(db, 'users', userId, 'budgets'),
        collection(db, 'users', userId, 'notes'),
        collection(db, 'users', userId, 'recurringExpenses'),
        collection(db, 'users', userId, 'savingsGoals'),
        collection(db, 'users', userId, 'incomeEntries'),
        collection(db, 'users', userId, 'buckets'),
        collection(db, 'users', userId, 'investments'),
        collection(db, 'users', userId, 'investmentTransactions'),
        collection(db, 'users', userId, 'assets'),
        collection(db, 'users', userId, 'liabilities'),
        collection(db, 'users', userId, 'cards'),
        collection(db, 'users', userId, 'cardBills'),
        collection(db, 'users', userId, 'cardPayments'),
        collection(db, 'users', userId, 'cardTransactions'),
        collection(db, 'users', userId, 'emiHistory'),
        collection(db, 'users', userId, 'rewardHistory'),
        collection(db, 'users', userId, 'financialAccounts'),
    ];

    // Single-document refs (not collections)
    const singleDocs = [
        doc(db, 'users', userId, 'customCategories', 'default'),
        doc(db, 'users', userId, 'customIncomeCategories', 'default'),
        doc(db, 'users', userId, 'accounts', 'default'),
        doc(db, 'users', userId, 'budgetSettings', 'default'),
    ];

    // Fetch all collection docs in parallel
    const snaps = await Promise.all(collections.map(col => getDocs(col)));

    // Batch delete in chunks of 500 (Firestore limit)
    const allRefs = [
        ...snaps.flatMap(snap => snap.docs.map(d => d.ref)),
        ...singleDocs,
    ];

    const CHUNK = 500;
    for (let i = 0; i < allRefs.length; i += CHUNK) {
        const batch = writeBatch(db);
        allRefs.slice(i, i + CHUNK).forEach(ref => batch.delete(ref));
        await batch.commit();
    }
}
