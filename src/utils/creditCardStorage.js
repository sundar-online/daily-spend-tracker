import {
    doc,
    collection,
    getDocs,
    getDoc,
    setDoc,
    addDoc,
    deleteDoc,
    serverTimestamp,
    query,
    orderBy,
    where,
    writeBatch,
} from 'firebase/firestore';
import { db } from './firebaseClient';

// ─────────────────────────────────────────────────────────────
// Path helpers — all under users/{userId}/
// ─────────────────────────────────────────────────────────────
const cardsCol       = (uid) => collection(db, 'users', uid, 'cards');
const cardRef        = (uid, id) => doc(db, 'users', uid, 'cards', id);
const cardBillsCol   = (uid) => collection(db, 'users', uid, 'cardBills');
const cardBillRef    = (uid, id) => doc(db, 'users', uid, 'cardBills', id);
const cardPayCol     = (uid) => collection(db, 'users', uid, 'cardPayments');
const cardTxnCol     = (uid) => collection(db, 'users', uid, 'cardTransactions');
const emiCol         = (uid) => collection(db, 'users', uid, 'emiHistory');
const emiRef         = (uid, id) => doc(db, 'users', uid, 'emiHistory', id);
const rewardCol      = (uid) => collection(db, 'users', uid, 'rewardHistory');

// ─────────────────────────────────────────────────────────────
// CARDS
// ─────────────────────────────────────────────────────────────

