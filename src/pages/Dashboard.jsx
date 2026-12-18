import { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { S, FontLink } from "../styles/shared.jsx";
import { useDashboardData } from "../hooks/useDashboardData";
import { useYearlyAnalytics } from "../hooks/useYearlyAnalytics";
import { useCreditCards } from "../hooks/useCreditCards";
import { generateFinancialInsights } from "../utils/financialIntelligence";
import AppSidebar from "../components/layout/AppSidebar";
import AppHeader from "../components/layout/AppHeader";
import MobileNav from "../components/layout/MobileNav";
import NotesDrawer from "../components/layout/NotesDrawer";
import DashboardOverview from "../components/dashboard/DashboardOverview";
import AddExpenseModal from "../components/AddExpenseModal";
import CategoryManager from "../components/CategoryManager";
import RecurringManagerModal from "../components/RecurringManagerModal";
import BudgetSetupModal from "../components/BudgetSetupModal";
import AddMoneyModal from "../components/AddMoneyModal";
import MonthReviewModal from "../components/MonthReviewModal";

const TransactionsView = lazy(() => import("../components/dashboard/TransactionsView"));
const AccountsView = lazy(() => import("../components/accounts/AccountsView"));
const BudgetIncomeView = lazy(() => import("../components/dashboard/BudgetIncomeView"));
const SavingsGoalsView = lazy(() => import("../components/savings/SavingsGoalsView"));
const InvestmentsView = lazy(() => import("../components/investments/InvestmentsView"));
const FinancialHealthView = lazy(() => import("../components/health/FinancialHealthView"));
const MoneyDistView = lazy(() => import("../components/dashboard/MoneyDistView"));
const CreditCardView = lazy(() => import("../components/creditCards/CreditCardView"));
const YearlyView = lazy(() => import("../components/dashboard/YearlyView"));
const SettingsView = lazy(() => import("../components/dashboard/SettingsView"));

export default function Dashboard({
    username,
    userId,
    allUserData,
    onAddExpense,
    onEditTransaction,
    onDeleteTransaction,
    onBulkImportTransactions,
    onLogout,
    onEditBudget,
    onSaveBudget,
    onSaveCategories,
    onSaveNotes,
    onEnsureRecurringForMonth,
    onSaveRecurringRule,
    onDeleteRecurringRule,
    onSaveSavingsGoal,
    onContributeToGoal,
    onDeleteSavingsGoal,
    onEnsureMonthInitialized,
    onAddIncomeEntry,
    onDeleteIncomeEntry,
    onSaveAccountBalances,
    onSaveFinancialAccount,
    onDeleteFinancialAccount,
    onReconcileFinancialAccount,
    onImportLegacyAccounts,
    onSaveBudgetSettings,
    onSaveInvestment,
    onUpdateInvestmentValuation,
    onDeleteInvestment,
    onSaveInvestmentTransaction,
    onDeleteInvestmentTransaction,
    onSaveAsset,
    onDeleteAsset,
    onSaveLiability,
    onDeleteLiability,
    onRecordLiabilityPayment,
    onSaveMoneyDistribution,
    onClearAllData,
    showToast,
    askConfirm,
}) {
    // ── Navigation & Modals ───────────────────────────────────────────────────
    const [tab, setTab] = useState("dashboard");
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [showDrawer, setShowDrawer] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState(null);
    const [txInitialType, setTxInitialType] = useState("expense");
    const [txInitialAccountId, setTxInitialAccountId] = useState("");
    const [showCatManager, setShowCatManager] = useState(false);
    const [showRecurringModal, setShowRecurringModal] = useState(false);
    const [showQuickActions, setShowQuickActions] = useState(false);
    const [isBudgetSetupOpen, setIsBudgetSetupOpen] = useState(false);
    const [isAddMoneyOpen, setIsAddMoneyOpen] = useState(false);
    const [showMonthReview, setShowMonthReview] = useState(false);

    // ── Filters & Search ──────────────────────────────────────────────────────
    const [filterCat, setFilterCat] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");

    // ── App Settings / Theme & Currency ───────────────────────────────────────
    const [darkMode, setDarkMode] = useState(() => {
        return localStorage.getItem("spendsmart_theme") === "dark";
    });
    const [currency, setCurrency] = useState(() => {
        return localStorage.getItem("spendsmart_currency") || "INR";
    });
    const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
        return localStorage.getItem("spendsmart_notifications") !== "false";
    });

    // ── Money Distribution Planner Local State ────────────────────────────────
    const [selectedDistCat, setSelectedDistCat] = useState("Food");
    const [customCatName, setCustomCatName] = useState("");
    const [distAmount, setDistAmount] = useState("");

    // ── Budget & Account Local UI State ───────────────────────────────────────
    const [isEditingGoalSources, setIsEditingGoalSources] = useState(false);
    const [isEditingBalances, setIsEditingBalances] = useState(false);
    const [tempBalances, setTempBalances] = useState({ Slice: 0, Cash: 0, Bank: 0 });

    // ── Derived Dashboard & Analytics Data Hooks ──────────────────────────────
    const {
        viewMonth,
        setViewMonth,
        viewYear,
        setViewYear,
        viewedMonthKey,
        expenses,
        budget,
        hasBudget,
        cats,
        activeExpenseCats,
        incomeCats,
        accounts,
        financialAccounts,
        totalAssets,
        totalLiabilities,
        accountsNetBalance,
        unifiedTransactions,
        incomeEntries,
        budgetSettings,
        budgetAnalytics,
        goalSummary,
        portfolioAnalytics,
        assets,
        liabilities,
        currencySymbol,
        totalSpent,
        monthlySavings,
        actualReceived,
        expectedIncome,
        availableBudget,
        remaining,
        usedPct,
        totalSavings,
        incomeStreak,
        incomeSourceComparison,
        dailyTrendData,
        categoryPieData,
        distAllocationsList,
        distPieData,
        comparisonStats,
    } = useDashboardData(allUserData, currency);

    const { monthlyStats, healthScore, forecast } = useYearlyAnalytics(allUserData, viewYear);
    const creditCardsHook = useCreditCards(userId, showToast, askConfirm);
    const { refreshCards } = creditCardsHook;

    const overviewInsights = useMemo(
        () => generateFinancialInsights({
            allUserData,
            creditCards: creditCardsHook.cards,
            viewYear,
            viewMonth,
            periodType: "month",
            budgetAnalytics,
            currencySymbol,
        }).insights,
        [allUserData, creditCardsHook.cards, viewYear, viewMonth, budgetAnalytics, currencySymbol]
    );

    // ── Sync Theme & User Preferences ─────────────────────────────────────────
    useEffect(() => {
        document.documentElement.setAttribute("data-theme", darkMode ? "dark" : "light");
        localStorage.setItem("spendsmart_theme", darkMode ? "dark" : "light");
    }, [darkMode]);

    useEffect(() => {
        localStorage.setItem("spendsmart_currency", currency);
    }, [currency]);

    useEffect(() => {
        localStorage.setItem("spendsmart_notifications", String(notificationsEnabled));
    }, [notificationsEnabled]);

    // ── Initialize Viewed Month & Auto-Generate Recurring Expenses ────────────
    useEffect(() => {
        if (viewMonth !== null && viewYear !== null && onEnsureMonthInitialized) {
            onEnsureMonthInitialized(viewMonth, viewYear);
        }
        if (viewMonth !== null && viewYear !== null && onEnsureRecurringForMonth) {
            onEnsureRecurringForMonth(viewMonth, viewYear);
        }
    }, [viewMonth, viewYear, onEnsureMonthInitialized, onEnsureRecurringForMonth]);

    // ── Action Wrappers ───────────────────────────────────────────────────────
    const handleMonthChange = (newMonth, newYear) => {
        setViewMonth(newMonth);
        setViewYear(newYear);
    };

    const openTransactionModal = (initialType = "expense", initialAccId = "", txToEdit = null) => {
        setTxInitialType(initialType || "expense");
        setTxInitialAccountId(initialAccId || "");
        setEditingTransaction(txToEdit || null);
        setShowModal(true);
    };

    const handleAddExpense = async (expenseData) => {
        const res = await onAddExpense(expenseData);
        if (res?.creditCardLinked) {
            await refreshCards();
        }
        return res;
    };

    const handleEditTransaction = async (updatedTx, origTx) => {
        if (!onEditTransaction) return null;
        const res = await onEditTransaction(updatedTx, origTx);
        if (res?.creditCardLinked) {
            await refreshCards();
        }
        return res;
    };

    const handleDeleteTransaction = async (tx) => {
        if (!onDeleteTransaction) return null;
        const res = await onDeleteTransaction(tx);
        if (res?.creditCardLinked) {
            await refreshCards();
        }
        return res;
    };

    const handleSaveBudgetDirect = async (budgetPayload) => {
        const saveFn = onSaveBudget || onEditBudget;
        if (saveFn) {
            await saveFn(budgetPayload);
        }
    };

    const handleSaveBudgetFromModal = async (budgetData) => {
        await handleSaveBudgetDirect(budgetData);
        setIsBudgetSetupOpen(false);
    };

    const handleAddMoney = async (entry) => {
        if (onAddIncomeEntry) {
            await onAddIncomeEntry(entry);
        }
        setIsAddMoneyOpen(false);
    };

    const handleSaveDistribution = async () => {
        const totalAlloc = distAllocationsList.reduce((sum, i) => sum + i.amount, 0);
        const incomeVal = actualReceived > 0 ? actualReceived : (availableBudget || 0);
        if (totalAlloc > incomeVal) {
            showToast("Allocated total exceeds monthly income!", "error");
            return;
        }
        try {
            await onSaveMoneyDistribution(viewedMonthKey, {
                totalReceived: incomeVal,
                allocations: distAllocationsList,
            });
        } catch (err) {
            console.error("Failed to save distribution:", err);
        }
    };

    const handleAddDistAllocation = async () => {
        if (!distAmount || Number(distAmount) <= 0) {
            showToast("Please enter a valid amount.", "warning");
            return;
        }
        const name = selectedDistCat === "Custom" ? (customCatName.trim() || "Custom") : selectedDistCat;
        const exists = distAllocationsList.some(
            (item) =>
                (item.category === selectedDistCat && selectedDistCat !== "Custom") ||
                (selectedDistCat === "Custom" && item.customName === name)
        );
        if (exists) {
            showToast("Allocation for this category already exists.", "warning");
            return;
        }

        const updated = [
            ...distAllocationsList,
            {
                category: selectedDistCat,
                amount: Number(distAmount),
                customName: selectedDistCat === "Custom" ? name : null,
            },
        ];

        try {
            await onSaveMoneyDistribution(viewedMonthKey, {
                totalReceived: actualReceived > 0 ? actualReceived : (availableBudget || 0),
                allocations: updated,
            });
            setDistAmount("");
            setCustomCatName("");
        } catch (err) {
            console.error("Failed to add allocation:", err);
        }
    };

    const handleRemoveDistAllocation = async (index) => {
        const updated = distAllocationsList.filter((_, idx) => idx !== index);
        try {
            await onSaveMoneyDistribution(viewedMonthKey, {
                totalReceived: actualReceived > 0 ? actualReceived : (availableBudget || 0),
                allocations: updated,
            });
        } catch (err) {
            console.error("Failed to remove allocation:", err);
        }
    };

    const handleSaveBalances = async () => {
        try {
            await onSaveAccountBalances(tempBalances);
            setIsEditingBalances(false);
        } catch (err) {
            console.error("Failed to save balances:", err);
        }
    };

    const handleClearAllData = async () => {
        if (onClearAllData) {
            await onClearAllData();
        }
        await refreshCards();
    };

    return (
        <div style={{ ...S.app }} className="app-layout">
            <FontLink />

            <AppSidebar
                tab={tab}
                setTab={setTab}
                isSidebarCollapsed={isSidebarCollapsed}
                setIsSidebarCollapsed={setIsSidebarCollapsed}
            />

            <main
                className="main-content-wrap"
                style={{ paddingLeft: isSidebarCollapsed ? 80 : 240 }}
            >
                <AppHeader
                    viewMonth={viewMonth}
                    viewYear={viewYear}
                    onMonthChange={handleMonthChange}
                    showDrawer={showDrawer}
                    setShowDrawer={setShowDrawer}
                    onNavigateSettings={() => setTab("settings")}
                    tab={tab}
                    username={username}
                />

                <div style={{ padding: "24px 24px 100px" }}>
                    {tab === "dashboard" && (
                        <DashboardOverview
                            currencySymbol={currencySymbol}
                            availableBudget={availableBudget}
                            totalSpent={totalSpent}
                            actualReceived={actualReceived}
                            totalSavings={totalSavings}
                            monthlySavings={monthlySavings}
                            usedPct={usedPct}
                            remaining={remaining}
                            dailyTrendData={dailyTrendData}
                            categoryPieData={categoryPieData}
                            comparisonStats={comparisonStats}
                            topInsights={overviewInsights}
                            expenses={expenses}
                            cats={cats}
                            accounts={accounts}
                            onNavigateToBudget={() => setTab("budget")}
                            onNavigateToTransactions={() => setTab("transactions")}
                            onNavigateToHealth={() => setTab("financial_health")}
                            onOpenAddExpense={() => openTransactionModal("expense")}
                            onOpenAddIncome={() => setIsAddMoneyOpen(true)}
                            onOpenEditBudget={() => setIsBudgetSetupOpen(true)}
                            onOpenCatManager={() => setShowCatManager(true)}
                            onOpenRecurring={() => setShowRecurringModal(true)}
                            onOpenNotesGoals={() => setShowDrawer(true)}
                            onOpenMonthReview={() => setShowMonthReview(true)}
                        />
                    )}

                    <Suspense fallback={<div className="ss-card" style={{ padding: 28, textAlign: "center", color: "var(--text-tertiary)", fontSize: 13 }}>Loading view…</div>}>

                    {tab === "transactions" && (
                        <TransactionsView
                            expenses={expenses}
                            unifiedTransactions={unifiedTransactions}
                            viewedMonthKey={viewedMonthKey}
                            cats={cats}
                            incomeCats={incomeCats}
                            financialAccounts={financialAccounts}
                            currencySymbol={currencySymbol}
                            filterCat={filterCat}
                            setFilterCat={setFilterCat}
                            searchQuery={searchQuery}
                            setSearchQuery={setSearchQuery}
                            onDelete={handleDeleteTransaction}
                            onEdit={(tx) => openTransactionModal(tx.type || "expense", tx.accountId || "", tx)}
                            onOpenAddTransaction={(type) => openTransactionModal(type || "expense")}
                            onBulkImport={onBulkImportTransactions}
                            showToast={showToast}
                            askConfirm={askConfirm}
                        />
                    )}

                    {tab === "accounts" && (
                        <AccountsView
                            financialAccounts={financialAccounts}
                            legacyAccounts={accounts}
                            totalAssets={totalAssets}
                            totalLiabilities={totalLiabilities}
                            accountsNetBalance={accountsNetBalance}
                            currencySymbol={currencySymbol}
                            currency={currency}
                            onSaveAccount={onSaveFinancialAccount}
                            onDeleteAccount={onDeleteFinancialAccount}
                            onReconcileAccount={onReconcileFinancialAccount}
                            onImportLegacyAccounts={onImportLegacyAccounts}
                            onOpenTransfer={() => openTransactionModal("transfer")}
                            onOpenAddForAccount={(accId) => openTransactionModal("expense", accId)}
                            askConfirm={askConfirm}
                            showToast={showToast}
                        />
                    )}

                    {tab === "budget" && (
                        <BudgetIncomeView
                            currencySymbol={currencySymbol}
                            viewMonth={viewMonth}
                            viewYear={viewYear}
                            budget={budget}
                            hasBudget={hasBudget}
                            usedPct={usedPct}
                            remaining={remaining}
                            availableBudget={availableBudget}
                            expectedIncome={expectedIncome}
                            actualReceived={actualReceived}
                            incomeEntries={incomeEntries}
                            incomeStreak={incomeStreak}
                            incomeSourceComparison={incomeSourceComparison}
                            isEditingGoalSources={isEditingGoalSources}
                            setIsEditingGoalSources={setIsEditingGoalSources}
                            onSaveBudget={handleSaveBudgetDirect}
                            onOpenRecurring={() => setShowRecurringModal(true)}
                            onOpenBudgetModal={() => setIsBudgetSetupOpen(true)}
                            onOpenAddMoney={() => setIsAddMoneyOpen(true)}
                            onAddIncomeEntry={onAddIncomeEntry}
                            onDeleteIncomeEntry={onDeleteIncomeEntry}
                            savingsGoals={allUserData?.savingsGoals || []}
                            onSaveSavingsGoal={onSaveSavingsGoal}
                            onContributeToGoal={onContributeToGoal}
                            onDeleteSavingsGoal={onDeleteSavingsGoal}
                            budgetAnalytics={budgetAnalytics}
                            budgetSettings={budgetSettings}
                            onSaveBudgetSettings={onSaveBudgetSettings}
                            showToast={showToast}
                            askConfirm={askConfirm}
                        />
                    )}

                    {tab === "savings_goals" && (
                        <SavingsGoalsView
                            goalSummary={goalSummary}
                            financialAccounts={financialAccounts}
                            currencySymbol={currencySymbol}
                            onSaveGoal={onSaveSavingsGoal}
                            onContributeToGoal={onContributeToGoal}
                            onDeleteGoal={onDeleteSavingsGoal}
                            askConfirm={askConfirm}
                            showToast={showToast}
                        />
                    )}

                    {tab === "investments" && (
                        <InvestmentsView
                            portfolioAnalytics={portfolioAnalytics}
                            investmentTransactions={allUserData?.investmentTransactions || []}
                            financialAccounts={financialAccounts}
                            accountAssets={totalAssets}
                            accountLiabilities={totalLiabilities}
                            creditCards={creditCardsHook.cards}
                            assets={assets}
                            liabilities={liabilities}
                            currencySymbol={currencySymbol}
                            currency={currency}
                            onSaveInvestment={onSaveInvestment}
                            onUpdateValuation={onUpdateInvestmentValuation}
                            onDeleteInvestment={onDeleteInvestment}
                            onSaveInvestmentTransaction={onSaveInvestmentTransaction}
                            onDeleteInvestmentTransaction={onDeleteInvestmentTransaction}
                            onSaveAsset={onSaveAsset}
                            onDeleteAsset={onDeleteAsset}
                            onSaveLiability={onSaveLiability}
                            onDeleteLiability={onDeleteLiability}
                            onRecordLiabilityPayment={onRecordLiabilityPayment}
                            askConfirm={askConfirm}
                            showToast={showToast}
                        />
                    )}

                    {tab === "financial_health" && (
                        <FinancialHealthView
                            allUserData={allUserData}
                            creditCards={creditCardsHook.cards}
                            viewYear={viewYear}
                            viewMonth={viewMonth}
                            budgetAnalytics={budgetAnalytics}
                            currencySymbol={currencySymbol}
                            onNavigateToAccounts={() => setTab("accounts")}
                            onNavigateToInvestments={() => setTab("investments")}
                            onNavigateToBudget={() => setTab("budget")}
                        />
                    )}

                    {tab === "money_dist" && (
                        <MoneyDistView
                            currencySymbol={currencySymbol}
                            availableBudget={availableBudget}
                            actualReceived={actualReceived}
                            selectedDistCat={selectedDistCat}
                            setSelectedDistCat={setSelectedDistCat}
                            customCatName={customCatName}
                            setCustomCatName={setCustomCatName}
                            distAmount={distAmount}
                            setDistAmount={setDistAmount}
                            distAllocationsList={distAllocationsList}
                            distPieData={distPieData}
                            onAddAllocation={handleAddDistAllocation}
                            onRemoveAllocation={handleRemoveDistAllocation}
                            onSaveDistribution={handleSaveDistribution}
                        />
                    )}

                    {tab === "credit_cards" && (
                        <CreditCardView
                            {...creditCardsHook}
                            showToast={showToast}
                            askConfirm={askConfirm}
                            currencySymbol={currencySymbol}
                        />
                    )}

                    {tab === "yearly" && (
                        <YearlyView
                            viewYear={viewYear}
                            currencySymbol={currencySymbol}
                            monthlyStats={monthlyStats}
                            healthScore={healthScore}
                            forecast={forecast}
                        />
                    )}

                    {tab === "settings" && (
                        <SettingsView
                            username={username}
                            darkMode={darkMode}
                            setDarkMode={setDarkMode}
                            currency={currency}
                            setCurrency={setCurrency}
                            notificationsEnabled={notificationsEnabled}
                            setNotificationsEnabled={setNotificationsEnabled}
                            accounts={accounts}
                            isEditingBalances={isEditingBalances}
                            setIsEditingBalances={setIsEditingBalances}
                            tempBalances={tempBalances}
                            setTempBalances={setTempBalances}
                            onSaveBalances={handleSaveBalances}
                            onLogout={onLogout}
                            onClearAllData={onClearAllData ? handleClearAllData : null}
                            askConfirm={askConfirm}
                            currencySymbol={currencySymbol}
                            showToast={showToast}
                        />
                    )}
                    </Suspense>
                </div>
            </main>

            <MobileNav
                tab={tab}
                setTab={setTab}
                showQuickActions={showQuickActions}
                setShowQuickActions={setShowQuickActions}
                onAddExpense={() => openTransactionModal("expense")}
                onOpenCatManager={() => setShowCatManager(true)}
                onOpenRecurring={() => setShowRecurringModal(true)}
                onEditBudget={() => setIsBudgetSetupOpen(true)}
                hasBudget={hasBudget}
                onOpenAddMoney={() => setIsAddMoneyOpen(true)}
            />

            <NotesDrawer
                open={showDrawer}
                onClose={() => setShowDrawer(false)}
                notes={allUserData?.notes || []}
                onSave={onSaveNotes}
                showToast={showToast}
                askConfirm={askConfirm}
                savingsGoals={allUserData?.savingsGoals || []}
                onSaveSavingsGoal={onSaveSavingsGoal}
                onContributeToGoal={onContributeToGoal}
                onDeleteSavingsGoal={onDeleteSavingsGoal}
                currencySymbol={currencySymbol}
            />

            {showModal && (
                <AddExpenseModal
                    customCategories={allUserData?.customCategories}
                    onAdd={handleAddExpense}
                    onEdit={handleEditTransaction}
                    editingTransaction={editingTransaction}
                    initialType={txInitialType}
                    initialAccountId={txInitialAccountId}
                    onClose={() => { setShowModal(false); setEditingTransaction(null); }}
                    showToast={showToast}
                    askConfirm={askConfirm}
                    creditCards={creditCardsHook.cards}
                    financialAccounts={financialAccounts}
                    existingTransactions={unifiedTransactions}
                    defaultCurrency={currency}
                    currencySymbol={currencySymbol}
                />
            )}

            {showCatManager && (
                <CategoryManager
                    customCategories={allUserData?.customCategories}
                    onSave={onSaveCategories}
                    onClose={() => setShowCatManager(false)}
                    showToast={showToast}
                    askConfirm={askConfirm}
                />
            )}

            {showRecurringModal && (
                <RecurringManagerModal
                    recurringRules={allUserData?.recurringExpenses || []}
                    categories={activeExpenseCats}
                    onSaveRule={onSaveRecurringRule}
                    onDeleteRule={onDeleteRecurringRule}
                    onClose={() => setShowRecurringModal(false)}
                    currencySymbol={currencySymbol}
                    showToast={showToast}
                    askConfirm={askConfirm}
                />
            )}

            {isBudgetSetupOpen && (
                <BudgetSetupModal
                    isOpen={isBudgetSetupOpen}
                    onClose={() => setIsBudgetSetupOpen(false)}
                    allUserData={allUserData}
                    targetMonth={viewMonth}
                    targetYear={viewYear}
                    onSave={handleSaveBudgetFromModal}
                    showToast={showToast}
                    askConfirm={askConfirm}
                    currencySymbol={currencySymbol}
                />
            )}

            {isAddMoneyOpen && (
                <AddMoneyModal
                    isOpen={isAddMoneyOpen}
                    onClose={() => setIsAddMoneyOpen(false)}
                    targetMonth={viewMonth}
                    targetYear={viewYear}
                    currencySymbol={currencySymbol}
                    existingSources={budget?.sources?.map((s) => s.name) || []}
                    onAddMoney={handleAddMoney}
                    showToast={showToast}
                />
            )}

            {showMonthReview && (
                <MonthReviewModal
                    isOpen={showMonthReview}
                    onClose={() => setShowMonthReview(false)}
                    viewMonth={viewMonth}
                    viewYear={viewYear}
                    allUserData={allUserData}
                    onSetupBudget={() => setIsBudgetSetupOpen(true)}
                    currencySymbol={currencySymbol}
                />
            )}
        </div>
    );
}
