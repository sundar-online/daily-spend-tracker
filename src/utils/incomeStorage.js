import {
    collection,
    addDoc,
    doc,
    deleteDoc,
    getDoc,
    setDoc,
    getDocs,
    updateDoc,
    query,
    orderBy,
    writeBatch,
    serverTimestamp
} from 'firebase/firestore';
import { db } from './firebaseClient';
import { toLocalDateString } from './formatters';
import { deriveMonthKeyFromDate, generateStableId } from './financeCalculations';
import { CURRENT_MONTH, CURRENT_YEAR } from './constants';

export const incomeCol = (uid) => collection(db, 'users', uid, 'incomeEntries');
export const incomeRef = (uid, id) => doc(db, 'users', uid, 'incomeEntries', id);
export const customIncomeCatsRef = (uid) => doc(db, 'users', uid, 'customIncomeCategories', 'default');
export const bucketsCol = (uid) => collection(db, 'users', uid, 'buckets');
export const bucketRef = (uid, id) => doc(db, 'users', uid, 'buckets', id);

export const PRESET_INCOME_CATEGORIES = [
    "Salary",
    "Freelance",
    "Investment",
    "Gifts",
    "Refunds",
    "Other"
];

export const DEFAULT_BUCKETS = ["Daily", "Savings", "Entertainment", "Rent"];

/**
 * Append a new income entry as a separate Firestore document.
 * Each call ALWAYS creates a brand-new document — never overwrites or merges.
 * Supports an optional `splits` array for bucket allocations.
 *
 * @param {string} userId
 * @param {{
 *   source: string,
 *   amount: number,
 *   date: string,
 *   category: string,
 *   splits?: Array<{ bucketId: string, bucketName: string, type: 'percent'|'fixed', value: number, resolvedAmount: number }>
 * }} entry
 * @returns {Promise<{ id: string, ...entry }>}
 */
export async function addIncomeEntry(userId, entry) {
    // Enforce positive amount before writing to Firestore
    const amount = Number(entry.amount);
    if (!amount || amount <= 0) {
        throw new Error('Income amount must be a positive number greater than zero.');
    }

    const dateStr = entry.date || toLocalDateString(new Date());

    // Derive monthKey from the entry date so we can filter by month reliably
    const entryMonthKey = deriveMonthKeyFromDate(dateStr, CURRENT_MONTH, CURRENT_YEAR);

    const splits = Array.isArray(entry.splits) ? entry.splits.map(s => ({
        bucketId: s.bucketId || '',
        bucketName: (s.bucketName || '').trim(),
        type: s.type === 'percent' ? 'percent' : 'fixed',
        value: Number(s.value || 0),
        resolvedAmount: Number(s.resolvedAmount || 0)
    })) : [];

    const txId = entry.txId || generateStableId('inc');
    const docData = {
        txId,
        type:          entry.type || 'income',
        source:        (entry.source || entry.name || '').trim(),
        amount,
        currency:      entry.currency || 'INR',
        date:          dateStr,
        category:      entry.category || 'Other',
        subCategory:   entry.subCategory || '',
        accountId:     entry.accountId || '',
        accountName:   entry.accountName || '',
        paymentMethod: entry.paymentMethod || '',
        note:          entry.note || '',
        attachment:    entry.attachment || null,
        monthKey:      entryMonthKey,          // indexed field for reliable month queries
        splits,
        createdAt:     serverTimestamp(),
        updatedAt:     serverTimestamp(),
    };

    const col = incomeCol(userId);
    const docRef = await addDoc(col, docData);

    return {
        id: docRef.id,
        txId,
        type: docData.type,
        source: docData.source,
        amount,
        currency: docData.currency,
        date: dateStr,
        category: docData.category,
        subCategory: docData.subCategory,
        accountId: docData.accountId,
        accountName: docData.accountName,
        paymentMethod: docData.paymentMethod,
        note: docData.note,
        attachment: docData.attachment,
        monthKey: entryMonthKey,
        splits,
    };
}

/**
 * Update an existing income entry document.
 */