export async function fetchAllCards(userId) {
    const snap = await getDocs(query(cardsCol(userId), orderBy('createdAt', 'desc')));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function createCard(userId, payload) {
    const ref = await addDoc(cardsCol(userId), {
        bankName:          payload.bankName || '',
        cardName:          payload.cardName || '',
        last4:             String(payload.last4 || '').slice(-4),
        creditLimit:       Number(payload.creditLimit || 0),
        billingDate:       Number(payload.billingDate || 1),
        dueDate:           Number(payload.dueDate || 15),
        interestRate:      Number(payload.interestRate || 36),
        minDuePct:         Number(payload.minDuePct || 5),
        annualFee:         Number(payload.annualFee || 0),
        joiningFee:        Number(payload.joiningFee || 0),
        rewardProgram:     payload.rewardProgram || '',
        cashbackPct:       Number(payload.cashbackPct || 0),
        network:           payload.network || 'Visa',
        cardColor:         payload.cardColor || '#A855F7',
        notes:             payload.notes || '',
        status:            'active',
        outstandingBalance: 0,
        rewardPoints:      0,
        cashbackEarned:    0,
        createdAt:         serverTimestamp(),
        updatedAt:         serverTimestamp(),
    });
    return ref.id;
}

export async function updateCard(userId, cardId, payload) {
    const ref = cardRef(userId, cardId);
    await setDoc(ref, {
        bankName:      payload.bankName,
        cardName:      payload.cardName,
        last4:         String(payload.last4 || '').slice(-4),
        creditLimit:   Number(payload.creditLimit || 0),
        billingDate:   Number(payload.billingDate || 1),
        dueDate:       Number(payload.dueDate || 15),
        interestRate:  Number(payload.interestRate || 36),
        minDuePct:     Number(payload.minDuePct || 5),
        annualFee:     Number(payload.annualFee || 0),
        joiningFee:    Number(payload.joiningFee || 0),
        rewardProgram: payload.rewardProgram || '',
        cashbackPct:   Number(payload.cashbackPct || 0),
        network:       payload.network || 'Visa',
        cardColor:     payload.cardColor || '#A855F7',
        notes:         payload.notes || '',
        updatedAt:     serverTimestamp(),
    }, { merge: true });
}

/** Soft-delete: marks card as frozen instead of removing data */
export async function deleteCard(userId, cardId) {
    await setDoc(cardRef(userId, cardId), {
        status:    'deleted',
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

/** Update outstanding balance directly (used after payments) */
export async function updateCardOutstanding(userId, cardId, newOutstanding) {
    await setDoc(cardRef(userId, cardId), {
        outstandingBalance: Math.max(0, Number(newOutstanding)),
        updatedAt:          serverTimestamp(),
    }, { merge: true });
}

/** Increment outstanding + cashback + points when a card transaction is posted */
export async function incrementCardBalance(userId, cardId, amount, cashbackPct) {
    const snap = await getDoc(cardRef(userId, cardId));
    if (!snap.exists()) return;
    const card = snap.data();
    const cashback = Number(((amount * (cashbackPct || card.cashbackPct || 0)) / 100).toFixed(2));
    const points   = Math.floor(amount / 100); // 1 point per ₹100
    await setDoc(cardRef(userId, cardId), {
        outstandingBalance: Number((card.outstandingBalance || 0) + amount),
        cashbackEarned:     Number((card.cashbackEarned || 0) + cashback),
        rewardPoints:       Number((card.rewardPoints || 0) + points),
        updatedAt:          serverTimestamp(),
    }, { merge: true });
    return { cashback, points };
}

export async function decrementCardBalance(userId, cardId, amount) {
    const snap = await getDoc(cardRef(userId, cardId));
    if (!snap.exists()) return;
    const card = snap.data();
    const cashbackPct = card.cashbackPct || 0;
    const cashback = Number(((amount * cashbackPct) / 100).toFixed(2));
    const points   = Math.floor(amount / 100);
    await setDoc(cardRef(userId, cardId), {
        outstandingBalance: Math.max(0, Number((card.outstandingBalance || 0) - amount)),
        cashbackEarned:     Math.max(0, Number((card.cashbackEarned || 0) - cashback)),
        rewardPoints:       Math.max(0, Number((card.rewardPoints || 0) - points)),
        updatedAt:          serverTimestamp(),
    }, { merge: true });
}

export async function deleteCardTransactionByExpenseId(userId, expenseId) {
    const q = query(cardTxnCol(userId), where('expenseId', '==', expenseId));
    const snap = await getDocs(q);
    if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach(d => {
            batch.delete(doc(db, 'users', userId, 'cardTransactions', d.id));
        });
        await batch.commit();
    }
}

// ─────────────────────────────────────────────────────────────
// CARD BILLS
// ─────────────────────────────────────────────────────────────

/**
 * Upsert (create or update) a monthly bill for a card.
 * billMonth format: "YYYY-MM"
 */
export async function upsertCardBill(userId, cardId, billMonth, data) {
    // Check if a bill already exists for this card + month
    const q = query(
        cardBillsCol(userId),
        where('cardId', '==', cardId),
        where('billMonth', '==', billMonth)
    );
    const existing = await getDocs(q);

    if (!existing.empty) {
        const billDoc = existing.docs[0];
        await setDoc(cardBillRef(userId, billDoc.id), {
            totalSpend:       Number(data.totalSpend || 0),
            previousBalance:  Number(data.previousBalance || 0),
            outstandingAmount: Number(data.outstandingAmount || 0),
            minDue:           Number(data.minDue || 0),
            interestCharges:  Number(data.interestCharges || 0),
            fees:             Number(data.fees || 0),
            dueDate:          data.dueDate || '',
            paymentStatus:    data.paymentStatus || 'pending',
            updatedAt:        serverTimestamp(),
        }, { merge: true });
        return billDoc.id;
    }

    const ref = await addDoc(cardBillsCol(userId), {
        cardId,
        billMonth,
        totalSpend:       Number(data.totalSpend || 0),
        previousBalance:  Number(data.previousBalance || 0),
        outstandingAmount: Number(data.outstandingAmount || 0),
        minDue:           Number(data.minDue || 0),
        interestCharges:  Number(data.interestCharges || 0),
        fees:             Number(data.fees || 0),
        dueDate:          data.dueDate || '',
        paymentStatus:    data.paymentStatus || 'pending',
        generatedAt:      serverTimestamp(),
        paidAt:           null,
    });
    return ref.id;
}

export async function fetchCardBills(userId, cardId) {
    const q = query(
        cardBillsCol(userId),
        where('cardId', '==', cardId),
        orderBy('billMonth', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function fetchAllCardBills(userId) {
    const snap = await getDocs(query(cardBillsCol(userId), orderBy('billMonth', 'desc')));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function markBillPaid(userId, billId, cardId, amountPaid) {
    // Update bill status
    await setDoc(cardBillRef(userId, billId), {
        paymentStatus: 'paid',
        paidAt:        serverTimestamp(),
        updatedAt:     serverTimestamp(),
    }, { merge: true });

    // Reduce card outstanding
    const snap = await getDoc(cardRef(userId, cardId));
    if (snap.exists()) {
        const current = snap.data().outstandingBalance || 0;
        await updateCardOutstanding(userId, cardId, current - amountPaid);
    }
}

// ─────────────────────────────────────────────────────────────
// CARD PAYMENTS
// ─────────────────────────────────────────────────────────────

export async function recordCardPayment(userId, payload) {
    // 1. Insert payment record
    const ref = await addDoc(cardPayCol(userId), {
        cardId:        payload.cardId,
        billId:        payload.billId || null,
        amount:        Number(payload.amount || 0),
        paymentDate:   payload.paymentDate || new Date().toISOString().split('T')[0],
        paymentSource: payload.paymentSource || 'Bank',
        reference:     payload.reference || '',
        note:          payload.note || '',
        createdAt:     serverTimestamp(),
    });

    // 2. Reduce outstanding on the card
    const cardSnap = await getDoc(cardRef(userId, payload.cardId));
    if (cardSnap.exists()) {
        const current = cardSnap.data().outstandingBalance || 0;
        const newBal  = Math.max(0, current - Number(payload.amount));
        await updateCardOutstanding(userId, payload.cardId, newBal);
    }

    // 3. If billId provided, update bill status
    if (payload.billId) {
        const billSnap = await getDoc(cardBillRef(userId, payload.billId));
        if (billSnap.exists()) {
            const bill = billSnap.data();
            const outstanding = bill.outstandingAmount || 0;
            const newStatus = Number(payload.amount) >= outstanding ? 'paid' : 'pending';
            await setDoc(cardBillRef(userId, payload.billId), {
                paymentStatus: newStatus,
                paidAt:        newStatus === 'paid' ? serverTimestamp() : null,
                updatedAt:     serverTimestamp(),
            }, { merge: true });
        }
    }

    return ref.id;
}

export async function fetchCardPayments(userId, cardId) {
    const q = query(
        cardPayCol(userId),
        where('cardId', '==', cardId),
        orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─────────────────────────────────────────────────────────────
// CARD TRANSACTIONS (linked to expenses)
// ─────────────────────────────────────────────────────────────

export async function insertCreditCardTransaction(userId, payload) {
    const ref = await addDoc(cardTxnCol(userId), {
        cardId:        payload.cardId,
        expenseId:     payload.expenseId || '',
        amount:        Number(payload.amount || 0),
        merchantName:  payload.merchantName || payload.name || '',
        category:      payload.category || '',
        date:          payload.date || new Date().toISOString().split('T')[0],
        billMonth:     payload.billMonth || '',
        cashbackEarned: Number(payload.cashbackEarned || 0),
        pointsEarned:  Number(payload.pointsEarned || 0),
        isEmi:         payload.isEmi || false,
        emiId:         payload.emiId || null,
        createdAt:     serverTimestamp(),
    });

    // Auto-increment card balance and update monthly card bill
    const cardSnap = await getDoc(cardRef(userId, payload.cardId));
    if (cardSnap.exists()) {
        const card = cardSnap.data();
        const cashbackPct = card.cashbackPct || 0;
        await incrementCardBalance(userId, payload.cardId, Number(payload.amount), cashbackPct);

        if (payload.billMonth) {
            const newOutstanding = Number(card.outstandingBalance || 0) + Number(payload.amount || 0);
            const minDuePct = Number(card.minDuePct || 5);
            const existingBillQ = query(
                cardBillsCol(userId),
                where('cardId', '==', payload.cardId),
                where('billMonth', '==', payload.billMonth)
            );
            const existingBillSnap = await getDocs(existingBillQ);
            const prevSpend = existingBillSnap.empty ? 0 : Number(existingBillSnap.docs[0].data().totalSpend || 0);
            const [yStr, mStr] = payload.billMonth.split('-');
            const yNum = parseInt(yStr, 10);
            const mIdx = parseInt(mStr, 10) - 1;
            const dueDay = Number(card.dueDate || 15);
            const maxDay = new Date(yNum, mIdx + 1, 0).getDate();
            const dueDateIso = `${yStr}-${mStr}-${String(Math.min(dueDay, maxDay)).padStart(2, '0')}`;
            await upsertCardBill(userId, payload.cardId, payload.billMonth, {
                totalSpend: prevSpend + Number(payload.amount || 0),
                previousBalance: existingBillSnap.empty ? Number(card.outstandingBalance || 0) : Number(existingBillSnap.docs[0].data().previousBalance || 0),
                outstandingAmount: newOutstanding,
                minDue: Math.round(newOutstanding * (minDuePct / 100)),
                dueDate: dueDateIso,
                paymentStatus: 'pending',
            });
        }
    }

    return ref.id;
}

export async function fetchCardTransactions(userId, cardId) {
    const q = query(
        cardTxnCol(userId),
        where('cardId', '==', cardId),
        orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function fetchAllCardTransactions(userId) {
    const snap = await getDocs(query(cardTxnCol(userId), orderBy('createdAt', 'desc')));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─────────────────────────────────────────────────────────────
// EMI HISTORY
// ─────────────────────────────────────────────────────────────

export async function createEmi(userId, payload) {
    // Compute completion date
    const start       = new Date(payload.startDate + 'T00:00:00');
    const completion  = new Date(start);
    completion.setMonth(completion.getMonth() + Number(payload.months));

    const ref = await addDoc(emiCol(userId), {
        cardId:         payload.cardId,
        purchaseName:   payload.purchaseName || '',
        totalAmount:    Number(payload.totalAmount || 0),
        emiAmount:      Number(payload.emiAmount || 0),
        months:         Number(payload.months || 1),
        interestRate:   Number(payload.interestRate || 0),
        paidMonths:     0,
        startDate:      payload.startDate,
        completionDate: completion.toISOString().split('T')[0],
        isActive:       true,
        createdAt:      serverTimestamp(),
    });
    return ref.id;
}

export async function markEmiMonthPaid(userId, emiId, currentPaidMonths) {
    await setDoc(emiRef(userId, emiId), {
        paidMonths: currentPaidMonths + 1,
        updatedAt:  serverTimestamp(),
    }, { merge: true });
}

export async function closeEmi(userId, emiId) {
    await setDoc(emiRef(userId, emiId), {
        isActive:  false,
        updatedAt: serverTimestamp(),
    }, { merge: true });
}

export async function deleteEmi(userId, emiId) {
    await deleteDoc(emiRef(userId, emiId));
}

export async function fetchEmis(userId, cardId) {
    const q = query(
        emiCol(userId),
        where('cardId', '==', cardId),
        orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function fetchAllEmis(userId) {
    const snap = await getDocs(query(emiCol(userId), orderBy('createdAt', 'desc')));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─────────────────────────────────────────────────────────────
// REWARD HISTORY
// ─────────────────────────────────────────────────────────────

export async function createRewardEntry(userId, payload) {
    const ref = await addDoc(rewardCol(userId), {
        cardId:      payload.cardId,
        type:        payload.type || 'points',   // "points" | "cashback" | "miles"
        amount:      Number(payload.amount || 0),
        description: payload.description || '',
        redeemedAt:  payload.redeemedAt || new Date().toISOString().split('T')[0],
        createdAt:   serverTimestamp(),
    });

    // Deduct points from card if type is "points"
    if (payload.type === 'points') {
        const cardSnap = await getDoc(cardRef(userId, payload.cardId));
        if (cardSnap.exists()) {
            const current = cardSnap.data().rewardPoints || 0;
            await setDoc(cardRef(userId, payload.cardId), {
                rewardPoints: Math.max(0, current - Number(payload.amount)),
                updatedAt:    serverTimestamp(),
            }, { merge: true });
        }
    }

    return ref.id;
}

export async function fetchRewardHistory(userId, cardId) {
    const q = query(
        rewardCol(userId),
        where('cardId', '==', cardId),
        orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─────────────────────────────────────────────────────────────
// AGGREGATED FETCH — load everything in one shot for the hook
// ─────────────────────────────────────────────────────────────

export async function fetchAllCreditCardData(userId) {
    const [cardsSnap, billsSnap, txnsSnap, emisSnap, rewardsSnap] = await Promise.all([
        getDocs(query(cardsCol(userId),    orderBy('createdAt', 'desc'))),
        getDocs(query(cardBillsCol(userId), orderBy('billMonth', 'desc'))),
        getDocs(query(cardTxnCol(userId),  orderBy('createdAt', 'desc'))),
        getDocs(query(emiCol(userId),      orderBy('createdAt', 'desc'))),
        getDocs(query(rewardCol(userId),   orderBy('createdAt', 'desc'))),
    ]);

    const cards = cardsSnap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(c => c.status !== 'deleted');

    const allBills    = billsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const allTxns     = txnsSnap.docs.map(d  => ({ id: d.id, ...d.data() }));
    const allEmis     = emisSnap.docs.map(d  => ({ id: d.id, ...d.data() }));
    const allRewards  = rewardsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

    // Group by cardId
    const cardBills        = {};
    const cardTransactions = {};
    const emis             = {};
    const rewardHistory    = {};

    cards.forEach(c => {
        cardBills[c.id]        = [];
        cardTransactions[c.id] = [];
        emis[c.id]             = [];
        rewardHistory[c.id]    = [];
    });

    allBills.forEach(b  => { if (cardBills[b.cardId])        cardBills[b.cardId].push(b); });
    allTxns.forEach(t   => { if (cardTransactions[t.cardId]) cardTransactions[t.cardId].push(t); });
    allEmis.forEach(e   => { if (emis[e.cardId])             emis[e.cardId].push(e); });
    allRewards.forEach(r => { if (rewardHistory[r.cardId])   rewardHistory[r.cardId].push(r); });

    // Auto-mark overdue bills
    const today = new Date().toISOString().split('T')[0];
    const overdueUpdates = allBills.filter(b =>
        b.paymentStatus === 'pending' && b.dueDate && b.dueDate < today
    );
    if (overdueUpdates.length > 0) {
        const batch = writeBatch(db);
        overdueUpdates.forEach(b => {
            batch.set(cardBillRef(userId, b.id), { paymentStatus: 'overdue', updatedAt: serverTimestamp() }, { merge: true });
        });
        await batch.commit();
        // Update local copies
        overdueUpdates.forEach(b => {
            const billArr = cardBills[b.cardId];
            if (billArr) {
                const idx = billArr.findIndex(x => x.id === b.id);
                if (idx !== -1) billArr[idx] = { ...billArr[idx], paymentStatus: 'overdue' };
            }
        });
    }

    return { cards, cardBills, cardTransactions, emis, rewardHistory };
}
