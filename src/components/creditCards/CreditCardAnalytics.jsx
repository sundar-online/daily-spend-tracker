import { useMemo } from 'react';
import {
    BarChart, Bar, LineChart, Line,
    XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Legend,
} from 'recharts';
import { useThemeTooltip } from '../../styles/shared.jsx';

const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/**
 * CreditCardAnalytics — Monthly spending, utilization trend, and cashback charts.
 */
export default function CreditCardAnalytics({ cards, cardBills, cardTransactions }) {
    const { tooltipStyle } = useThemeTooltip();

    // ── Monthly spend per card (last 6 months) ─────────────
    const monthlyData = useMemo(() => {
        const today = new Date();
        const months = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
            months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
        }

        return months.map(mKey => {
            const entry = { month: MONTHS_SHORT[parseInt(mKey.split('-')[1]) - 1] };
            let total = 0;
            cards.forEach(card => {
                const txns = (cardTransactions[card.id] || []).filter(t => t.billMonth === mKey);
                const spend = txns.reduce((s, t) => s + (t.amount || 0), 0);
                entry[card.cardName || card.id] = Math.round(spend);
                total += spend;
            });
            entry.total = Math.round(total);
            return entry;
        });
    }, [cards, cardTransactions]);

    // ── Utilization trend (last 6 months) from bills ───────
    const utilizationData = useMemo(() => {
        const today = new Date();
        const months = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
            months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
        }
        return months.map(mKey => {
            let totalSpend = 0;
            let totalLimit = cards.reduce((s, c) => s + (c.creditLimit || 0), 0);
            cards.forEach(card => {
                const bills = cardBills[card.id] || [];
                const bill  = bills.find(b => b.billMonth === mKey);
                if (bill) totalSpend += bill.totalSpend || 0;
            });
            const utilization = totalLimit > 0 ? Math.round((totalSpend / totalLimit) * 100) : 0;
            return { month: MONTHS_SHORT[parseInt(mKey.split('-')[1]) - 1], utilization };
        });
    }, [cards, cardBills]);

    // ── Cashback trend ──────────────────────────────────────
    const cashbackData = useMemo(() => {
        const today = new Date();
        const months = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
            months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
        }
        return months.map(mKey => {
            let cashback = 0;
            cards.forEach(card => {
                const txns = (cardTransactions[card.id] || []).filter(t => t.billMonth === mKey);
                cashback += txns.reduce((s, t) => s + (t.cashbackEarned || 0), 0);
            });
            return { month: MONTHS_SHORT[parseInt(mKey.split('-')[1]) - 1], cashback: parseFloat(cashback.toFixed(2)) };
        });
    }, [cards, cardTransactions]);

    const CARD_COLORS = ['#A855F7','#22C55E','#F97316','#EC4899','#D946EF','#D4AF37'];

    const chartCommonProps = {
        margin: { top: 8, right: 8, bottom: 0, left: 0 },
    };

    if (cards.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-tertiary)', fontSize: 13 }}>
                Add cards and log expenses to see analytics.
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Monthly Spending */}
            <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 20, backdropFilter: 'blur(20px)' }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 16 }}>
                    Monthly Card Spending (Last 6 Months)
                </div>
                <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={monthlyData} {...chartCommonProps}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                        <Tooltip contentStyle={tooltipStyle} formatter={v => [`₹${Number(v).toLocaleString()}`, '']} />
                        {cards.slice(0, 6).map((card, i) => (
                            <Bar key={card.id} dataKey={card.cardName || card.id} stackId="a" fill={CARD_COLORS[i % CARD_COLORS.length]} radius={i === cards.length - 1 ? [4,4,0,0] : [0,0,0,0]} />
                        ))}
                    </BarChart>
                </ResponsiveContainer>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
                {/* Utilization Trend */}
                <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 20, backdropFilter: 'blur(20px)' }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 16 }}>
                        Utilization Trend
                    </div>
                    <ResponsiveContainer width="100%" height={160}>
                        <LineChart data={utilizationData} {...chartCommonProps}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
                            <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'var(--text-tertiary)' }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fontSize: 10, fill: 'var(--text-tertiary)' }} axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} domain={[0, 100]} />
                            <Tooltip contentStyle={tooltipStyle} formatter={v => [`${v}%`, 'Utilization']} />
                            <Line type="monotone" dataKey="utilization" stroke="#F97316" strokeWidth={2.5} dot={{ r: 4, fill: '#F97316' }} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                {/* Cashback Trend */}
                <div style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: 18, padding: 20, backdropFilter: 'blur(20px)' }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 16 }}>
                        Cashback Earned
                    </div>
                    <ResponsiveContainer width="100%" height={160}>
                        <BarChart data={cashbackData} {...chartCommonProps}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--card-border)" />
                            <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'var(--text-tertiary)' }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fontSize: 10, fill: 'var(--text-tertiary)' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${v}`} />
                            <Tooltip contentStyle={tooltipStyle} formatter={v => [`₹${v}`, 'Cashback']} />
                            <Bar dataKey="cashback" fill="#D4AF37" radius={[6,6,0,0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
