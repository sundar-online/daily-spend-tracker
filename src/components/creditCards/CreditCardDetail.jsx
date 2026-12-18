import { useState } from 'react';
import { LuArrowLeft, LuBanknote, LuPenLine } from 'react-icons/lu';
import UtilizationGauge from './UtilizationGauge';
import EmiManager from './EmiManager';
import RewardTracker from './RewardTracker';
import CreditCardInsights from './CreditCardInsights';
import AddCreditCardModal from './AddCreditCardModal';
import PayBillModal from './PayBillModal';

const BILL_STATUS_COLORS = {
    paid:    { bg: 'rgba(34,197,94,0.12)',  color: '#22C55E',  text: 'Paid' },
    pending: { bg: 'rgba(249,115,22,0.12)', color: '#F97316',  text: 'Pending' },
    overdue: { bg: 'rgba(239,68,68,0.12)',  color: '#EF4444',  text: 'Overdue' },
};

/**
 * CreditCardDetail — Full single-card view with all sub-sections.
 */
export default function CreditCardDetail({
    card,
    bills = [],
    transactions = [],
    emis = [],
    rewardHistory = [],
    currencySymbol = '₹',
    onBack,
    onEditCard,
    onPayBill,
    onAddEmi,
    onPayEmiMonth,
    onDeleteEmi,
    onRedeemReward,
    showToast,
    cardBills,
}) {
    const [showEditModal, setShowEditModal] = useState(false);
    const [showPayModal, setShowPayModal]   = useState(false);

    const outstanding = card.outstandingBalance || 0;
    const limit       = card.creditLimit || 1;
    const available   = Math.max(0, limit - outstanding);
    const utilization = limit > 0 ? Math.round((outstanding / limit) * 100) : 0;
    const minDue      = Math.round(outstanding * ((card.minDuePct || 5) / 100));

    // Compute next bill date and due date
    const today = new Date();
    const billingDay = card.billingDate || 1;
    const dueDay     = card.dueDate || 15;

    function nextOccurrence(day) {
        let d = new Date(today.getFullYear(), today.getMonth(), day);
        if (d <= today) d = new Date(today.getFullYear(), today.getMonth() + 1, day);
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Back button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button
                    onClick={onBack}
                    style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '8px 14px', borderRadius: 10, border: '1px solid var(--card-border)',
                        background: 'var(--input-bg)', color: 'var(--text-secondary)',
                        fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    }}
                >
                    <LuArrowLeft size={15} /> All Cards
                </button>
                <div style={{ flex: 1 }} />
                <button
                    onClick={() => setShowEditModal(true)}
                    style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '8px 14px', borderRadius: 10, border: '1px solid var(--card-border)',
                        background: 'var(--input-bg)', color: 'var(--text-secondary)',
                        fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                    }}
                >
                    <LuPenLine size={13} /> Edit Card
                </button>
                <button
                    onClick={() => setShowPayModal(true)}
                    style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '8px 16px', borderRadius: 10, border: 'none',
                        background: 'linear-gradient(135deg, #22C55E, #10B981)',
                        color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                        boxShadow: '0 4px 14px rgba(34,197,94,0.3)',
                    }}
                >
                    <LuBanknote size={14} /> Pay Bill
                </button>
            </div>

            {/* Card header + Gauge */}
            <div style={{
                display: 'grid', gridTemplateColumns: '1fr auto',
                gap: 24, alignItems: 'center',
                background: `linear-gradient(135deg, ${card.cardColor || '#A855F7'}22, transparent)`,
                border: '1px solid var(--card-border)',
                borderRadius: 20, padding: 24,
                backdropFilter: 'blur(20px)',
            }}>
                <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>
                        {card.bankName} · {card.network}
                    </div>
                    <h2 style={{ margin: '0 0 6px', fontSize: 22, fontWeight: 900, color: 'var(--text-primary)' }}>
                        {card.cardName}
                    </h2>
                    <div style={{ fontSize: 14, fontFamily: 'var(--mono-family)', color: 'var(--text-secondary)', marginBottom: 16, letterSpacing: 2 }}>
                        •••• •••• •••• {card.last4}
                    </div>

                    {/* 4 key stats */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, auto)', gap: '10px 24px' }}>
                        {[
                            { label: 'Outstanding', val: `${currencySymbol}${outstanding.toLocaleString()}`, color: 'var(--danger)' },
                            { label: 'Available', val: `${currencySymbol}${available.toLocaleString()}`, color: 'var(--success)' },
                            { label: 'Min Due', val: `${currencySymbol}${minDue.toLocaleString()}`, color: 'var(--warning)' },
                            { label: 'Credit Limit', val: `${currencySymbol}${limit.toLocaleString()}`, color: 'var(--primary)' },
                        ].map(s => (
                            <div key={s.label}>
                                <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 2 }}>{s.label}</div>
                                <div style={{ fontSize: 15, fontWeight: 900, color: s.color, fontFamily: 'var(--mono-family)' }}>{s.val}</div>
                            </div>
                        ))}
                    </div>

                    <div style={{ display: 'flex', gap: 16, marginTop: 12 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                            📅 Bill Date: <strong style={{ color: 'var(--text-primary)' }}>Day {billingDay} (next: {nextOccurrence(billingDay)})</strong>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                            ⏰ Due Date: <strong style={{ color: 'var(--text-primary)' }}>Day {dueDay} (next: {nextOccurrence(dueDay)})</strong>
                        </div>
                    </div>
                </div>

                {/* Utilization Gauge */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <UtilizationGauge utilization={utilization} size={160} />
                </div>
            </div>

            {/* Smart Insights for this card */}
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 20, backdropFilter: 'blur(20px)' }}>
                <CreditCardInsights card={card} cards={[]} cardBills={cardBills || {}} currencySymbol={currencySymbol} />
            </div>

            {/* Bill History */}
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 20, backdropFilter: 'blur(20px)' }}>
                <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
                    Bill History
                </h3>
                {bills.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--text-tertiary)', fontSize: 13 }}>
                        No bills yet. Bills are generated automatically when you add card transactions.
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {bills.slice(0, 6).map(bill => {
                            const statusCfg = BILL_STATUS_COLORS[bill.paymentStatus] || BILL_STATUS_COLORS.pending;
                            return (
                                <div key={bill.id} style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: '12px 16px', borderRadius: 12,
                                    background: 'var(--input-bg)', border: '1px solid var(--card-border)',
                                }}>
                                    <div>
                                        <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>{bill.billMonth}</div>
                                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                                            Spend: {currencySymbol}{(bill.totalSpend || 0).toLocaleString()} · Outstanding: {currencySymbol}{(bill.outstandingAmount || 0).toLocaleString()}
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontSize: 13, fontWeight: 900, color: 'var(--text-primary)', fontFamily: 'var(--mono-family)' }}>
                                                {currencySymbol}{(bill.minDue || 0).toLocaleString()}
                                            </div>
                                            <div style={{ fontSize: 9, color: 'var(--text-tertiary)', fontWeight: 600 }}>Min Due</div>
                                        </div>
                                        <span style={{
                                            padding: '3px 10px', borderRadius: 99, fontSize: 10, fontWeight: 800,
                                            background: statusCfg.bg, color: statusCfg.color,
                                        }}>
                                            {statusCfg.text}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Recent Transactions */}
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 20, backdropFilter: 'blur(20px)' }}>
                <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
                    Recent Transactions
                </h3>
                {transactions.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--text-tertiary)', fontSize: 13 }}>
                        No transactions yet. Log expenses with this card to see them here.
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {transactions.slice(0, 10).map(txn => (
                            <div key={txn.id} style={{
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                padding: '10px 14px', borderRadius: 10,
                                background: 'var(--input-bg)', border: '1px solid var(--card-border)',
                            }}>
                                <div>
                                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                                        {txn.merchantName || 'Transaction'}
                                    </div>
                                    <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
                                        {txn.category} · {txn.date}
                                        {txn.cashbackEarned > 0 && <span style={{ color: '#D4AF37', fontWeight: 700, marginLeft: 6 }}>+₹{txn.cashbackEarned} cashback</span>}
                                    </div>
                                </div>
                                <div style={{ fontSize: 14, fontWeight: 900, color: 'var(--danger)', fontFamily: 'var(--mono-family)' }}>
                                    -{currencySymbol}{(txn.amount || 0).toLocaleString()}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* EMI Manager */}
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 20, backdropFilter: 'blur(20px)' }}>
                <EmiManager
                    card={card}
                    emis={emis}
                    onAddEmi={onAddEmi}
                    onPayMonth={onPayEmiMonth}
                    onDeleteEmi={onDeleteEmi}
                    showToast={showToast}
                />
            </div>

            {/* Reward Tracker */}
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 20, backdropFilter: 'blur(20px)' }}>
                <RewardTracker
                    card={card}
                    rewardHistory={rewardHistory}
                    onRedeem={onRedeemReward}
                />
            </div>

            {/* Modals */}
            {showEditModal && (
                <AddCreditCardModal
                    card={card}
                    onSave={(payload) => { onEditCard(card.id, payload); setShowEditModal(false); }}
                    onClose={() => setShowEditModal(false)}
                    showToast={showToast}
                />
            )}
            {showPayModal && (
                <PayBillModal
                    card={card}
                    bills={bills}
                    onPay={(payload) => { onPayBill(payload); setShowPayModal(false); }}
                    onClose={() => setShowPayModal(false)}
                    showToast={showToast}
                    currencySymbol={currencySymbol}
                />
            )}
        </div>
    );
}
