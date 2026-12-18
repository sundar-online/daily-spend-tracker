import { LuPlus } from 'react-icons/lu';
import CreditCardItem from './CreditCardItem';
import EmptyState from '../ui/EmptyState';

/**
 * CreditCardList — Responsive grid of all credit cards.
 */
export default function CreditCardList({
    cards,
    currencySymbol = '₹',
    onAddCard,
    onView,
    onEdit,
    onPay,
    onDelete,
}) {
    return (
        <div>
            {/* Section header */}
            <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                marginBottom: 20,
            }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>
                        My Credit Cards
                    </h2>
                    <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-tertiary)' }}>
                        {cards.length} card{cards.length !== 1 ? 's' : ''} active
                    </p>
                </div>
                <button
                    onClick={onAddCard}
                    style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '10px 20px', borderRadius: 12, border: 'none',
                        background: 'var(--primary-gradient)',
                        color: '#FFFFFF', fontSize: 13, fontWeight: 700,
                        cursor: 'pointer', fontFamily: 'inherit',
                        boxShadow: '0 4px 14px rgba(168, 85, 247, 0.35)',
                        transition: 'all 0.2s ease',
                    }}
                >
                    <LuPlus size={16} /> Add Card
                </button>
            </div>

            {/* Card grid */}
            {cards.length === 0 ? (
                <EmptyState
                    icon="💳"
                    title="No credit cards yet"
                    description="Add your first credit card to start tracking outstanding balances, bills, rewards, and utilization."
                    action={
                        <button
                            onClick={onAddCard}
                            style={{
                                display: 'inline-flex', alignItems: 'center', gap: 8,
                                padding: '12px 24px', borderRadius: 12, border: 'none',
                                background: 'var(--primary-gradient)',
                                color: '#FFFFFF', fontSize: 14, fontWeight: 700,
                                cursor: 'pointer', fontFamily: 'inherit',
                                boxShadow: '0 4px 14px rgba(168, 85, 247, 0.35)',
                            }}
                        >
                            <LuPlus size={16} /> Add Your First Card
                        </button>
                    }
                />
            ) : (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                    gap: 24,
                }}>
                    {cards.map(card => (
                        <CreditCardItem
                            key={card.id}
                            card={card}
                            currencySymbol={currencySymbol}
                            onView={() => onView(card)}
                            onEdit={() => onEdit(card)}
                            onPay={() => onPay(card)}
                            onDelete={() => onDelete(card.id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
