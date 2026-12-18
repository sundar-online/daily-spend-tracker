import { LuEye, LuPenLine, LuBanknote, LuTrash2, LuShieldOff } from 'react-icons/lu';

const NETWORK_COLORS = {
    Visa:       { bg: '#1A1F71', text: '#FFFFFF' },
    Mastercard: { bg: '#EB001B', text: '#FFFFFF' },
    RuPay:      { bg: '#097138', text: '#FFFFFF' },
    Amex:       { bg: '#007BC1', text: '#FFFFFF' },
};

function getUtilizationColor(pct) {
    if (pct <= 30) return '#10B981';
    if (pct <= 50) return '#0D9488';
    if (pct <= 75) return '#F59E0B';
    return '#EF4444';
}

function getUtilizationLabel(pct) {
    if (pct <= 30) return 'Excellent';
    if (pct <= 50) return 'Good';
    if (pct <= 75) return 'Medium';
    return 'High Risk';
}

/**
 * CreditCardItem — Realistic credit card visual + stats + quick-action buttons.
 */
export default function CreditCardItem({
    card,
    currencySymbol = '₹',
    onView,
    onEdit,
    onPay,
    onDelete,
}) {
    const {
        bankName, cardName, last4, creditLimit, outstandingBalance,
        billingDate, dueDate, network, cardColor, status, cashbackEarned, rewardPoints,
    } = card;

    const available    = Math.max(0, (creditLimit || 0) - (outstandingBalance || 0));
    const utilization  = creditLimit > 0 ? Math.round((outstandingBalance / creditLimit) * 100) : 0;
    const utilColor    = getUtilizationColor(utilization);
    const utilLabel    = getUtilizationLabel(utilization);
    const isFrozen     = status === 'frozen';
    const netColors    = NETWORK_COLORS[network] || { bg: '#4B5563', text: '#FFFFFF' };

    // Generate a rich gradient from the card color
    const gradientBg = `linear-gradient(135deg, ${cardColor}ee 0%, ${cardColor}99 60%, ${cardColor}55 100%)`;

    return (
        <div className="cc-card-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>

            {/* ── Visual Credit Card ──────────────────────────── */}
            <div
                className="credit-card-visual"
                style={{
                    background: gradientBg,
                    borderRadius: '20px 20px 0 0',
                    padding: '22px 24px',
                    position: 'relative',
                    minHeight: 180,
                    overflow: 'hidden',
                    opacity: isFrozen ? 0.6 : 1,
                    cursor: 'pointer',
                }}
                onClick={onView}
            >
                {/* Decorative circles */}
                <div style={{
                    position: 'absolute', top: -40, right: -40,
                    width: 160, height: 160, borderRadius: '50%',
                    background: 'rgba(255,255,255,0.06)',
                    pointerEvents: 'none',
                }} />
                <div style={{
                    position: 'absolute', bottom: -30, left: 40,
                    width: 120, height: 120, borderRadius: '50%',
                    background: 'rgba(255,255,255,0.04)',
                    pointerEvents: 'none',
                }} />

                {/* Top row: bank name + network badge */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
                    <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(255,255,255,0.65)', letterSpacing: 1, textTransform: 'uppercase' }}>
                            {bankName}
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: '#FFFFFF', marginTop: 2 }}>
                            {cardName}
                        </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        <div style={{
                            padding: '3px 10px', borderRadius: 6,
                            background: netColors.bg,
                            color: netColors.text,
                            fontSize: 10, fontWeight: 800, letterSpacing: 0.5,
                        }}>
                            {network}
                        </div>
                        {isFrozen && (
                            <div style={{
                                display: 'flex', alignItems: 'center', gap: 4,
                                padding: '2px 8px', borderRadius: 6,
                                background: 'rgba(239,68,68,0.8)',
                                color: '#FFFFFF', fontSize: 9, fontWeight: 800,
                            }}>
                                <LuShieldOff size={9} /> FROZEN
                            </div>
                        )}
                    </div>
                </div>

                {/* Card number (masked) */}
                <div style={{
                    fontFamily: 'var(--mono-family)',
                    fontSize: 18, fontWeight: 700,
                    color: 'rgba(255,255,255,0.90)',
                    letterSpacing: 3,
                    marginBottom: 20,
                }}>
                    •••• •••• •••• {last4 || '0000'}
                </div>

                {/* Bottom row: credit limit label */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                    <div>
                        <div style={{ fontSize: 9, fontWeight: 600, color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                            Credit Limit
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 800, color: '#FFFFFF', fontFamily: 'var(--mono-family)' }}>
                            {currencySymbol}{(creditLimit || 0).toLocaleString()}
                        </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 9, fontWeight: 600, color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                            Due Date
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'rgba(255,255,255,0.9)' }}>
                            Day {dueDate || '—'}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Stats Panel ──────────────────────────────────── */}
            <div style={{
                background: 'var(--card-bg)',
                border: '1px solid var(--card-border)',
                borderTop: 'none',
                borderRadius: '0 0 20px 20px',
                padding: '16px 24px',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
            }}>
                {/* Utilization progress bar */}
                <div style={{ marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                            Credit Utilization
                        </span>
                        <span style={{ fontSize: 11, fontWeight: 800, color: utilColor }}>
                            {utilization}% · {utilLabel}
                        </span>
                    </div>
                    <div style={{ height: 5, background: 'var(--input-bg)', borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{
                            height: '100%',
                            width: `${Math.min(100, utilization)}%`,
                            background: utilColor,
                            borderRadius: 99,
                            transition: 'width 0.6s ease',
                        }} />
                    </div>
                </div>

                {/* 2x2 spacious quick stats grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', marginBottom: 16 }}>
                    {[
                        { label: 'Outstanding', value: `${currencySymbol}${(outstandingBalance || 0).toLocaleString()}`, color: 'var(--danger)', fontSize: 13 },
                        { label: 'Available', value: `${currencySymbol}${available.toLocaleString()}`, color: 'var(--success)', fontSize: 13 },
                        { label: 'Bill Cycle', value: `Day ${billingDate || '—'}`, color: 'var(--text-secondary)', fontSize: 12 },
                        { label: 'Rewards', value: `${(rewardPoints || 0).toLocaleString()} pts`, color: '#D4AF37', fontSize: 12 },
                    ].map(stat => (
                        <div key={stat.label}>
                            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>
                                {stat.label}
                            </div>
                            <div style={{ fontSize: stat.fontSize, fontWeight: 800, color: stat.color, fontFamily: 'var(--mono-family)' }}>
                                {stat.value}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Cashback chip */}
                {(cashbackEarned || 0) > 0 && (
                    <div style={{ marginBottom: 12 }}>
                        <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '3px 10px', borderRadius: 99,
                            background: 'rgba(212,175,55,0.15)',
                            color: '#D4AF37', fontSize: 11, fontWeight: 700,
                            border: '1px solid rgba(212,175,55,0.25)',
                        }}>
                            {currencySymbol}{(cashbackEarned || 0).toLocaleString()} cashback earned
                        </span>
                    </div>
                )}

                {/* Quick action buttons - Spacious and prominent */}
                {!isFrozen && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <button
                            onClick={onPay}
                            style={{
                                padding: '10px 0', borderRadius: 12, border: 'none',
                                background: 'linear-gradient(135deg, #22C55E, #10B981)',
                                color: '#FFFFFF',
                                fontSize: 13, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                                transition: 'all 0.15s ease',
                                boxShadow: '0 4px 12px rgba(34, 197, 94, 0.18)',
                            }}
                        >
                            <LuBanknote size={14} /> Pay Bill
                        </button>
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button
                                onClick={onView}
                                style={{
                                    flex: 1, padding: '8px 0', borderRadius: 10, border: '1px solid var(--card-border)',
                                    background: 'var(--input-bg)', color: 'var(--text-primary)',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                                    transition: 'all 0.15s ease',
                                }}
                              >
                                <LuEye size={13} /> View
                            </button>
                            <button
                                onClick={onEdit}
                                style={{
                                    flex: 1, padding: '8px 0', borderRadius: 10, border: '1px solid var(--card-border)',
                                    background: 'var(--input-bg)', color: 'var(--text-secondary)',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                                    transition: 'all 0.15s ease',
                                }}
                            >
                                <LuPenLine size={13} /> Edit
                            </button>
                            <button
                                onClick={onDelete}
                                style={{
                                    padding: '8px 14px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.2)',
                                    background: 'rgba(239,68,68,0.08)', color: 'var(--danger)',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    transition: 'all 0.15s ease',
                                }}
                            >
                                <LuTrash2 size={13} />
                            </button>
                        </div>
                    </div>
                )}
                {isFrozen && (
                    <div style={{
                        textAlign: 'center', padding: '8px 0',
                        fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600,
                    }}>
                        <LuShieldOff size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        This card is frozen
                    </div>
                )}
            </div>
        </div>
    );
}
