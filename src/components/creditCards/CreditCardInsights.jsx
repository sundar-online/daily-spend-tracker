import { LuLightbulb, LuCircleAlert, LuCircleCheck, LuClock, LuTrendingUp } from 'react-icons/lu';

function InsightBanner({ type, message }) {
    const CONFIG = {
        success: { icon: <LuCircleCheck size={16} />, bg: 'rgba(34,197,94,0.1)',    border: 'rgba(34,197,94,0.25)',    color: '#22C55E' },
        warning: { icon: <LuCircleAlert size={16} />, bg: 'rgba(249,115,22,0.1)',   border: 'rgba(249,115,22,0.25)',   color: '#F97316' },
        danger:  { icon: <LuCircleAlert size={16} />, bg: 'rgba(239,68,68,0.1)',    border: 'rgba(239,68,68,0.25)',    color: '#EF4444' },
        info:    { icon: <LuLightbulb size={16} />,   bg: 'rgba(168,85,247,0.1)',   border: 'rgba(168,85,247,0.25)',   color: 'var(--primary)' },
        clock:   { icon: <LuClock size={16} />,       bg: 'rgba(212,175,55,0.1)',   border: 'rgba(212,175,55,0.25)',   color: '#D4AF37' },
    };
    const cfg = CONFIG[type] || CONFIG.info;
    return (
        <div style={{
            display: 'flex', alignItems: 'flex-start', gap: 10,
            padding: '12px 16px', borderRadius: 12,
            background: cfg.bg, border: `1px solid ${cfg.border}`,
        }}>
            <span style={{ color: cfg.color, marginTop: 1, flexShrink: 0 }}>{cfg.icon}</span>
            <span style={{ fontSize: 13, color: 'var(--text-primary)', fontWeight: 500, lineHeight: 1.5 }}>
                {message}
            </span>
        </div>
    );
}

/**
 * CreditCardInsights — Auto-generated smart insights and reminders.
 * Can be used for a single card (card prop) or all cards (cards array).
 */
export default function CreditCardInsights({ cards = [], card = null, cardBills = {}, currencySymbol = '₹' }) {
    const targetCards = card ? [card] : cards;
    const insights    = [];

    const today = new Date();

    targetCards.forEach(c => {
        const outstanding  = c.outstandingBalance || 0;
        const limit        = c.creditLimit || 1;
        const utilization  = Math.round((outstanding / limit) * 100);
        const interestRate = c.interestRate || 36;
        const monthlyInterest = Math.round((outstanding * (interestRate / 100)) / 12);

        // Utilization insights
        if (utilization <= 30) {
            insights.push({
                type: 'success',
                message: `${c.bankName} — ${c.cardName}: Utilization is ${utilization}%. Excellent! Keeping it below 30% helps your credit score.`,
            });
        } else if (utilization <= 50) {
            insights.push({
                type: 'info',
                message: `${c.bankName} — ${c.cardName}: Utilization at ${utilization}%. Good, but consider a payment to keep it below 30%.`,
            });
        } else if (utilization <= 75) {
            insights.push({
                type: 'warning',
                message: `${c.bankName} — ${c.cardName}: Utilization at ${utilization}%. Medium risk. Pay ₹${(outstanding - limit * 0.3).toLocaleString()} to reach the safe zone.`,
            });
        } else if (utilization > 75) {
            insights.push({
                type: 'danger',
                message: `${c.bankName} — ${c.cardName}: High utilization at ${utilization}%! This impacts your credit score. Pay down outstanding immediately.`,
            });
        }

        // Due date insights
        if (c.dueDate) {
            const dueDay = c.dueDate;
            let dueDate = new Date(today.getFullYear(), today.getMonth(), dueDay);
            if (dueDate <= today) dueDate = new Date(today.getFullYear(), today.getMonth() + 1, dueDay);
            const daysLeft = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));

            if (daysLeft <= 3 && outstanding > 0) {
                insights.push({
                    type: 'danger',
                    message: `${c.bankName} — ${c.cardName}: Payment due in ${daysLeft} day${daysLeft === 1 ? '' : 's'}! Pay ₹${outstanding.toLocaleString()} now to avoid ₹${monthlyInterest.toLocaleString()} in interest charges.`,
                });
            } else if (daysLeft <= 7 && outstanding > 0) {
                insights.push({
                    type: 'warning',
                    message: `${c.bankName} — ${c.cardName}: Payment due in ${daysLeft} days. Outstanding: ${currencySymbol}${outstanding.toLocaleString()}.`,
                });
            }
        }

        // Annual fee reminder (simple heuristic: if annualFee > 0)
        if (c.annualFee > 0) {
            insights.push({
                type: 'clock',
                message: `${c.bankName} — ${c.cardName}: Annual fee of ${currencySymbol}${c.annualFee.toLocaleString()} is applicable. Check if benefits outweigh the fee.`,
            });
        }

        // Full payment achievement (look at recent bills)
        const bills = cardBills[c.id] || [];
        const lastPaidBill = bills.find(b => b.paymentStatus === 'paid');
        if (lastPaidBill) {
            const interestSaved = Math.round((lastPaidBill.totalSpend || 0) * (interestRate / 100) / 12);
            if (interestSaved > 0) {
                insights.push({
                    type: 'success',
                    message: `${c.bankName} — ${c.cardName}: You paid the full bill in ${lastPaidBill.billMonth}! You saved ${currencySymbol}${interestSaved.toLocaleString()} in interest.`,
                });
            }
        }
    });

    if (insights.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-tertiary)', fontSize: 13 }}>
                <LuLightbulb size={24} style={{ display: 'block', margin: '0 auto 8px', opacity: 0.4 }} />
                No insights yet. Add cards and transactions to see smart recommendations.
            </div>
        );
    }

    return (
        <div>
            <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <LuTrendingUp size={18} style={{ color: 'var(--primary)' }} />
                Smart Insights
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {insights.slice(0, 6).map((insight, i) => (
                    <InsightBanner key={i} type={insight.type} message={insight.message} />
                ))}
            </div>
        </div>
    );
}
