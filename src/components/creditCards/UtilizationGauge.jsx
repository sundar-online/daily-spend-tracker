/**
 * UtilizationGauge — SVG semi-circle arc gauge for credit utilization.
 *
 * Zones:
 *   0–30%   Excellent  #22C55E
 *  31–50%   Good       #85BB65
 *  51–75%   Medium     #F97316
 *   >75%    High Risk  #EF4444
 */

const ZONES = [
    { max: 30,  label: 'Excellent',  color: '#10B981' },
    { max: 50,  label: 'Good',       color: '#0D9488' },
    { max: 75,  label: 'Medium',     color: '#F59E0B' },
    { max: 100, label: 'High Risk',  color: '#EF4444' },
];

function getZone(pct) {
    return ZONES.find(z => pct <= z.max) || ZONES[ZONES.length - 1];
}

export default function UtilizationGauge({ utilization = 0, size = 180 }) {
    const pct    = Math.min(100, Math.max(0, utilization));
    const zone   = getZone(pct);

    // SVG arc math for a semi-circle (180°)
    const cx    = size / 2;
    const cy    = size / 2 + size * 0.05;          // slight vertical offset
    const r     = size * 0.38;
    const stroke = size * 0.09;

    // Arc length for full semi-circle
    const circumference = Math.PI * r;              // half circumference
    // How much of the arc to fill
    const filled        = (pct / 100) * circumference;

    // We use a full-circle path rotated -180° so it starts at left
    // Then use strokeDasharray to show only the top half
    const fullCircum = 2 * Math.PI * r;

    return (
        <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 0,
        }}>
            <svg
                width={size}
                height={size * 0.6}
                viewBox={`0 0 ${size} ${size * 0.6}`}
                style={{ overflow: 'visible' }}
            >
                {/* Track (grey background arc) */}
                <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke="var(--card-border)"
                    strokeWidth={stroke}
                    strokeDasharray={`${circumference} ${fullCircum}`}
                    strokeDashoffset={0}
                    strokeLinecap="round"
                    transform={`rotate(-180 ${cx} ${cy})`}
                />
                {/* Filled arc */}
                <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke={zone.color}
                    strokeWidth={stroke}
                    strokeDasharray={`${filled} ${fullCircum - filled}`}
                    strokeDashoffset={0}
                    strokeLinecap="round"
                    transform={`rotate(-180 ${cx} ${cy})`}
                    style={{ transition: 'stroke-dasharray 0.6s cubic-bezier(.4,0,.2,1), stroke 0.3s ease' }}
                />
            </svg>

            {/* Center label */}
            <div style={{ marginTop: -size * 0.06, textAlign: 'center' }}>
                <div style={{
                    fontSize: size * 0.18,
                    fontWeight: 900,
                    color: zone.color,
                    fontFamily: 'var(--mono-family)',
                    lineHeight: 1,
                    transition: 'color 0.3s ease',
                }}>
                    {pct}%
                </div>
                <div style={{
                    fontSize: size * 0.085,
                    fontWeight: 700,
                    color: zone.color,
                    marginTop: 4,
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                    opacity: 0.85,
                }}>
                    {zone.label}
                </div>
            </div>
        </div>
    );
}
