import { collection, addDoc, doc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebaseClient';

export const incomeCol = (uid) => collection(db, 'users', uid, 'incomeEntries');
export const incomeRef = (uid, id) => doc(db, 'users', uid, 'incomeEntries', id);

export async function addIncomeEntry(userId, entry) {
    const col = incomeCol(userId);
    const docRef = await addDoc(col, {
        source: entry.source || '',
        amount: Number(entry.amount || 0),
        date: entry.date || new Date().toISOString().split('T')[0],
        category: entry.category || 'Other',
        createdAt: serverTimestamp(),
    });
    return { id: docRef.id, ...entry };
}

export async function deleteIncomeEntry(userId, entryId) {
    const ref = incomeRef(userId, entryId);
    await deleteDoc(ref);
}
