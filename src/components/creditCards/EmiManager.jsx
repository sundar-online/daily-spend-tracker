import { useState } from 'react';
import { LuPlus, LuCircleCheck, LuTrash2, LuChevronRight } from 'react-icons/lu';
import AddEmiModal from './AddEmiModal';

function EmiProgressBar({ paid, total }) {
    const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
    const color = pct >= 100 ? '#22C55E' : pct >= 50 ? '#85BB65' : 'var(--primary)';
    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600 }}>
                    {paid} / {total} months paid
                </span>
                <span style={{ fontSize: 10, fontWeight: 800, color }}>{pct}%</span>
            </div>
            <div style={{ height: 4, background: 'var(--input-bg)', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 99, transition: 'width 0.5s ease' }} />
            </div>
        </div>
    );
}

/**
 * EmiManager — List and manage active EMIs for a card.
 */
export default function EmiManager({ card, emis = [], onAddEmi, onPayMonth, onDeleteEmi, showToast }) {
    const [showAddModal, setShowAddModal] = useState(false);

    const activeEmis   = emis.filter(e => e.isActive);
    const completedEmis = emis.filter(e => !e.isActive);

    return (
        <div>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
                    EMI Manager
                </h3>
                <button
                    onClick={() => setShowAddModal(true)}
                    style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '7px 14px', borderRadius: 10, border: 'none',
                        background: 'rgba(168, 85, 247, 0.12)', color: 'var(--primary)',
                        fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                    }}
                >
                    <LuPlus size={14} /> Add EMI
                </button>
            </div>

            {activeEmis.length === 0 && (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-tertiary)', fontSize: 13 }}>
                    No active EMIs for this card.
                </div>
            )}

            {/* Active EMIs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {activeEmis.map(emi => {
                    const remaining = emi.months - emi.paidMonths;
                    const totalRemaining = remaining * emi.emiAmount;
                    return (
                        <div key={emi.id} style={{
                            padding: '16px 20px', borderRadius: 14,
                            background: 'var(--card-bg)',
                            border: '1px solid var(--card-border)',
                            backdropFilter: 'blur(20px)',
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                                <div>
                                    <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>{emi.purchaseName}</div>
                                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                                        ₹{(emi.emiAmount || 0).toLocaleString()}/mo · {remaining} months left · Ends {emi.completionDate}
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: 14, fontWeight: 900, color: 'var(--danger)', fontFamily: 'var(--mono-family)' }}>
                                        ₹{totalRemaining.toLocaleString()}
                                    </div>
                                    <div style={{ fontSize: 9, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase' }}>remaining</div>
                                </div>
                            </div>

                            <EmiProgressBar paid={emi.paidMonths} total={emi.months} />

                            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                                <button
                                    onClick={() => onPayMonth(emi.id, emi.paidMonths, emi.months)}
                                    style={{
                                        flex: 1, padding: '8px 0', borderRadius: 10, border: 'none',
                                        background: 'linear-gradient(135deg, #22C55E, #10B981)',
                                        color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                                    }}
                                >
                                    <LuCircleCheck size={13} /> Mark Month Paid
                                </button>
                                <button
                                    onClick={() => onDeleteEmi(emi.id)}
                                    style={{
                                        padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.2)',
                                        background: 'rgba(239,68,68,0.08)', color: 'var(--danger)',
                                        cursor: 'pointer', fontFamily: 'inherit',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    }}
                                >
                                    <LuTrash2 size={13} />
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Completed EMIs (collapsed) */}
            {completedEmis.length > 0 && (
                <details style={{ marginTop: 16 }}>
                    <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', userSelect: 'none', padding: '8px 0' }}>
                        {completedEmis.length} completed EMI{completedEmis.length > 1 ? 's' : ''}
                    </summary>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                        {completedEmis.map(emi => (
                            <div key={emi.id} style={{
                                padding: '12px 16px', borderRadius: 12,
                                background: 'rgba(34,197,94,0.06)',
                                border: '1px solid rgba(34,197,94,0.15)',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            }}>
                                <div>
                                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{emi.purchaseName}</div>
                                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>₹{(emi.totalAmount || 0).toLocaleString()} · {emi.months} months</div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--success)', fontSize: 12, fontWeight: 700 }}>
                                    <LuCircleCheck size={14} /> Paid off
                                </div>
                            </div>
                        ))}
                    </div>
                </details>
            )}

            {showAddModal && (
                <AddEmiModal
                    card={card}
                    onSave={(payload) => { onAddEmi(payload); setShowAddModal(false); }}
                    onClose={() => setShowAddModal(false)}
                    showToast={showToast}
                />
            )}
        </div>
    );
}
