import { useState, useRef, useCallback } from "react";
import { useThemeTooltip } from "../../../styles/shared.jsx";
import {
    AreaChart, Area, PieChart, Pie, Cell, Sector,
    XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid
} from "recharts";
import { LuChartLine, LuChartPie } from "react-icons/lu";
import ChartCard from "../../ui/ChartCard";
import EmptyState from "../../ui/EmptyState";

const C = {
    primary: "var(--primary)",
    purple: "var(--primary)",
    indigo: "var(--primary)",
    income: "var(--fin-income)",
    expense: "var(--fin-expense)",
    savings: "var(--fin-savings)",
    slate: "var(--text-tertiary)",
};

// ── Area Chart Tooltip ────────────────────────────────────────────────────────
function AreaTooltip({ active, payload, label, currencySymbol }) {
    const { tooltipStyle } = useThemeTooltip();
    if (!active || !payload?.length) return null;
    const data = payload[0].payload;
    const dateStr = data.date
        ? new Date(data.date + "T00:00:00").toLocaleDateString("en-IN", {
            day: "numeric", month: "short", year: "numeric"
        })
        : `Day ${label}`;
    return (
        <div style={tooltipStyle}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <LuChartLine size={14} style={{ color: "#A855F7" }} />
                <span style={{ fontWeight: 700 }}>{dateStr}</span>
            </div>
            <div style={{ fontFamily: "var(--mono-family)", fontWeight: 800, fontSize: 16 }}>
                {currencySymbol}{payload[0].value.toLocaleString()}
            </div>
            <div style={{ fontSize: 11, opacity: 0.65, marginTop: 2 }}>Cumulative spend</div>
        </div>
    );
}

// Custom Premium Active Dot with glow effect
const CustomActiveDot = (props) => {
    const { cx, cy } = props;
    return (
        <g>
            <circle cx={cx} cy={cy} r={9} fill="rgba(168, 85, 247, 0.18)" />
            <circle cx={cx} cy={cy} r={4.5} fill="#A855F7" stroke="#FFFFFF" strokeWidth={1.5} />
        </g>
    );
};

// ── External Pie Tooltip rendered outside the SVG ────────────────────────────
function ExternalPieTooltip({ tooltip, currencySymbol, pieTotal }) {
    const { tooltipStyle } = useThemeTooltip();
    if (!tooltip) return null;
    const { x, y, name, value, color } = tooltip;
    const pct = pieTotal > 0 ? ((value / pieTotal) * 100).toFixed(1) : 0;
    return (
        <div
            style={{
                ...tooltipStyle,
                position: "absolute",
                left: x,
                top: y,
                transform: "translate(-50%, -110%)",
                zIndex: 100,
                transition: "opacity 0.15s ease",
                minWidth: 140,
            }}
        >
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block", flexShrink: 0 }} />
                <span style={{ fontWeight: 700, fontSize: 13 }}>{name}</span>
            </div>
            <div style={{ fontFamily: "var(--mono-family)", fontWeight: 800, fontSize: 16 }}>
                {currencySymbol}{value.toLocaleString()}
            </div>
            <div style={{ fontSize: 11, opacity: 0.65, marginTop: 2 }}>{pct}% of spending</div>
        </div>
    );
}