export async function updateIncomeEntry(userId, entryId, entry) {
    const amount = Number(entry.amount);
    if (!amount || amount <= 0) {
        throw new Error('Income amount must be a positive number greater than zero.');
    }
    const dateStr = entry.date || toLocalDateString(new Date());
    const entryMonthKey = deriveMonthKeyFromDate(dateStr, CURRENT_MONTH, CURRENT_YEAR);
    const splits = Array.isArray(entry.splits) ? entry.splits.map(s => ({
        bucketId: s.bucketId || '',
        bucketName: (s.bucketName || '').trim(),
        type: s.type === 'percent' ? 'percent' : 'fixed',
        value: Number(s.value || 0),
        resolvedAmount: Number(s.resolvedAmount || 0)
    })) : undefined;

    const patch = {
        type:          entry.type || 'income',
        source:        (entry.source || entry.name || '').trim(),
        amount,
        currency:      entry.currency || 'INR',
        date:          dateStr,
        category:      entry.category || 'Other',
        subCategory:   entry.subCategory || '',
        accountId:     entry.accountId || '',
        accountName:   entry.accountName || '',
        paymentMethod: entry.paymentMethod || '',
        note:          entry.note || '',
        attachment:    entry.attachment ?? null,
        monthKey:      entryMonthKey,
        updatedAt:     serverTimestamp(),
    };
    if (splits !== undefined) patch.splits = splits;

    await setDoc(incomeRef(userId, entryId), patch, { merge: true });
    return {
        id: entryId,
        ...entry,
        ...patch,
    };
}

/**
 * Delete a single income entry document by its Firestore document ID.
 */
export async function deleteIncomeEntry(userId, entryId) {
    const ref = incomeRef(userId, entryId);
    await deleteDoc(ref);
}

/**
 * Fetch custom income categories for a user.
 * @param {string} userId
 * @returns {Promise<string[]>}
 */
export async function fetchCustomIncomeCategories(userId) {
    if (!userId) return [];
    try {
        const snap = await getDoc(customIncomeCatsRef(userId));
        if (snap && snap.exists && snap.exists()) {
            const data = snap.data();
            return Array.isArray(data.categories) ? data.categories : [];
        }
        return [];
    } catch (err) {
        console.error('Failed to fetch custom income categories:', err);
        return [];
    }
}

/**
 * Save the entire list of custom income categories to Firestore.
 * @param {string} userId
 * @param {string[]} categories
 */
