import StatCard from '../ui/StatCard';
import {
    LuCreditCard, LuTrendingDown, LuTrendingUp,
    LuPercent, LuClock, LuGift
} from 'react-icons/lu';

/**
 * CreditCardDashboard — 6 KPI stat cards at the top of the Credit Cards tab.
 *
 * Reuses the existing StatCard component without modification.
 */
export default function CreditCardDashboard({
    currencySymbol = '₹',
    totalCreditLimit,
    totalOutstanding,
    totalAvailableCredit,
    avgUtilization,
    upcomingDueCard,
    totalCashback,
}) {
    const utilizationColor =
        avgUtilization <= 30 ? '#10B981' :
        avgUtilization <= 50 ? '#0D9488' :
        avgUtilization <= 75 ? '#F59E0B' : '#EF4444';

    return (
        <div
            className="cc-stats-grid"
            style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 16,
            }}
        >
            {/* Card 1 — Total Credit Limit */}
            <StatCard
                label="Total Credit Limit"
                value={totalCreditLimit}
                symbol={currencySymbol}
                icon={<LuCreditCard size={18} />}
                accentColor="var(--primary)"
                sub="Combined across all cards"
            />

            {/* Card 2 — Outstanding Balance */}
            <StatCard
                label="Outstanding Balance"
                value={totalOutstanding}
                symbol={currencySymbol}
                icon={<LuTrendingDown size={18} />}
                accentColor="var(--danger)"
                sub="Total amount owed"
            />

            {/* Card 3 — Available Credit */}
            <StatCard
                label="Available Credit"
                value={totalAvailableCredit}
                symbol={currencySymbol}
                icon={<LuTrendingUp size={18} />}
                accentColor="var(--success)"
                sub="Ready to use"
            />

            {/* Card 4 — Average Utilization */}
            <div
                className="ph"
                style={{
                    position: 'relative',
                    overflow: 'hidden',
                    background: 'var(--card-bg)',
                    border: '1px solid var(--card-border)',
                    borderRadius: 18,
                    padding: '20px 20px 20px 24px',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    boxShadow: 'var(--shadow-sm)',
                    borderLeft: `3px solid ${utilizationColor}`,
                    '--ph-glow': utilizationColor + '40',
                }}
            >
                <div style={{
                    position: 'absolute', top: 16, right: 16,
                    width: 36, height: 36, borderRadius: 10,
                    background: utilizationColor + '18',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: utilizationColor,
                }}>
                    <LuPercent size={18} />
                </div>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 }}>
                    Average Utilization
                </div>
                <div style={{ fontSize: 22, fontWeight: 900, color: utilizationColor, fontFamily: 'var(--mono-family)', letterSpacing: -0.5, marginBottom: 8 }}>
                    {avgUtilization}%
                </div>
                {/* Mini progress bar */}
                <div style={{ height: 4, background: 'var(--card-border)', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{
                        height: '100%',
                        width: `${Math.min(100, avgUtilization)}%`,
                        background: utilizationColor,
                        borderRadius: 99,
                        transition: 'width 0.6s ease',
                    }} />
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 500, marginTop: 6 }}>
                    {avgUtilization <= 30 ? 'Excellent — keep it low!' :
                     avgUtilization <= 50 ? 'Good — within safe range' :
                     avgUtilization <= 75 ? 'Medium — consider a payment' :
                     'High Risk — pay now!'}
                </div>
            </div>

            {/* Card 5 — Upcoming Due */}
            <div
                className="ph"
                style={{
                    position: 'relative',
                    overflow: 'hidden',
                    background: 'var(--card-bg)',
                    border: '1px solid var(--card-border)',
                    borderRadius: 18,
                    padding: '20px 20px 20px 24px',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    boxShadow: 'var(--shadow-sm)',
                    borderLeft: upcomingDueCard && upcomingDueCard.daysUntilDue <= 3
                        ? '3px solid var(--danger)'
                        : '3px solid var(--primary)',
                }}
            >
                <div style={{
                    position: 'absolute', top: 16, right: 16,
                    width: 36, height: 36, borderRadius: 10,
                    background: 'rgba(168, 85, 247, 0.12)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--primary)',
                }}>
                    <LuClock size={18} />
                </div>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 }}>
                    Upcoming Due
                </div>
                {upcomingDueCard ? (
                    <>
                        <div style={{ fontSize: 22, fontWeight: 900, fontFamily: 'var(--mono-family)', letterSpacing: -0.5, marginBottom: 6,
                            color: upcomingDueCard.daysUntilDue <= 3 ? 'var(--danger)' : 'var(--primary)' }}>
                            {upcomingDueCard.daysUntilDue === 0 ? 'Today!' :
                             upcomingDueCard.daysUntilDue === 1 ? '1 Day' :
                             `${upcomingDueCard.daysUntilDue} Days`}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 500 }}>
                            {upcomingDueCard.bankName} — {upcomingDueCard.cardName}
                        </div>
                    </>
                ) : (
                    <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-tertiary)' }}>No cards yet</div>
                )}
            </div>

            {/* Card 6 — Total Cashback */}
            <StatCard
                label="Total Cashback Earned"
                value={Math.round(totalCashback)}
                symbol={currencySymbol}
                icon={<LuGift size={18} />}
                accentColor="#D4AF37"
                sub="Across all cards lifetime"
            />
        </div>
    );
}
