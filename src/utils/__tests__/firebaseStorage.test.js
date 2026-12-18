import { describe, it, expect, vi, beforeEach } from "vitest";

const firestoreMocks = vi.hoisted(() => {
    const batchCommit = vi.fn().mockResolvedValue(undefined);
    const batchSet = vi.fn();
    const batchDelete = vi.fn();
    const writeBatch = vi.fn(() => ({
        set: batchSet,
        delete: batchDelete,
        commit: batchCommit,
    }));

    const addDoc = vi.fn();
    const setDoc = vi.fn().mockResolvedValue(undefined);
    const deleteDoc = vi.fn().mockResolvedValue(undefined);
    const getDoc = vi.fn();
    const getDocs = vi.fn();
    const doc = vi.fn((...segments) => {
        const path = segments
            .map((s) => (typeof s === "string" ? s : s?.path || "col"))
            .join("/");
        return { id: segments[segments.length - 1] || "auto-id", path };
    });
    const collection = vi.fn((_db, ...segments) => ({ path: segments.join("/") }));
    const query = vi.fn((...args) => args[0]);
    const where = vi.fn();
    const orderBy = vi.fn();
    const serverTimestamp = vi.fn(() => ({ __serverTimestamp: true }));

    return {
        batchCommit,
        batchSet,
        batchDelete,
        writeBatch,
        addDoc,
        setDoc,
        deleteDoc,
        getDoc,
        getDocs,
        doc,
        collection,
        query,
        where,
        orderBy,
        serverTimestamp,
    };
});

vi.mock("../firebaseClient", () => ({
    db: { __mockDb: true },
    auth: null,
}));

vi.mock("firebase/firestore", () => ({
    doc: firestoreMocks.doc,
    collection: firestoreMocks.collection,
    getDocs: firestoreMocks.getDocs,
    getDoc: firestoreMocks.getDoc,
    setDoc: firestoreMocks.setDoc,
    addDoc: firestoreMocks.addDoc,
    deleteDoc: firestoreMocks.deleteDoc,
    writeBatch: firestoreMocks.writeBatch,
    serverTimestamp: firestoreMocks.serverTimestamp,
    query: firestoreMocks.query,
    orderBy: firestoreMocks.orderBy,
    where: firestoreMocks.where,
}));

import {
    insertExpense,
    updateExpenseById,
    deleteExpenseById,
    bulkInsertTransactions,
    saveAllNotes,
    ensureMonthInitialized,
    recalculateAndPropagate,
    generateRecurringExpensesForMonth,
} from "../firebaseStorage";

