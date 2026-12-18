import { useState } from 'react';
import { S } from '../../styles/shared.jsx';
import { LuCreditCard, LuX } from 'react-icons/lu';

const NETWORKS    = ['Visa', 'Mastercard', 'RuPay', 'Amex'];
const CARD_COLORS = [
    '#A855F7', '#8B5CF6', '#EC4899', '#EF4444',
    '#F97316', '#F59E0B', '#22C55E', '#10B981',
    '#0D9488', '#06B6D4', '#D946EF', '#C026D3',
    '#7C3AED', '#DB2777', '#64748B', '#18181B',
];

/**
 * AddCreditCardModal — Full-featured form to add or edit a credit card.
 * Security: Only accepts last 4 digits — never stores full card number.
 */
export default function AddCreditCardModal({ card = null, onSave, onClose, showToast }) {
    const isEdit = !!card;

    const [form, setForm] = useState({
        bankName:     card?.bankName     || '',
        cardName:     card?.cardName     || '',
        last4:        card?.last4        || '',
        creditLimit:  card?.creditLimit  || '',
        billingDate:  card?.billingDate  || '',
        dueDate:      card?.dueDate      || '',
        interestRate: card?.interestRate || '36',
        minDuePct:    card?.minDuePct    || '5',
        annualFee:    card?.annualFee    || '0',
        joiningFee:   card?.joiningFee   || '0',
        rewardProgram:card?.rewardProgram|| '',
        cashbackPct:  card?.cashbackPct  || '0',
        network:      card?.network      || 'Visa',
        cardColor:    card?.cardColor    || '#A855F7',
        notes:        card?.notes        || '',
    });

    const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

    const validate = () => {
        if (!form.bankName.trim()) return 'Bank name is required.';
        if (!form.cardName.trim()) return 'Card name is required.';
        if (!/^\d{4}$/.test(form.last4)) return 'Enter exactly 4 digits for card number.';
        if (!form.creditLimit || Number(form.creditLimit) <= 0) return 'Credit limit must be greater than 0.';
        if (!form.billingDate || form.billingDate < 1 || form.billingDate > 31) return 'Billing date must be between 1 and 31.';
        if (!form.dueDate || form.dueDate < 1 || form.dueDate > 31) return 'Due date must be between 1 and 31.';
        return null;
    };

    const handleSubmit = () => {
        const error = validate();
        if (error) { showToast(error, 'warning'); return; }
        onSave({
            ...form,
            creditLimit:  Number(form.creditLimit),
            billingDate:  Number(form.billingDate),
            dueDate:      Number(form.dueDate),
            interestRate: Number(form.interestRate) || 0,
            minDuePct:    Number(form.minDuePct) || 5,
            annualFee:    Number(form.annualFee) || 0,
            joiningFee:   Number(form.joiningFee) || 0,
            cashbackPct:  Number(form.cashbackPct) || 0,
        });
        onClose();
    };

    const inputStyle = { ...S.input, marginBottom: 16 };
    const labelStyle = { ...S.label, marginTop: 4 };

    const gradientBg = `linear-gradient(135deg, ${form.cardColor}ee 0%, ${form.cardColor}88 100%)`;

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
                width: '100%', maxWidth: 560,
                background: 'var(--bg-secondary)',
                border: '1px solid var(--card-border)',
                display: 'flex', flexDirection: 'column', gap: 0,
                overflow: 'visible',
            }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <h3 style={{ margin: 0, fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <LuCreditCard style={{ color: 'var(--primary)' }} size={22} />
                        {isEdit ? 'Edit Card' : 'Add Credit Card'}
                    </h3>
                    <button onClick={onClose} style={{ background: 'var(--input-bg)', border: 'none', color: 'var(--text-secondary)', width: 32, height: 32, borderRadius: 8, cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <LuX size={16} />
                    </button>
                </div>

                {/* Card preview mini */}
                <div style={{
                    background: gradientBg, borderRadius: 14, padding: '16px 20px',
                    marginBottom: 20, position: 'relative', overflow: 'hidden',
                    minHeight: 90,
                }}>
                    <div style={{ position: 'absolute', top: -20, right: -20, width: 100, height: 100, borderRadius: '50%', background: 'rgba(255,255,255,0.07)' }} />
                    <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>
                        {form.bankName || 'Bank Name'}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: '#fff', marginBottom: 8 }}>
                        {form.cardName || 'Card Name'}
                    </div>
                    <div style={{ fontFamily: 'var(--mono-family)', fontSize: 14, color: 'rgba(255,255,255,0.85)', letterSpacing: 3 }}>
                        •••• •••• •••• {form.last4 || '0000'}
                    </div>
                </div>

                {/* Form fields */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div>
                        <label style={labelStyle}>Bank Name *</label>
                        <input style={inputStyle} placeholder="HDFC, ICICI, SBI…" value={form.bankName} onChange={e => set('bankName', e.target.value)} />
                    </div>
                    <div>
                        <label style={labelStyle}>Card Name *</label>
                        <input style={inputStyle} placeholder="Millennia, Freedom…" value={form.cardName} onChange={e => set('cardName', e.target.value)} />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div>
                        <label style={labelStyle}>Last 4 Digits *</label>
                        <input
                            style={inputStyle}
                            placeholder="e.g. 4242"
                            maxLength={4}
                            value={form.last4}
                            onChange={e => set('last4', e.target.value.replace(/\D/g, '').slice(0, 4))}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Credit Limit (₹) *</label>
                        <input style={inputStyle} type="number" placeholder="250000" value={form.creditLimit} onChange={e => set('creditLimit', e.target.value)} />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div>
                        <label style={labelStyle}>Billing Date (Day) *</label>
                        <input style={inputStyle} type="number" placeholder="1–31" min={1} max={31} value={form.billingDate} onChange={e => set('billingDate', e.target.value)} />
                    </div>
                    <div>
                        <label style={labelStyle}>Payment Due Date (Day) *</label>
                        <input style={inputStyle} type="number" placeholder="1–31" min={1} max={31} value={form.dueDate} onChange={e => set('dueDate', e.target.value)} />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div>
                        <label style={labelStyle}>Interest Rate (% p.a.)</label>
                        <input style={inputStyle} type="number" placeholder="36" value={form.interestRate} onChange={e => set('interestRate', e.target.value)} />
                    </div>
                    <div>
                        <label style={labelStyle}>Minimum Due (%)</label>
                        <input style={inputStyle} type="number" placeholder="5" value={form.minDuePct} onChange={e => set('minDuePct', e.target.value)} />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div>
                        <label style={labelStyle}>Annual Fee (₹)</label>
                        <input style={inputStyle} type="number" placeholder="0" value={form.annualFee} onChange={e => set('annualFee', e.target.value)} />
                    </div>
                    <div>
                        <label style={labelStyle}>Joining Fee (₹)</label>
                        <input style={inputStyle} type="number" placeholder="0" value={form.joiningFee} onChange={e => set('joiningFee', e.target.value)} />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div>
                        <label style={labelStyle}>Reward Program</label>
                        <input style={inputStyle} placeholder="Millennia Cashback…" value={form.rewardProgram} onChange={e => set('rewardProgram', e.target.value)} />
                    </div>
                    <div>
                        <label style={labelStyle}>Cashback % per Spend</label>
                        <input style={inputStyle} type="number" step="0.1" placeholder="1.5" value={form.cashbackPct} onChange={e => set('cashbackPct', e.target.value)} />
                    </div>
                </div>

                {/* Card Network */}
                <label style={labelStyle}>Card Network</label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                    {NETWORKS.map(n => (
                        <button
                            key={n}
                            onClick={() => set('network', n)}
                            style={{
                                padding: '8px 16px', borderRadius: 10, cursor: 'pointer',
                                fontFamily: 'inherit', fontSize: 13, fontWeight: 700,
                                border: form.network === n ? '2px solid var(--primary)' : '1px solid var(--card-border)',
                                background: form.network === n ? 'rgba(168,85,247,0.12)' : 'var(--input-bg)',
                                color: form.network === n ? 'var(--primary)' : 'var(--text-secondary)',
                                transition: 'all 0.15s ease',
                            }}
                        >
                            {n}
                        </button>
                    ))}
                </div>

                {/* Card Color */}
                <label style={labelStyle}>Card Color</label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                    {CARD_COLORS.map(color => (
                        <button
                            key={color}
                            onClick={() => set('cardColor', color)}
                            title={color}
                            style={{
                                width: 28, height: 28, borderRadius: 7,
                                background: color, border: 'none', cursor: 'pointer',
                                outline: form.cardColor === color ? `3px solid var(--primary)` : 'none',
                                outlineOffset: 2,
                                transition: 'transform 0.15s ease',
                                transform: form.cardColor === color ? 'scale(1.15)' : 'scale(1)',
                            }}
                        />
                    ))}
                </div>

                {/* Notes */}
                <label style={labelStyle}>Notes (optional)</label>
                <textarea
                    style={{ ...S.input, marginBottom: 20, resize: 'vertical', minHeight: 64 }}
                    placeholder="Any notes about this card…"
                    value={form.notes}
                    onChange={e => set('notes', e.target.value)}
                />

                {/* Security notice */}
                <div style={{
                    padding: '10px 14px', borderRadius: 10, marginBottom: 20,
                    background: 'rgba(168,85,247,0.08)',
                    border: '1px solid rgba(168,85,247,0.15)',
                    display: 'flex', alignItems: 'flex-start', gap: 8,
                }}>
                    <span style={{ fontSize: 14 }}>🔒</span>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
                        Only the last 4 digits of your card number are stored. Full card numbers are never saved.
                    </span>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 12 }}>
                    <button onClick={onClose} style={{ ...S.btn, flex: 1, background: 'var(--input-bg)', color: 'var(--text-secondary)', border: '1px solid var(--card-border)' }}>
                        Cancel
                    </button>
                    <button onClick={handleSubmit} style={{ ...S.btn, flex: 2, background: 'var(--primary-gradient)', color: '#fff' }}>
                        {isEdit ? 'Update Card' : 'Save Card'} →
                    </button>
                </div>
            </div>
        </div>
    );
}