export async function saveCustomIncomeCategories(userId, categories) {
    if (!userId) return;
    const ref = customIncomeCatsRef(userId);
    await setDoc(ref, {
        categories,
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

/**
 * Add a new custom income category with trimmed, case-insensitive duplicate check.
 * Checks against both fixed presets (Salary, Freelance, etc.) and existing custom categories.
 *
 * @param {string} userId
 * @param {string} newCategoryName
 * @param {string[]} currentCustomCategories
 * @returns {Promise<{ success: boolean, category: string, categories: string[], isExisting?: boolean }>}
 */
export async function addCustomIncomeCategory(userId, newCategoryName, currentCustomCategories = []) {
    const trimmed = (newCategoryName || '').trim();
    if (!trimmed) {
        throw new Error('Category name cannot be empty.');
    }

    const lower = trimmed.toLowerCase();

    // 1. Check against preset categories
    const matchedPreset = PRESET_INCOME_CATEGORIES.find(c => c.toLowerCase() === lower);
    if (matchedPreset) {
        return { success: true, category: matchedPreset, categories: currentCustomCategories, isExisting: true };
    }

    // 2. Check against existing custom categories
    const matchedCustom = (currentCustomCategories || []).find(c => c.toLowerCase() === lower);
    if (matchedCustom) {
        return { success: true, category: matchedCustom, categories: currentCustomCategories, isExisting: true };
    }

    // 3. Append new custom category
    const updated = [...(currentCustomCategories || []), trimmed];
    if (userId) {
        await saveCustomIncomeCategories(userId, updated);
    }
    return { success: true, category: trimmed, categories: updated, isExisting: false };
}

// ─────────────────────────────────────────────────────────────────────────────
// ALLOCATION BUCKETS CRUD
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetch all allocation buckets for a user.
 * Seeds initial starter buckets (Daily, Savings, Entertainment, Rent) if none exist.
 *
 * @param {string} userId
 * @returns {Promise<Array<{ id: string, name: string, order: number, createdAt: any }>>}
 */
export async function fetchBuckets(userId) {
    if (!userId) return [];
    try {
        const col = bucketsCol(userId);
        const q = query(col, orderBy('order', 'asc'));
        const snap = await getDocs(q);
        if (!snap.empty) {
            const list = [];
            snap.forEach(docSnap => {
                const data = docSnap.data();
                list.push({
                    id: docSnap.id,
                    name: data.name || '',
                    order: data.order ?? 0,
                    createdAt: data.createdAt || null
                });
            });
            return list;
        }

        // Seed default starter buckets if empty
        const seeded = [];
        for (let i = 0; i < DEFAULT_BUCKETS.length; i++) {
            const name = DEFAULT_BUCKETS[i];
            const docRef = await addDoc(col, {
                name,
                order: i,
                createdAt: serverTimestamp()
            });
            seeded.push({ id: docRef.id, name, order: i, createdAt: null });
        }
        return seeded;
    } catch (err) {
        console.error('Failed to fetch/seed buckets with order query, trying fallback:', err);
        try {
            const snap = await getDocs(bucketsCol(userId));
            if (!snap.empty) {
                const list = [];
                snap.forEach(docSnap => {
                    const data = docSnap.data();
                    list.push({
                        id: docSnap.id,
                        name: data.name || '',
                        order: data.order ?? 0,
                        createdAt: data.createdAt || null
                    });
                });
                return list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
            }

            // Seed fallback
            const col = bucketsCol(userId);
            const seeded = [];
            for (let i = 0; i < DEFAULT_BUCKETS.length; i++) {
                const name = DEFAULT_BUCKETS[i];
                const docRef = await addDoc(col, {
                    name,
                    order: i,
                    createdAt: serverTimestamp()
                });
                seeded.push({ id: docRef.id, name, order: i, createdAt: null });
            }
            return seeded;
        } catch (fallbackErr) {
            console.error('Failed fallback bucket fetch:', fallbackErr);
            return DEFAULT_BUCKETS.map((name, i) => ({ id: `default-${i}`, name, order: i }));
        }
    }
}

/**
 * Create a new allocation bucket for a user.
 *
 * @param {string} userId
 * @param {string} name
 * @param {number} [order]
 * @returns {Promise<{ id: string, name: string, order: number }>}
 */
export async function createBucket(userId, name, order = Date.now()) {
    const trimmed = (name || '').trim();
    if (!trimmed) {
        throw new Error('Bucket name cannot be empty.');
    }
    const col = bucketsCol(userId);
    const docRef = await addDoc(col, {
        name: trimmed,
        order,
        createdAt: serverTimestamp()
    });
    return { id: docRef.id, name: trimmed, order };
}

/**
 * Update an existing bucket (e.g. rename).
 *
 * @param {string} userId
 * @param {string} bucketId
 * @param {{ name?: string, order?: number }} updates
 */
export async function updateBucket(userId, bucketId, updates) {
    if (!userId || !bucketId) return;
    const ref = bucketRef(userId, bucketId);
    await updateDoc(ref, {
        ...updates,
        updatedAt: serverTimestamp()
    });
}

/**
 * Delete a bucket by ID.
 *
 * @param {string} userId
 * @param {string} bucketId
 */
export async function deleteBucket(userId, bucketId) {
    if (!userId || !bucketId) return;
    const ref = bucketRef(userId, bucketId);
    await deleteDoc(ref);
}

/**
 * Reorder buckets in batch.
 *
 * @param {string} userId
 * @param {Array<{ id: string }>} orderedBuckets
 */
export async function reorderBuckets(userId, orderedBuckets) {
    if (!userId || !Array.isArray(orderedBuckets)) return;
    try {
        const batch = writeBatch(db);
        orderedBuckets.forEach((b, idx) => {
            const ref = bucketRef(userId, b.id);
            batch.update(ref, { order: idx });
        });
        await batch.commit();
    } catch (err) {
        console.error('Failed to batch reorder buckets:', err);
    }
}
