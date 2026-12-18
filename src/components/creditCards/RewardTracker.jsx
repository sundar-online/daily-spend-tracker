import { LuGift, LuStar, LuPlane, LuRefreshCcw } from 'react-icons/lu';

const TYPE_CONFIG = {
    points:   { icon: <LuStar size={14} />,    label: 'Points',   color: '#D4AF37', unit: 'pts' },
    cashback: { icon: <LuGift size={14} />,    label: 'Cashback', color: '#22C55E', unit: '₹'  },
    miles:    { icon: <LuPlane size={14} />,   label: 'Miles',    color: '#06B6D4', unit: 'mi'  },
};

/**
 * RewardTracker — Summary of rewards for a single card.
 */
export default function RewardTracker({ card, rewardHistory = [], onRedeem }) {
    const totalPoints   = card?.rewardPoints   || 0;
    const totalCashback = card?.cashbackEarned || 0;

    const redeemedPoints   = rewardHistory.filter(r => r.type === 'points').reduce((s, r) => s + r.amount, 0);
    const redeemedCashback = rewardHistory.filter(r => r.type === 'cashback').reduce((s, r) => s + r.amount, 0);

    const rewards = [
        { type: 'points',   accumulated: totalPoints,   redeemed: redeemedPoints,   pending: Math.max(0, totalPoints - redeemedPoints) },
        { type: 'cashback', accumulated: totalCashback, redeemed: redeemedCashback, pending: Math.max(0, totalCashback - redeemedCashback) },
    ];

    return (
        <div>
            <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <LuGift size={18} style={{ color: '#D4AF37' }} />
                Reward Tracker
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
                {rewards.map(r => {
                    const cfg = TYPE_CONFIG[r.type];
                    return (
                        <div key={r.type} style={{
                            padding: '16px', borderRadius: 14,
                            background: 'var(--card-bg)',
                            border: '1px solid var(--card-border)',
                            backdropFilter: 'blur(20px)',
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                                <span style={{ color: cfg.color }}>{cfg.icon}</span>
                                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                    {cfg.label}
                                </span>
                            </div>
                            <div style={{ fontSize: 20, fontWeight: 900, color: cfg.color, fontFamily: 'var(--mono-family)', marginBottom: 8 }}>
                                {cfg.unit === '₹' ? '₹' : ''}{r.accumulated.toLocaleString()}{cfg.unit !== '₹' ? ` ${cfg.unit}` : ''}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-tertiary)', fontWeight: 600 }}>
                                <span>Redeemed: {cfg.unit === '₹' ? `₹${r.redeemed.toLocaleString()}` : `${r.redeemed.toLocaleString()} ${cfg.unit}`}</span>
                                <span style={{ color: cfg.color }}>
                                    Pending: {cfg.unit === '₹' ? `₹${r.pending.toLocaleString()}` : `${r.pending.toLocaleString()} ${cfg.unit}`}
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Recent redemptions */}
            {rewardHistory.length > 0 && (
                <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
                        Recent Redemptions
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {rewardHistory.slice(0, 5).map(r => {
                            const cfg = TYPE_CONFIG[r.type] || TYPE_CONFIG.points;
                            return (
                                <div key={r.id} style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: '10px 14px', borderRadius: 10,
                                    background: 'var(--input-bg)',
                                    border: '1px solid var(--card-border)',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <span style={{ color: cfg.color }}>{cfg.icon}</span>
                                        <div>
                                            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{r.description || 'Redemption'}</div>
                                            <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{r.redeemedAt}</div>
                                        </div>
                                    </div>
                                    <div style={{ fontSize: 13, fontWeight: 800, color: cfg.color, fontFamily: 'var(--mono-family)' }}>
                                        -{cfg.unit === '₹' ? `₹${r.amount}` : `${r.amount} ${cfg.unit}`}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Redeem button */}
            {totalPoints > 0 && (
                <button
                    onClick={() => onRedeem && onRedeem({ type: 'points' })}
                    style={{
                        marginTop: 14, width: '100%', padding: '10px', borderRadius: 12, border: 'none',
                        background: 'rgba(212,175,55,0.12)',
                        color: '#D4AF37', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    }}
                >
                    <LuRefreshCcw size={14} /> Redeem Points
                </button>
            )}
        </div>
    );
}