describe("firebaseStorage cost & correctness behavior", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("insertExpense uses in-memory existingMonths without calling fetchUserData", async () => {
        firestoreMocks.addDoc.mockResolvedValueOnce({ id: "exp-new" });

        const existingMonths = {
            "2026-03": {
                budget: {
                    id: "2026-03",
                    month: 2,
                    monthKeyStr: "2026-03",
                    year: 2026,
                    total: 5000,
                    budget: 5000,
                    spent: 0,
                    remaining: 5000,
                    carryForwardFromPrevMonth: 0,
                    carryForwardToNextMonth: 5000,
                    availableBudget: 5000,
                    sources: [{ name: "Salary", amount: 5000 }],
                },
                expenses: [],
            },
            "2026-04": {
                budget: {
                    id: "2026-04",
                    month: 3,
                    monthKeyStr: "2026-04",
                    year: 2026,
                    total: 5000,
                    budget: 5000,
                    spent: 0,
                    remaining: 10000,
                    carryForwardFromPrevMonth: 5000,
                    carryForwardToNextMonth: 10000,
                    availableBudget: 10000,
                    sources: [{ name: "Salary", amount: 5000 }],
                },
                expenses: [],
            },
        };

        const res = await insertExpense(
            "user-1",
            {
                name: "Groceries",
                amount: 1200,
                category: "Food",
                date: "2026-03-10",
                paymentMethod: "UPI",
            },
            "2026-03",
            existingMonths
        );

        expect(firestoreMocks.getDocs).not.toHaveBeenCalled();
        expect(firestoreMocks.addDoc).toHaveBeenCalledTimes(1);
        expect(firestoreMocks.batchSet).toHaveBeenCalledTimes(2);
        expect(firestoreMocks.batchCommit).toHaveBeenCalledTimes(1);

        expect(res.id).toBe("exp-new");
        expect(res.monthKey).toBe("2026-03");
        expect(res.updatedMonths["2026-03"].budget.spent).toBe(1200);
        expect(res.updatedMonths["2026-03"].budget.remaining).toBe(3800);
        expect(res.updatedMonths["2026-04"].budget.carryForwardFromPrevMonth).toBe(3800);
        expect(res.updatedMonths["2026-04"].budget.availableBudget).toBe(8800);
    });

    it("deleteExpenseById deletes the expense and updates carry-forward in memory", async () => {
        const existingMonths = {
            "2026-03": {
                budget: {
                    id: "2026-03",
                    month: 2,
                    monthKeyStr: "2026-03",
                    year: 2026,
                    total: 5000,
                    budget: 5000,
                    spent: 1500,
                    remaining: 3500,
                    carryForwardFromPrevMonth: 0,
                    carryForwardToNextMonth: 3500,
                    availableBudget: 5000,
                    sources: [],
                },
                expenses: [{ id: "exp-1", amount: 1500, category: "Food", date: "2026-03-04" }],
            },
        };

        const updatedMonths = await deleteExpenseById("user-1", "exp-1", "2026-03", existingMonths);

        expect(firestoreMocks.deleteDoc).toHaveBeenCalledTimes(1);
        expect(firestoreMocks.getDocs).not.toHaveBeenCalled();
        expect(updatedMonths["2026-03"].expenses).toEqual([]);
        expect(updatedMonths["2026-03"].budget.spent).toBe(0);
        expect(updatedMonths["2026-03"].budget.remaining).toBe(5000);
    });

    it("saveAllNotes performs diff-based writes and commits nothing when unchanged", async () => {
        const baseNotes = [
            { id: "n1", text: "Pay rent", amount: 10000, pinned: true, done: false, createdAt: "2026-03-01" },
            { id: "n2", text: "Buy milk", amount: null, pinned: false, done: false, createdAt: "2026-03-02" },
        ];

        await saveAllNotes("user-1", baseNotes, baseNotes);
        expect(firestoreMocks.batchCommit).not.toHaveBeenCalled();
        expect(firestoreMocks.getDocs).not.toHaveBeenCalled();

        const nextNotes = [
            baseNotes[0],
            { id: "n2", text: "Buy oat milk", amount: 120, pinned: false, done: true, createdAt: "2026-03-02" },
            { id: "n3", text: "New reminder", amount: null, pinned: false, done: false, createdAt: "2026-03-03" },
        ];

        await saveAllNotes("user-1", nextNotes, baseNotes);
        expect(firestoreMocks.getDocs).not.toHaveBeenCalled();
        expect(firestoreMocks.batchDelete).not.toHaveBeenCalled();
        expect(firestoreMocks.batchSet).toHaveBeenCalledTimes(2); // n2 updated, n3 created; n1 untouched
        expect(firestoreMocks.batchCommit).toHaveBeenCalledTimes(1);
    });

    it("ensureMonthInitialized skips Firestore when cached month already has a budget", async () => {
        const cachedMonths = {
            "2026-03": { budget: { total: 5000 }, expenses: [] },
        };
        const res = await ensureMonthInitialized("user-1", 2, 2026, cachedMonths);

        expect(res.initialized).toBe(false);
        expect(firestoreMocks.getDoc).not.toHaveBeenCalled();
        expect(firestoreMocks.setDoc).not.toHaveBeenCalled();
    });

    it("recalculateAndPropagate skips batch commit when no calculated values changed", async () => {
        const settledMonths = {
            "2026-03": {
                budget: {
                    id: "2026-03",
                    month: 2,
                    monthKeyStr: "2026-03",
                    year: 2026,
                    total: 5000,
                    budget: 5000,
                    spent: 0,
                    remaining: 5000,
                    carryForwardFromPrevMonth: 0,
                    carryForwardToNextMonth: 5000,
                    availableBudget: 5000,
                    sources: [],
                },
                expenses: [],
            },
        };

        await recalculateAndPropagate("user-1", "2026-03", settledMonths);
        expect(firestoreMocks.batchCommit).not.toHaveBeenCalled();
    });

    it("generateRecurringExpensesForMonth preserves local calendar dates without UTC shift", async () => {
        firestoreMocks.getDocs.mockResolvedValueOnce({ forEach: () => {} });

        const existingMonths = {
            "2026-04": {
                budget: {
                    id: "2026-04",
                    month: 3,
                    monthKeyStr: "2026-04",
                    year: 2026,
                    total: 10000,
                    budget: 10000,
                    spent: 0,
                    remaining: 10000,
                    carryForwardFromPrevMonth: 0,
                    carryForwardToNextMonth: 10000,
                    availableBudget: 10000,
                    sources: [],
                },
                expenses: [],
            },
        };

        const res = await generateRecurringExpensesForMonth(
            "user-1",
            [
                {
                    id: "rule-rent",
                    name: "House Rent",
                    amount: 8000,
                    category: "Housing",
                    frequency: "monthly",
                    startDate: "2026-01-01",
                    isActive: true,
                },
            ],
            3, // April (0-based)
            2026,
            existingMonths
        );

        expect(res.inserted).toBe(1);
        expect(res.generatedExpenses[0].date).toBe("2026-04-01");
        expect(res.generatedExpenses[0].monthKey).toBe("2026-04");
        expect(res.updatedMonths["2026-04"].budget.spent).toBe(8000);
    });

    it("updateExpenseById moves expenses across months and recalculates downstream carry-forward", async () => {
        const existingMonths = {
            "2026-03": {
                budget: {
                    id: "2026-03",
                    month: 2,
                    monthKeyStr: "2026-03",
                    year: 2026,
                    total: 5000,
                    budget: 5000,
                    spent: 1000,
                    remaining: 4000,
                    carryForwardFromPrevMonth: 0,
                    carryForwardToNextMonth: 4000,
                    availableBudget: 5000,
                    sources: [],
                },
                expenses: [{ id: "exp-move", type: "expense", amount: 1000, category: "Food", date: "2026-03-20", monthKey: "2026-03" }],
            },
            "2026-04": {
                budget: {
                    id: "2026-04",
                    month: 3,
                    monthKeyStr: "2026-04",
                    year: 2026,
                    total: 5000,
                    budget: 5000,
                    spent: 0,
                    remaining: 9000,
                    carryForwardFromPrevMonth: 4000,
                    carryForwardToNextMonth: 9000,
                    availableBudget: 9000,
                    sources: [],
                },
                expenses: [],
            },
        };

        const res = await updateExpenseById(
            "user-1",
            "exp-move",
            "2026-03",
            { id: "exp-move", type: "expense", name: "Dinner", amount: 1000, category: "Food", date: "2026-04-02" },
            existingMonths
        );

        expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
        expect(res.updatedMonths["2026-03"].expenses).toHaveLength(0);
        expect(res.updatedMonths["2026-03"].budget.remaining).toBe(5000);
        expect(res.updatedMonths["2026-04"].expenses).toHaveLength(1);
        expect(res.updatedMonths["2026-04"].budget.carryForwardFromPrevMonth).toBe(5000);
        expect(res.updatedMonths["2026-04"].budget.spent).toBe(1000);
        expect(res.updatedMonths["2026-04"].budget.remaining).toBe(9000);
    });

    it("bulkInsertTransactions batches writes and propagates recalculated totals once", async () => {
        const existingMonths = {
            "2026-04": {
                budget: {
                    id: "2026-04",
                    month: 3,
                    monthKeyStr: "2026-04",
                    year: 2026,
                    total: 10000,
                    budget: 10000,
                    spent: 0,
                    remaining: 10000,
                    carryForwardFromPrevMonth: 0,
                    carryForwardToNextMonth: 10000,
                    availableBudget: 10000,
                    sources: [],
                },
                expenses: [],
            },
        };

        const res = await bulkInsertTransactions(
            "user-1",
            [
                { type: "expense", amount: 1200, date: "2026-04-02", name: "Lunch", category: "Food" },
                { type: "income", amount: 5000, date: "2026-04-03", name: "Bonus", category: "Salary" },
            ],
            existingMonths
        );

        expect(res.insertedCount).toBe(2);
        expect(res.insertedIncomeEntries).toHaveLength(1);
        expect(res.updatedMonths["2026-04"].budget.spent).toBe(1200);
        expect(res.updatedMonths["2026-04"].budget.remaining).toBe(8800);
    });
});
