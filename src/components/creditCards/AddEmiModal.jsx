import { useState, useMemo } from 'react';
import { S } from '../../styles/shared.jsx';
import { LuX, LuCalculator } from 'react-icons/lu';

/**
 * AddEmiModal — Create an EMI record for a credit card purchase.
 * Auto-computes: EMI amount, total interest, completion date.
 */
export default function AddEmiModal({ card, onSave, onClose, showToast }) {
    const [form, setForm] = useState({
        purchaseName: '',
        totalAmount:  '',
        months:       '',
        interestRate: String(card?.interestRate || '0'),
        startDate:    new Date().toISOString().split('T')[0],
    });

    const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

    const computed = useMemo(() => {
        const P = Number(form.totalAmount) || 0;
        const n = Number(form.months) || 0;
        const r = (Number(form.interestRate) || 0) / (12 * 100);

        let emiAmount = 0;
        let totalInterest = 0;
        let completionDate = '';

        if (P > 0 && n > 0) {
            if (r > 0) {
                emiAmount = Math.round(P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1));
            } else {
                emiAmount = Math.round(P / n);
            }
            totalInterest = Math.max(0, emiAmount * n - P);

            const start = new Date(form.startDate + 'T00:00:00');
            const end   = new Date(start);
            end.setMonth(end.getMonth() + n);
            completionDate = end.toISOString().split('T')[0];
        }

        return { emiAmount, totalInterest, completionDate };
    }, [form.totalAmount, form.months, form.interestRate, form.startDate]);

    const handleSubmit = () => {
        if (!form.purchaseName.trim()) { showToast('Purchase name is required.', 'warning'); return; }
        if (!form.totalAmount || Number(form.totalAmount) <= 0) { showToast('Enter a valid amount.', 'warning'); return; }
        if (!form.months || Number(form.months) < 1) { showToast('Months must be at least 1.', 'warning'); return; }
        if (!form.startDate) { showToast('Start date is required.', 'warning'); return; }

        onSave({
            cardId:       card.id,
            purchaseName: form.purchaseName,
            totalAmount:  Number(form.totalAmount),
            emiAmount:    computed.emiAmount,
            months:       Number(form.months),
            interestRate: Number(form.interestRate) || 0,
            startDate:    form.startDate,
        });
        onClose();
    };

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 1000, padding: '40px 16px', overflowY: 'auto' }}>
            <div style={{ ...S.card, width: '100%', maxWidth: 460, background: 'var(--bg-secondary)', border: '1px solid var(--card-border)', overflow: 'visible' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                    <h3 style={{ margin: 0, fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <LuCalculator style={{ color: 'var(--primary)' }} size={22} />
                        Create EMI
                    </h3>
                    <button onClick={onClose} style={{ background: 'var(--input-bg)', border: 'none', color: 'var(--text-secondary)', width: 32, height: 32, borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <LuX size={16} />
                    </button>
                </div>

                {/* Card chip */}
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 16 }}>
                    Card: {card?.bankName} — {card?.cardName} (•••• {card?.last4})
                </div>

                <label style={S.label}>Purchase Name</label>
                <input style={{ ...S.input, marginBottom: 16 }} placeholder="e.g. iPhone 15 Pro" value={form.purchaseName} onChange={e => set('purchaseName', e.target.value)} />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div>
                        <label style={S.label}>Total Amount (₹)</label>
                        <input style={{ ...S.input, marginBottom: 16 }} type="number" placeholder="100000" value={form.totalAmount} onChange={e => set('totalAmount', e.target.value)} />
                    </div>
                    <div>
                        <label style={S.label}>Tenure (Months)</label>
                        <input style={{ ...S.input, marginBottom: 16 }} type="number" placeholder="12" min={1} max={84} value={form.months} onChange={e => set('months', e.target.value)} />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div>
                        <label style={S.label}>Interest Rate (% p.a.)</label>
                        <input style={{ ...S.input, marginBottom: 16 }} type="number" step="0.1" placeholder="0 for no-cost" value={form.interestRate} onChange={e => set('interestRate', e.target.value)} />
                    </div>
                    <div>
                        <label style={S.label}>Start Date</label>
                        <input style={{ ...S.input, marginBottom: 16 }} type="date" value={form.startDate} onChange={e => set('startDate', e.target.value)} />
                    </div>
                </div>

                {/* Computed preview */}
                {computed.emiAmount > 0 && (
                    <div style={{ padding: '14px 16px', borderRadius: 12, marginBottom: 20, background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.15)', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                        {[
                            { label: 'Monthly EMI', value: `₹${computed.emiAmount.toLocaleString()}`, color: 'var(--primary)' },
                            { label: 'Total Interest', value: `₹${Math.round(computed.totalInterest).toLocaleString()}`, color: computed.totalInterest > 0 ? 'var(--warning)' : 'var(--success)' },
                            { label: 'Ends', value: computed.completionDate, color: 'var(--text-secondary)' },
                        ].map(item => (
                            <div key={item.label} style={{ textAlign: 'center' }}>
                                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>{item.label}</div>
                                <div style={{ fontSize: 14, fontWeight: 900, color: item.color, fontFamily: 'var(--mono-family)' }}>{item.value}</div>
                            </div>
                        ))}
                    </div>
                )}

                <div style={{ display: 'flex', gap: 12 }}>
                    <button onClick={onClose} style={{ ...S.btn, flex: 1, background: 'var(--input-bg)', color: 'var(--text-secondary)', border: '1px solid var(--card-border)' }}>Cancel</button>
                    <button onClick={handleSubmit} style={{ ...S.btn, flex: 2, background: 'var(--primary-gradient)', color: '#fff' }}>Create EMI →</button>
                </div>
            </div>
        </div>
    );
}
