"use client";

import { MarketInsights } from "@/lib/api";
import { fmtPriceFull, fmtNum } from "@/lib/formatters";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell,
} from "recharts";

// =============================================================================
// TYPES & CONSTANTS
// =============================================================================

const TYPE_COLORS = ["#C5A065", "#60a5fa", "#a78bfa", "#34d399", "#f87171"];

interface TrrebAreaChartProps {
    areaStats: NonNullable<MarketInsights["area_stats"]>;
    selectedArea: string;
    availableAreas: string[];
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function TrrebAreaChart({ areaStats, selectedArea, availableAreas }: TrrebAreaChartProps) {
    const priceByTypeData =
        areaStats.by_type
            ?.filter((t) => t.avg_price !== null)
            .map((t, i) => ({
                name: t.type,
                price: t.avg_price! / 1000,
                dom: t.dom,
                fill: TYPE_COLORS[i % TYPE_COLORS.length],
            })) || [];

    if (!areaStats.overall) {
        return (
            <div className="bg-[#111620] border border-white/5 rounded-sm p-12 text-center">
                <span className="material-symbols-outlined text-4xl text-[var(--color-cream-muted)] opacity-20 mb-4 block">
                    bar_chart
                </span>
                <p className="text-[var(--color-cream-muted)] text-sm mb-2">
                    {selectedArea
                        ? `No TRREB data available for ${selectedArea}.`
                        : "No TRREB area data available yet."}
                </p>
                <p className="text-[10px] text-[var(--color-cream-muted)] opacity-40">
                    Area data is extracted from TRREB MarketWatch PDFs when available.
                    {availableAreas.length > 0 && (
                        <span className="block mt-1">
                            Available areas: {availableAreas.join(", ")}
                        </span>
                    )}
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Overview KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-[#111620] border border-white/5 rounded-sm p-6">
                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                        Average Sale Price
                    </p>
                    <p className="text-2xl font-serif text-[var(--color-gold)]">
                        {fmtPriceFull(areaStats.overall.avg_price)}
                    </p>
                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                        {areaStats.area} · All Types
                    </p>
                </div>
                <div className="bg-[#111620] border border-white/5 rounded-sm p-6">
                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                        Days on Market
                    </p>
                    <p className="text-2xl font-serif text-[var(--color-cream)]">
                        {fmtNum(areaStats.overall.dom)}
                    </p>
                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                        Average DOM
                    </p>
                </div>
                <div className="bg-[#111620] border border-white/5 rounded-sm p-6">
                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                        Total Sales
                    </p>
                    <p className="text-2xl font-serif text-blue-400">
                        {fmtNum(areaStats.overall.sales)}
                    </p>
                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                        Recent Period
                    </p>
                </div>
                <div className="bg-[#111620] border border-white/5 rounded-sm p-6">
                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                        Active Listings
                    </p>
                    <p className="text-2xl font-serif text-emerald-400">
                        {fmtNum(areaStats.overall.active_listings)}
                    </p>
                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                        On Market
                    </p>
                </div>
            </div>

            {/* Price by property type chart */}
            {priceByTypeData.length > 0 && (
                <div className="bg-[#111620] border border-white/5 rounded-sm p-6">
                    <div className="flex items-center justify-between mb-6">
                        <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60">
                            Average Price by Property Type
                        </p>
                        <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40">
                            {areaStats.area}
                        </p>
                    </div>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={priceByTypeData} barCategoryGap="20%">
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    stroke="rgba(255,255,255,0.05)"
                                    vertical={false}
                                />
                                <XAxis
                                    dataKey="name"
                                    tick={{ fill: "#8a8a94", fontSize: 11 }}
                                    axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fill: "#8a8a94", fontSize: 10 }}
                                    axisLine={false}
                                    tickLine={false}
                                    tickFormatter={(v) => `$${v}K`}
                                />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: "#111620",
                                        border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "2px",
                                        fontSize: "12px",
                                        color: "#F4F1EA",
                                    }}
                                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                    formatter={(value: any) => [
                                        `$${(Number(value) * 1000).toLocaleString()}`,
                                        "Avg Price",
                                    ]}
                                />
                                <Bar dataKey="price" radius={[4, 4, 0, 0]}>
                                    {priceByTypeData.map((entry, idx) => (
                                        <Cell key={idx} fill={entry.fill} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    {/* DOM comparison table */}
                    <div className="mt-6 border-t border-white/5 pt-4">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {areaStats.by_type.map((t, i) => (
                                <div key={t.type} className="flex items-center gap-3">
                                    <div
                                        className="w-2 h-2 rounded-full flex-shrink-0"
                                        style={{
                                            backgroundColor: TYPE_COLORS[i % TYPE_COLORS.length],
                                        }}
                                    />
                                    <div>
                                        <p className="text-[10px] text-[var(--color-cream)]">
                                            {t.type}
                                        </p>
                                        <p className="text-[9px] text-[var(--color-cream-muted)] opacity-50">
                                            {t.dom ? `${t.dom} DOM` : "—"}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
