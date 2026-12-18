import { useState } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { LuPiggyBank, LuTrash2 } from "react-icons/lu";
import { S, useGlassTooltip } from "../../styles/shared.jsx";
import SectionHeading from "../ui/SectionHeading";
import EmptyState from "../ui/EmptyState";
import CustomDropdown from "../CustomDropdown";
import ProgressBar from "../ui/ProgressBar";

const DIST_STATS_CONFIG = (incomeVal, totalAlloc, remainingCash, saveVal, investVal) => [
    { label: "Total Income", val: incomeVal, color: "var(--primary)" },
    { label: "Planned Allocations", val: totalAlloc, color: totalAlloc > incomeVal ? "var(--danger)" : "var(--primary)" },
    { label: "Remaining Cash", val: remainingCash, color: "var(--success)" },
    { label: "Savings Planned", val: saveVal, color: "var(--success)" },
    { label: "Investments Planned", val: investVal, color: "var(--primary)" }
];

/**
 * MoneyDistView — Monthly Money Distribution planner & visualization.
 */
export default function MoneyDistView({
    currencySymbol, availableBudget,
    actualReceived,
    selectedDistCat, setSelectedDistCat,
    customCatName, setCustomCatName,
    distAmount, setDistAmount,
    distAllocationsList, distPieData,
    onAddAllocation, onRemoveAllocation, onSaveDistribution
}) {
    const glassTooltip = useGlassTooltip();
    const incomeVal = actualReceived > 0 ? actualReceived : (availableBudget || 0);
    const totalAlloc = distAllocationsList.reduce((sum, item) => sum + item.amount, 0);
    const remainingCash = Math.max(0, incomeVal - totalAlloc);
    const saveVal = distAllocationsList.filter(i => i.category === "Savings" || i.category === "Emergency Fund").reduce((s, i) => s + i.amount, 0);
    const investVal = distAllocationsList.filter(i => i.category === "Investment" || i.category === "Gold").reduce((s, i) => s + i.amount, 0);

    const stats = DIST_STATS_CONFIG(incomeVal, totalAlloc, remainingCash, saveVal, investVal);

    const [allocMode, setAllocMode] = useState("Amount"); // "Amount" | "%"
    const [pctInput, setPctInput] = useState("");

    const displayedValue = allocMode === "%"
        ? (distAmount ? pctInput : "")
        : (distAmount ? String(distAmount) : "");

    const handleInputChange = (val) => {
        if (allocMode === "%") {
            setPctInput(val);
            const numVal = Number(val) || 0;
            const calculatedAmount = Math.round(((numVal / 100) * incomeVal) * 100) / 100;
            setDistAmount(val === "" ? "" : String(calculatedAmount));
        } else {
            setDistAmount(val);
        }
    };

    const handleModeChange = (mode) => {
        if (mode === allocMode) return;
        const currentAmount = Number(distAmount) || 0;
        setAllocMode(mode);

        if (mode === "%") {
            if (!currentAmount || incomeVal <= 0) {
                setPctInput("");
            } else {
                const pct = (currentAmount / incomeVal) * 100;
                setPctInput(pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(1));
            }
        }
    };

    const handleAddClick = () => {
        setPctInput("");
        onAddAllocation();
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <SectionHeading icon={<LuPiggyBank size={24} />}>
                Monthly Money Distribution
            </SectionHeading>

            {/* Summary metric cards */}
            <div className="stats-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16 }}>
                {stats.map((s, i) => (
                    <div key={i} style={S.card}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 }}>{s.label}</div>
                        <div style={{ fontSize: 20, fontWeight: 900, color: s.color, fontFamily: "var(--mono-family)" }}>
                            {currencySymbol}{Math.round(s.val).toLocaleString()}
                        </div>
                    </div>
                ))}
            </div>

            {/* Planner workspace */}
            <div className="money-workspace-grid">
                {/* Left: form + table */}
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                    {/* Allocation planner form */}
                    <div style={S.card}>
                        <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Income Allocation Planner</h4>
                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                            <div>
                                <label style={S.label}>Total Income Received This Month (Derived from Logs)</label>
                                <input
                                    type="number"
                                    value={incomeVal}
                                    disabled
                                    placeholder="No income logged yet"
                                    style={{ ...S.input, opacity: 0.7, cursor: "not-allowed" }}
                                />
                                <span style={{ fontSize: 10, color: "var(--text-tertiary)", marginTop: 4, display: "block" }}>
                                    Adjust actual received income in the <strong>Budget &amp; Income</strong> tab.
                                </span>
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                                <div>
                                    <label style={S.label}>Category Type</label>
                                    <CustomDropdown
                                        value={selectedDistCat}
                                        onChange={setSelectedDistCat}
                                        options={["Food", "Savings", "Emergency Fund", "Investment", "Gold", "Travel", "Bills", "Custom"]}
                                    />
                                </div>
                                <div>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                        <label style={{ ...S.label, margin: 0 }}>Planned Value</label>
                                        <div style={{ display: "flex", gap: 4, background: "var(--input-bg)", padding: 2, borderRadius: 6, border: "1px solid var(--card-border)" }}>
                                            {["Amount", "%"].map(mode => (
                                                <button
                                                    key={mode}
                                                    type="button"
                                                    onClick={() => handleModeChange(mode)}
                                                    style={{
                                                        padding: "2px 6px", fontSize: 9, fontWeight: 800,
                                                        borderRadius: 4, border: "none", cursor: "pointer",
                                                        background: allocMode === mode ? "var(--primary)" : "transparent",
                                                        color: allocMode === mode ? "#FFFFFF" : "var(--text-secondary)",
                                                        transition: "all 0.15s ease"
                                                    }}
                                                >
                                                    {mode}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div style={{ position: "relative" }}>
                                        {allocMode === "Amount" && <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 12 }}>{currencySymbol}</span>}
                                        <input
                                            type="number"
                                            value={displayedValue}
                                            onChange={e => handleInputChange(e.target.value)}
                                            placeholder={allocMode === "%" ? "Percentage (e.g. 15)" : `${currencySymbol} Amount`}
                                            style={{ ...S.input, paddingLeft: allocMode === "Amount" ? 22 : 12 }}
                                        />
                                        {allocMode === "%" && <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)", fontSize: 12, fontWeight: 700 }}>%</span>}
                                    </div>
                                    {allocMode === "%" && displayedValue && (
                                        <span style={{ fontSize: 10, color: "var(--text-tertiary)", marginTop: 4, display: "block" }}>
                                            Equals: <strong>{currencySymbol}{Math.round(Number(distAmount) || 0).toLocaleString()}</strong>
                                        </span>
                                    )}
                                </div>
                            </div>
                            {selectedDistCat === "Custom" && (
                                <div>
                                    <label style={S.label}>Custom Category Label</label>
                                    <input type="text" value={customCatName} onChange={e => setCustomCatName(e.target.value)} placeholder="e.g. Rent, Subscriptions" style={S.input} />
                                </div>
                            )}
                            <button type="button" onClick={handleAddClick} className="btn-primary" style={{ ...S.btn, background: "var(--primary-gradient)", color: "#FFFFFF", fontWeight: 700 }}>
                                Add Allocation
                            </button>
                        </div>
                    </div>

                    {/* Allocations table */}
                    <div style={S.card}>
                        <h4 style={{ margin: "0 0 8px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Planning Allocations</h4>

                        <div style={{ marginBottom: 20 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
                                <span style={{ color: "var(--text-secondary)" }}>Allocated: {incomeVal > 0 ? ((totalAlloc / incomeVal) * 100).toFixed(0) : 0}%</span>
                                <span style={{ color: remainingCash > 0 ? "var(--success)" : "var(--text-tertiary)" }}>
                                    {remainingCash > 0 ? `Unallocated: ${currencySymbol}${Math.round(remainingCash).toLocaleString()} (${incomeVal > 0 ? ((remainingCash / incomeVal) * 100).toFixed(0) : 0}%)` : "Fully Allocated!"}
                                </span>
                            </div>
                            <ProgressBar value={incomeVal > 0 ? Math.min(100, (totalAlloc / incomeVal) * 100) : 0} height={6} colorVar={totalAlloc > incomeVal ? "var(--danger)" : "var(--success)"} />
                        </div>

                        {distAllocationsList.length === 0 ? (
                            <div style={{ textAlign: "center", color: "var(--text-tertiary)", padding: "16px 0", fontSize: 13 }}>No allocations planned yet.</div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                {distAllocationsList.map((item, idx) => (
                                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px", background: "var(--input-bg)", border: "1px solid var(--card-border)", borderRadius: 12 }}>
                                        <div style={{ textAlign: "left" }}>
                                            <span style={{ fontSize: 14, fontWeight: 700 }}>{item.customName || item.category}</span>
                                            <span style={{ fontSize: 10, color: "var(--text-tertiary)", marginLeft: 8, background: "var(--card-border)", padding: "2px 6px", borderRadius: 4 }}>
                                                {item.category}
                                            </span>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                                            <div style={{ textAlign: "right" }}>
                                                <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "var(--mono-family)", display: "block" }}>{currencySymbol}{item.amount.toLocaleString()}</span>
                                                <span style={{ fontSize: 10, color: "var(--text-tertiary)" }}>{incomeVal > 0 ? ((item.amount / incomeVal) * 100).toFixed(0) : 0}%</span>
                                            </div>
                                            <button type="button" onClick={() => onRemoveAllocation(idx)} style={{ background: "transparent", border: "none", color: "var(--danger)", cursor: "pointer" }} aria-label="Remove allocation">
                                                <LuTrash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        {distAllocationsList.length > 0 && (
                            <button type="button" onClick={onSaveDistribution} className="btn-primary" style={{ ...S.btn, width: "100%", background: "var(--success-gradient)", color: "#FFFFFF", fontWeight: 700, marginTop: 16 }}>
                                Save Allocation Plan
                            </button>
                        )}
                    </div>
                </div>

                {/* Right: donut chart */}
                <div style={S.card}>
                    <h4 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 800, fontFamily: "var(--heading-family)" }}>Distribution Visualization</h4>
                    <div style={{ width: "100%", height: 260 }}>
                        {distAllocationsList.length === 0 ? (
                            <EmptyState message="Configure plan entries to generate layout." />
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={distPieData}
                                        cx="50%" cy="50%"
                                        innerRadius={60} outerRadius={80}
                                        paddingAngle={3} dataKey="value"
                                    >
                                        {distPieData.map((entry, i) => (
                                            <Cell key={`cell-${i}`} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={glassTooltip}
                                        formatter={(v, name) => {
                                            const pct = incomeVal > 0 ? ((v / incomeVal) * 100).toFixed(0) : 0;
                                            return [`${currencySymbol}${v.toLocaleString()} (${pct}%)`, name];
                                        }}
                                    />
                                    <Legend layout="horizontal" verticalAlign="bottom" align="center" iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 10 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
