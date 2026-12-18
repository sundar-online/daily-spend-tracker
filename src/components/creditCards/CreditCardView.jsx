import { useState } from 'react';
import { LuCreditCard, LuChartBar, LuLightbulb } from 'react-icons/lu';
import SectionHeading from '../ui/SectionHeading';
import CreditCardDashboard from './CreditCardDashboard';
import CreditCardList from './CreditCardList';
import CreditCardDetail from './CreditCardDetail';
import AddCreditCardModal from './AddCreditCardModal';
import PayBillModal from './PayBillModal';
import CreditCardInsights from './CreditCardInsights';
import CreditCardAnalytics from './CreditCardAnalytics';

const SUB_TABS = [
    { id: 'overview',   label: 'Overview',   icon: <LuCreditCard size={15} /> },
    { id: 'analytics',  label: 'Analytics',  icon: <LuChartBar size={15} /> },
    { id: 'insights',   label: 'Insights',   icon: <LuLightbulb size={15} /> },
];

/**
 * CreditCardView — Top-level tab shell for the Credit Cards section.
 *
 * Manages sub-views: overview (card list), single-card detail,
 * analytics, and insights.
 *
 * All data and actions come from useCreditCards hook, injected via props.
 */
export default function CreditCardView({
    // From useCreditCards hook
    cards,
    cardBills,
    cardTransactions,
    emis,
    rewardHistory,
    loading,
    totalCreditLimit,
    totalOutstanding,
    totalAvailableCredit,
    avgUtilization,
    upcomingDueCard,
    totalCashback,
    // Actions
    addCard,
    editCard,
    removeCard,
    payBill,
    addEmi,
    payEmiMonth,
    removeEmi,
    redeemReward,
    showToast,
    askConfirm,
    currencySymbol = '₹',
}) {
    const [subTab, setSubTab]         = useState('overview');
    const [selectedCard, setSelectedCard] = useState(null); // for detail view
    const [showAddModal, setShowAddModal] = useState(false);
    const [payCard, setPayCard]           = useState(null);  // card to pay

    // When viewing a card detail
    const handleViewCard = (card) => {
        setSelectedCard(card);
    };

    const handleBackFromDetail = () => {
        setSelectedCard(null);
    };

    // When card list "Pay" is clicked
    const handlePayFromList = (card) => {
        setPayCard(card);
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 0' }}>
                <div style={{ textAlign: 'center', color: 'var(--text-tertiary)' }}>
                    <LuCreditCard size={36} style={{ display: 'block', margin: '0 auto 12px', opacity: 0.4, animation: 'pulse 1.5s infinite' }} />
                    Loading credit cards…
                    <style>{`@keyframes pulse { 0%,100%{opacity:0.4} 50%{opacity:1} }`}</style>
                </div>
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            {/* Section heading */}
            <SectionHeading icon={<LuCreditCard size={24} />}>
                Credit Cards
            </SectionHeading>

            {/* KPI Dashboard Cards */}
            <CreditCardDashboard
                currencySymbol={currencySymbol}
                totalCreditLimit={totalCreditLimit}
                totalOutstanding={totalOutstanding}
                totalAvailableCredit={totalAvailableCredit}
                avgUtilization={avgUtilization}
                upcomingDueCard={upcomingDueCard}
                totalCashback={totalCashback}
            />

            {/* Sub-tab navigation */}
            <div style={{
                display: 'flex', gap: 8, padding: '4px',
                background: 'var(--input-bg)',
                borderRadius: 14, width: 'fit-content',
                border: '1px solid var(--card-border)',
            }}>
                {SUB_TABS.map(tab => {
                    const isActive = subTab === tab.id && !selectedCard;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => { setSubTab(tab.id); setSelectedCard(null); }}
                            style={{
                                display: 'flex', alignItems: 'center', gap: 6,
                                padding: '8px 16px', borderRadius: 10, border: 'none',
                                background: isActive ? 'var(--card-bg)' : 'transparent',
                                color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
                                fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                                boxShadow: isActive ? 'var(--shadow-sm)' : 'none',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            {tab.icon} {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* ── Card Detail View ───────────────────────────────── */}
            {selectedCard && (
                <CreditCardDetail
                    card={selectedCard}
                    bills={cardBills[selectedCard.id] || []}
                    transactions={cardTransactions[selectedCard.id] || []}
                    emis={emis[selectedCard.id] || []}
                    rewardHistory={rewardHistory[selectedCard.id] || []}
                    allCards={cards}
                    currencySymbol={currencySymbol}
                    onBack={handleBackFromDetail}
                    onEditCard={(cardId, payload) => editCard(cardId, payload)}
                    onPayBill={(payload) => payBill(payload)}
                    onAddEmi={(payload) => addEmi(payload)}
                    onPayEmiMonth={(emiId, paid, total) => payEmiMonth(emiId, paid, total)}
                    onDeleteEmi={(emiId) => removeEmi(emiId)}
                    onRedeemReward={(payload) => redeemReward({ ...payload, cardId: selectedCard.id })}
                    showToast={showToast}
                    askConfirm={askConfirm}
                    cardBills={cardBills}
                />
            )}

            {/* ── Overview Tab ───────────────────────────────────── */}
            {!selectedCard && subTab === 'overview' && (
                <CreditCardList
                    cards={cards}
                    currencySymbol={currencySymbol}
                    onAddCard={() => setShowAddModal(true)}
                    onView={handleViewCard}
                    onEdit={(card) => { setSelectedCard(card); }}
                    onPay={handlePayFromList}
                    onDelete={(cardId) => removeCard(cardId)}
                />
            )}

            {/* ── Analytics Tab ──────────────────────────────────── */}
            {!selectedCard && subTab === 'analytics' && (
                <CreditCardAnalytics
                    cards={cards}
                    cardBills={cardBills}
                    cardTransactions={cardTransactions}
                />
            )}

            {/* ── Insights Tab ───────────────────────────────────── */}
            {!selectedCard && subTab === 'insights' && (
                <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 24, backdropFilter: 'blur(20px)' }}>
                    <CreditCardInsights
                        cards={cards}
                        cardBills={cardBills}
                        currencySymbol={currencySymbol}
                    />
                </div>
            )}

            {/* ── Add Card Modal ─────────────────────────────────── */}
            {showAddModal && (
                <AddCreditCardModal
                    onSave={(payload) => { addCard(payload); setShowAddModal(false); }}
                    onClose={() => setShowAddModal(false)}
                    showToast={showToast}
                />
            )}

            {/* ── Pay Bill Modal (from list quick-action) ────────── */}
            {payCard && (
                <PayBillModal
                    card={payCard}
                    bills={cardBills[payCard.id] || []}
                    onPay={(payload) => { payBill(payload); setPayCard(null); }}
                    onClose={() => setPayCard(null)}
                    showToast={showToast}
                    currencySymbol={currencySymbol}
                />
            )}
        </div>
    );
}
