import { CURRENT_MONTH, CURRENT_YEAR } from "./utils/constants";
import { useExpenseManager } from "./hooks/useExpenseManager";
import AuthScreen from "./pages/AuthScreen";
import BudgetSetup from "./pages/BudgetSetup";
import Dashboard from "./pages/Dashboard";
import { S, FontLink } from "./styles/shared.jsx";
import { LuCircleCheck, LuTriangleAlert, LuCircleX, LuInfo, LuCircleHelp } from "react-icons/lu";

export default function App() {
  const {
    user, screen, setScreen, allUserData, currentBudget, loading,
    login, logout, saveBudget, addExpense, editTransaction, deleteExpense, deleteTransaction,
    bulkImportTransactions, saveCategories, saveNotes,
    ensureRecurringForMonth, saveRecurringRule, removeRecurringRule,
    saveSavingsGoal, contributeToGoal, removeSavingsGoal,
    toasts, showToast, removeToast, confirmDialog, askConfirm, closeConfirm,
    ensureMonthInitializedAction,
    addIncomeEntry, deleteIncomeEntry,
    saveInvestment, updateInvestmentValuation, deleteInvestment,
    saveInvestmentTransaction, deleteInvestmentTransaction,
    saveAsset, deleteAsset, saveLiability, deleteLiability, recordLiabilityPayment,
    saveAccountBalances, saveFinancialAccount, deleteFinancialAccount,
    reconcileFinancialAccount, importLegacyAccounts, saveBudgetSettings,
    saveMoneyDistribution,
    clearAllData,
  } = useExpenseManager();

  // Show loading spinner while checking session
  if (loading) return (
    <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <FontLink />
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 16, animation: "pulse 1.5s infinite" }}>💸</div>
        <div style={{ color: "rgba(240,236,228,0.5)", fontSize: 14, fontWeight: 600 }}>Loading SpendSmart…</div>
        <style>{`@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
      </div>
    </div>
  );

  let activeView = null;

  if (screen === "auth") {
    activeView = <AuthScreen onLogin={login} showToast={showToast} />;
  } else if (screen === "setup") {
    activeView = (
      <BudgetSetup
        username={user?.email || ""}
        allUserData={allUserData}
        targetMonth={CURRENT_MONTH}
        targetYear={CURRENT_YEAR}
        onSave={saveBudget}
        onBack={currentBudget ? () => setScreen("dashboard") : null}
        showToast={showToast}
        askConfirm={askConfirm}
      />
    );
  } else if (screen === "dashboard" && allUserData) {
    activeView = (
      <Dashboard
        username={user?.email || ""}
        userId={user?.id || ""}
        allUserData={allUserData}
        currentBudget={currentBudget}
        onAddExpense={addExpense}
        onEditTransaction={editTransaction}
        onDeleteExpense={deleteExpense}
        onDeleteTransaction={deleteTransaction}
        onBulkImportTransactions={bulkImportTransactions}
        onLogout={logout}
        onEditBudget={() => setScreen("setup")}
        onSaveBudget={saveBudget}
        onSetupMonthBudget={() => setScreen("setup")}
        onSaveCategories={saveCategories}
        onSaveNotes={saveNotes}
        onEnsureRecurringForMonth={ensureRecurringForMonth}
        onSaveRecurringRule={saveRecurringRule}
        onDeleteRecurringRule={removeRecurringRule}
        onSaveSavingsGoal={saveSavingsGoal}
        onContributeToGoal={contributeToGoal}
        onDeleteSavingsGoal={removeSavingsGoal}
        onEnsureMonthInitialized={ensureMonthInitializedAction}
        onAddIncomeEntry={addIncomeEntry}
        onDeleteIncomeEntry={deleteIncomeEntry}
        onSaveInvestment={saveInvestment}
        onUpdateInvestmentValuation={updateInvestmentValuation}
        onDeleteInvestment={deleteInvestment}
        onSaveInvestmentTransaction={saveInvestmentTransaction}
        onDeleteInvestmentTransaction={deleteInvestmentTransaction}
        onSaveAsset={saveAsset}
        onDeleteAsset={deleteAsset}
        onSaveLiability={saveLiability}
        onDeleteLiability={deleteLiability}
        onRecordLiabilityPayment={recordLiabilityPayment}
        onSaveAccountBalances={saveAccountBalances}
        onSaveFinancialAccount={saveFinancialAccount}
        onDeleteFinancialAccount={deleteFinancialAccount}
        onReconcileFinancialAccount={reconcileFinancialAccount}
        onImportLegacyAccounts={importLegacyAccounts}
        onSaveBudgetSettings={saveBudgetSettings}
        onSaveMoneyDistribution={saveMoneyDistribution}
        onClearAllData={clearAllData}
        showToast={showToast}
        askConfirm={askConfirm}
      />
    );
  }

  return (
    <>
      {activeView}
      {/* Toast Overlay */}
      {toasts.length > 0 && (
        <div className="toast-container">
          {toasts.map(t => (
            <div key={t.id} className={`toast-card toast-${t.type}`}>
              <div className="toast-content">
                <span className="toast-icon" style={{ display: "inline-flex", alignItems: "center" }}>
                  {t.type === "success" && <LuCircleCheck size={18} style={{ color: "var(--success)" }} />}
                  {t.type === "error" && <LuCircleX size={18} style={{ color: "var(--danger)" }} />}
                  {t.type === "warning" && <LuTriangleAlert size={18} style={{ color: "var(--warning)" }} />}
                  {t.type === "info" && <LuInfo size={18} style={{ color: "var(--primary)" }} />}
                </span>
                <span className="toast-message">{t.message}</span>
              </div>
              <button className="toast-close-btn" onClick={() => removeToast(t.id)}>×</button>
            </div>
          ))}
        </div>
      )}
      {/* Custom Confirm Modal */}
      {confirmDialog && (
        <div className="confirm-overlay" onClick={closeConfirm}>
          <div className="confirm-card" onClick={e => e.stopPropagation()}>
            <div className="confirm-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="emoji-icon" style={{ display: "inline-flex", alignItems: "center", color: confirmDialog.isDestructive ? "var(--danger)" : "var(--primary)" }}>
                {confirmDialog.isDestructive ? <LuTriangleAlert size={24} /> : <LuCircleHelp size={24} />}
              </span>
              {confirmDialog.title}
            </div>
            <div className="confirm-body">{confirmDialog.message}</div>
            <div className="confirm-actions">
              <button className="confirm-btn-cancel" onClick={closeConfirm}>
                {confirmDialog.cancelText}
              </button>
              <button
                className={`confirm-btn-action ${confirmDialog.isDestructive ? "confirm-btn-destructive" : "confirm-btn-primary"}`}
                onClick={confirmDialog.onConfirm}
              >
                {confirmDialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