export default function SpendingCharts({
    currencySymbol,
    dailyTrendData = [],
    categoryPieData = [],
    totalSpent,
    avgDailySpend
}) {
    const [pieTooltip, setPieTooltip] = useState(null);
    const [activePieIndex, setActivePieIndex] = useState(-1);
    const pieContainerRef = useRef(null);

    // Category pie total
    const pieTotal = categoryPieData.reduce((s, c) => s + c.value, 0);

    const handlePieEnter = useCallback((data, index, event) => {
        setActivePieIndex(index);
        if (!pieContainerRef.current || !event) return;

        const containerRect = pieContainerRef.current.getBoundingClientRect();
        const clientX = event.clientX ?? event.nativeEvent?.clientX;
        const clientY = event.clientY ?? event.nativeEvent?.clientY;

        if (clientX === undefined) return;

        setPieTooltip({
            x: clientX - containerRect.left,
            y: clientY - containerRect.top - 12,
            name: data.name,
            value: data.value,
            color: data.color,
        });
    }, []);

    const handlePieLeave = useCallback(() => {
        setActivePieIndex(-1);
        setPieTooltip(null);
    }, []);

    return (
        <>
            {/* Column 2: Monthly Spending Trend (Spline Area) */}
            <ChartCard
                title="Monthly Spending Trend"
                icon={<LuChartLine size={15} />}
                height={280}
                action={
                    <select style={{
                        padding: "4px 8px",
                        fontSize: 11,
                        fontWeight: 700,
                        borderRadius: 8,
                        border: "1px solid var(--card-border)",
                        background: "var(--input-bg)",
                        color: "var(--text-secondary)",
                        cursor: "pointer",
                        outline: "none"
                    }}>
                        <option>This Month</option>
                    </select>
                }
            >
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dailyTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={C.indigo} stopOpacity={0.18} />
                                <stop offset="100%" stopColor={C.indigo} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--card-border)" />
                        <XAxis
                            dataKey="day" stroke="var(--text-tertiary)" fontSize={10}
                            axisLine={false} tickLine={false}
                            tick={{ fill: "var(--text-tertiary)" }}
                        />
                        <YAxis
                            stroke="var(--text-tertiary)" fontSize={10}
                            axisLine={false} tickLine={false}
                            tick={{ fill: "var(--text-tertiary)" }}
                        />
                        <Tooltip
                            content={<AreaTooltip currencySymbol={currencySymbol} />}
                            cursor={{ stroke: C.indigo, strokeWidth: 1.5, strokeDasharray: "4 3", strokeOpacity: 0.6 }}
                            position={{ y: 0 }}
                            allowEscapeViewBox={{ x: false, y: false }}
                            offset={16}
                            wrapperStyle={{ zIndex: 10, pointerEvents: "none" }}
                        />
                        {avgDailySpend > 0 && (
                            <ReferenceLine
                                y={totalSpent / 2}
                                stroke={C.purple} strokeDasharray="4 3"
                                strokeOpacity={0.4}
                                label={{ value: "Avg", fill: C.purple, fontSize: 9, fontWeight: 700 }}
                            />
                        )}
                        <Area
                            type="monotone" dataKey="total"
                            stroke={C.purple} strokeWidth={2.5}
                            fillOpacity={1} fill="url(#areaGrad)"
                            dot={false} activeDot={<CustomActiveDot />}
                            animationDuration={250}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </ChartCard>

            {/* Column 3: Category Breakdown (Segmented Donut) — external tooltip */}
            <ChartCard
                title="Category Breakdown"
                icon={<LuChartPie size={15} />}
                height={280}
            >
                {categoryPieData.length === 0 ? (
                    <EmptyState message="No expense data for this month." />
                ) : (
                    <div
                        ref={pieContainerRef}
                        style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", width: "100%", position: "relative" }}
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <defs>
                                    <filter id="pieGlow" x="-25%" y="-25%" width="150%" height="150%">
                                        <feGaussianBlur stdDeviation="3" result="blur" />
                                        <feComposite in="SourceGraphic" in2="blur" operator="over" />
                                    </filter>
                                </defs>
                                <Pie
                                    activeIndex={activePieIndex}
                                    activeShape={(props) => (
                                        <Sector
                                            {...props}
                                            innerRadius={props.innerRadius}
                                            outerRadius={props.outerRadius + 5}
                                            cornerRadius={8}
                                            stroke="none"
                                            filter="url(#pieGlow)"
                                        />
                                    )}
                                    onMouseEnter={handlePieEnter}
                                    onMouseLeave={handlePieLeave}
                                    data={categoryPieData}
                                    cx="50%" cy="50%"
                                    innerRadius={55} outerRadius={80}
                                    paddingAngle={8} dataKey="value"
                                    cornerRadius={8}
                                    animationBegin={0} animationDuration={250}
                                >
                                    {categoryPieData.map((entry, i) => (
                                        <Cell
                                            key={`cell-${i}`}
                                            fill={entry.color}
                                        />
                                    ))}
                                </Pie>
                            </PieChart>
                        </ResponsiveContainer>

                        {/* External Tooltip positioning */}
                        {pieTooltip && (
                            <ExternalPieTooltip
                                tooltip={pieTooltip}
                                currencySymbol={currencySymbol}
                                pieTotal={pieTotal}
                            />
                        )}
                    </div>
                )}
            </ChartCard>
        </>
    );
}
