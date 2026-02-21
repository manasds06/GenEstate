"use client";

import { MarketInsights } from "@/lib/api";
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

const RATE_COLORS: Record<string, string> = {
    five_year_fixed: "#C5A065",
    variable_rate: "#34d399",
    one_to_three_year_fixed: "#60a5fa",
    overnight_rate: "#a78bfa",
};

interface RatesCardProps {
    rates: MarketInsights["rates"];
    loading: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function RatesCard({ rates, loading }: RatesCardProps) {
    const ratesChartData = rates
        ? [
            { name: "5-Yr Fixed", rate: rates.five_year_fixed, fill: RATE_COLORS.five_year_fixed },
            { name: "Variable", rate: rates.variable_rate, fill: RATE_COLORS.variable_rate },
            { name: "1-3 Yr Fixed", rate: rates.one_to_three_year_fixed, fill: RATE_COLORS.one_to_three_year_fixed },
            { name: "Overnight", rate: rates.overnight_rate, fill: RATE_COLORS.overnight_rate },
        ].filter((d) => d.rate !== null)
        : [];

    return (
        <section className="mb-16">
            <div className="flex items-center gap-3 mb-8">
                <span className="material-symbols-outlined text-[var(--color-gold)]">
                    account_balance
                </span>
                <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--color-cream-muted)]">
                    Bank of Canada Rates
                </h2>
                {rates?.as_of && (
                    <span className="text-[10px] text-[var(--color-cream-muted)] opacity-40 ml-auto font-mono">
                        As of {rates.as_of}
                    </span>
                )}
            </div>

            {loading && !rates ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="bg-[#111620] border border-white/5 rounded-sm p-6 animate-pulse">
                            <div className="h-3 w-20 bg-white/5 rounded mb-4" />
                            <div className="h-8 w-16 bg-white/5 rounded" />
                        </div>
                    ))}
                </div>
            ) : rates ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    {/* Rate KPI cards */}
                    <div className="md:col-span-5 grid grid-cols-2 gap-4">
                        <div className="bg-[#111620] border border-white/5 rounded-sm p-6 group hover:border-[var(--color-gold)]/20 transition-colors">
                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                5-Year Fixed
                            </p>
                            <p className="text-3xl font-serif text-[var(--color-gold)]">
                                {rates.five_year_fixed?.toFixed(2)}
                                <span className="text-lg ml-0.5">%</span>
                            </p>
                            <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                Uninsured
                            </p>
                        </div>

                        <div className="bg-[#111620] border border-white/5 rounded-sm p-6 group hover:border-emerald-500/20 transition-colors">
                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                Variable Rate
                            </p>
                            <p className="text-3xl font-serif text-emerald-400">
                                {rates.variable_rate?.toFixed(2)}
                                <span className="text-lg ml-0.5">%</span>
                            </p>
                            <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                Uninsured
                            </p>
                        </div>

                        <div className="bg-[#111620] border border-white/5 rounded-sm p-6 group hover:border-blue-500/20 transition-colors">
                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                1–3 Year Fixed
                            </p>
                            <p className="text-3xl font-serif text-blue-400">
                                {rates.one_to_three_year_fixed?.toFixed(2)}
                                <span className="text-lg ml-0.5">%</span>
                            </p>
                            <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                Uninsured
                            </p>
                        </div>

                        <div className="bg-[#111620] border border-white/5 rounded-sm p-6 group hover:border-purple-500/20 transition-colors">
                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                BoC Overnight
                            </p>
                            <p className="text-3xl font-serif text-purple-400">
                                {rates.overnight_rate?.toFixed(2)}
                                <span className="text-lg ml-0.5">%</span>
                            </p>
                            <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                Policy Rate
                            </p>
                        </div>
                    </div>

                    {/* Rates bar chart */}
                    <div className="md:col-span-7 bg-[#111620] border border-white/5 rounded-sm p-6">
                        <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-4">
                            Rate Comparison
                        </p>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={ratesChartData} barCategoryGap="25%" barGap={4}>
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke="rgba(255,255,255,0.05)"
                                        vertical={false}
                                    />
                                    <XAxis
                                        dataKey="name"
                                        tick={{ fill: "#8a8a94", fontSize: 10 }}
                                        axisLine={{ stroke: "rgba(255,255,255,0.08)" }}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fill: "#8a8a94", fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                        domain={[0, "auto"]}
                                        tickFormatter={(v) => `${v}%`}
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
                                        formatter={(value: any) => [`${Number(value).toFixed(2)}%`, "Rate"]}
                                    />
                                    <Bar dataKey="rate" radius={[4, 4, 0, 0]}>
                                        {ratesChartData.map((entry, idx) => (
                                            <Cell key={idx} fill={entry.fill} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="bg-[#111620] border border-white/5 rounded-sm p-8 text-center">
                    <p className="text-[var(--color-cream-muted)] italic text-sm">
                        No rate data available yet. Trigger a data refresh from the admin panel.
                    </p>
                </div>
            )}
        </section>
    );
}
