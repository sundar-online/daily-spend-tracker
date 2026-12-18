import { useState } from 'react';
import { S } from '../../styles/shared.jsx';
import { LuBanknote, LuX } from 'react-icons/lu';

const PAYMENT_SOURCES = ['Bank', 'UPI', 'Cash'];

/**
 * PayBillModal — Record a credit card bill payment.
 */
export default function PayBillModal({ card, bills = [], onPay, onClose, showToast, currencySymbol = '₹' }) {
    const outstanding  = card?.outstandingBalance || 0;
    const minDue       = outstanding * ((card?.minDuePct || 5) / 100);
    const interestRate = card?.interestRate || 36;

    // Find current month's bill
    const currentMonthKey = new Date().toISOString().slice(0, 7);
    const currentBill     = bills.find(b => b.billMonth === currentMonthKey && b.paymentStatus !== 'paid');

    const [amount, setAmount]   = useState(String(Math.round(outstanding)));
    const [source, setSource]   = useState('Bank');
    const [date, setDate]       = useState(new Date().toISOString().split('T')[0]);
    const [reference, setRef]   = useState('');
    const [note, setNote]       = useState('');

    const amountNum     = Number(amount) || 0;
    const isFullPayment = amountNum >= outstanding && outstanding > 0;
    const interestSaved = isFullPayment
        ? Math.round((outstanding * (interestRate / 100)) / 12)
        : 0;

    const handleSubmit = () => {
        if (!amountNum || amountNum <= 0) { showToast('Enter a valid amount.', 'warning'); return; }
        if (amountNum > outstanding + 1) { showToast(`Amount exceeds outstanding balance of ${currencySymbol}${Math.round(outstanding).toLocaleString()}.`, 'warning'); return; }
        onPay({
            cardId:        card.id,
            billId:        currentBill?.id || null,
            amount:        amountNum,
            paymentDate:   date,
            paymentSource: source,
            reference,
            note,
        });
        onClose();
    };

    return (
        <div style={{
            position: 'fixed', inset: 0,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(10px)',
            display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
            zIndex: 1000, padding: '40px 16px', overflowY: 'auto',
        }}>
            <div style={{
                ...S.card,
                width: '100%', maxWidth: 460,
                background: 'var(--bg-secondary)',
                border: '1px solid var(--card-border)',
                overflow: 'visible',
            }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <h3 style={{ margin: 0, fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <LuBanknote style={{ color: 'var(--success)' }} size={22} />
                        Pay Bill
                    </h3>
                    <button onClick={onClose} style={{ background: 'var(--input-bg)', border: 'none', color: 'var(--text-secondary)', width: 32, height: 32, borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <LuX size={16} />
                    </button>
                </div>

                {/* Card info strip */}
                <div style={{
                    padding: '12px 16px', borderRadius: 12, marginBottom: 20,
                    background: `${card?.cardColor || '#A855F7'}22`,
                    border: `1px solid ${card?.cardColor || '#A855F7'}44`,
                }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 4 }}>
                        {card?.bankName} — {card?.cardName} (•••• {card?.last4})
                    </div>
                    <div style={{ display: 'flex', gap: 20 }}>
                        <div>
                            <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase' }}>Outstanding</span>
                            <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--danger)', fontFamily: 'var(--mono-family)' }}>
                                {currencySymbol}{Math.round(outstanding).toLocaleString()}
                            </div>
                        </div>
                        <div>
                            <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase' }}>Min Due</span>
                            <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--warning)', fontFamily: 'var(--mono-family)' }}>
                                {currencySymbol}{Math.round(minDue).toLocaleString()}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Quick amount buttons */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                    {[
                        { label: 'Min Due', value: Math.round(minDue) },
                        { label: 'Half', value: Math.round(outstanding / 2) },
                        { label: 'Full', value: Math.round(outstanding) },
                    ].map(btn => (
                        <button
                            key={btn.label}
                            onClick={() => setAmount(String(btn.value))}
                            style={{
                                ...S.pill(Number(amount) === btn.value, 'var(--primary)'),
                                fontSize: 12,
                            }}
                        >
                            {btn.label} ({currencySymbol}{btn.value.toLocaleString()})
                        </button>
                    ))}
                </div>

                {/* Amount field */}
                <label style={S.label}>Amount ({currencySymbol})</label>
                <div style={{ position: 'relative', marginBottom: 16 }}>
                    <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)', fontSize: 16, fontWeight: 700 }}>{currencySymbol}</span>
                    <input
                        type="number"
                        value={amount}
                        onChange={e => setAmount(e.target.value)}
                        style={{ ...S.input, paddingLeft: 32, fontSize: 18, fontFamily: 'var(--mono-family)', fontWeight: 700 }}
                    />
                </div>

                {/* Interest saved callout */}
                {isFullPayment && interestSaved > 0 && (
                    <div style={{
                        padding: '10px 14px', borderRadius: 10, marginBottom: 16,
                        background: 'rgba(34,197,94,0.1)',
                        border: '1px solid rgba(34,197,94,0.25)',
                        fontSize: 12, fontWeight: 600, color: 'var(--success)',
                    }}>
                        Full payment! You'll save approx. {currencySymbol}{interestSaved.toLocaleString()} in interest this month.
                    </div>
                )}

                {/* Payment Source */}
                <label style={S.label}>Payment Source</label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                    {PAYMENT_SOURCES.map(s => (
                        <button
                            key={s}
                            onClick={() => setSource(s)}
                            style={{
                                ...S.pill(source === s, 'var(--primary)'),
                                flex: 1,
                            }}
                        >
                            {s}
                        </button>
                    ))}
                </div>

                {/* Date */}
                <label style={S.label}>Payment Date</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ ...S.input, marginBottom: 16 }} />

                {/* Reference */}
                <label style={S.label}>Reference / UTR (optional)</label>
                <input placeholder="e.g. UTRNXXXXXXXX" value={reference} onChange={e => setRef(e.target.value)} style={{ ...S.input, marginBottom: 16 }} />

                {/* Note */}
                <label style={S.label}>Note (optional)</label>
                <input placeholder="Any additional note…" value={note} onChange={e => setNote(e.target.value)} style={{ ...S.input, marginBottom: 20 }} />

                {/* Actions */}
                <div style={{ display: 'flex', gap: 12 }}>
                    <button onClick={onClose} style={{ ...S.btn, flex: 1, background: 'var(--input-bg)', color: 'var(--text-secondary)', border: '1px solid var(--card-border)' }}>
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        style={{ ...S.btn, flex: 2, background: 'linear-gradient(135deg, #22C55E, #10B981)', color: '#fff' }}
                    >
                        Record Payment →
                    </button>
                </div>
            </div>
        </div>
    );
}
