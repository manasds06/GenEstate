"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import { fetchMarketInsights, MarketInsights } from "@/lib/api";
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
// CONSTANTS
// =============================================================================

const RATE_COLORS = {
    five_year_fixed: "#C5A065",
    variable_rate: "#34d399",
    one_to_three_year_fixed: "#60a5fa",
    overnight_rate: "#a78bfa",
};

const TYPE_COLORS = ["#C5A065", "#60a5fa", "#a78bfa", "#34d399", "#f87171"];

// =============================================================================
// PAGE
// =============================================================================

export default function MarketAnalyticsPage() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    const [data, setData] = useState<MarketInsights | null>(null);
    const [loading, setLoading] = useState(true);
    const [selectedArea, setSelectedArea] = useState<string>("");
    const [error, setError] = useState<string | null>(null);

    // Auth guard
    useEffect(() => {
        if (!authLoading && !user) router.push("/login");
    }, [authLoading, user, router]);

    const loadData = useCallback(
        async (area?: string) => {
            try {
                setLoading(true);
                const result = await fetchMarketInsights(area || undefined);
                setData(result);
                setError(null);

                // Auto-select first area if none selected
                if (
                    !area &&
                    result.available_areas.length > 0 &&
                    !selectedArea
                ) {
                    setSelectedArea(result.available_areas[0]);
                }
            } catch {
                setError("Unable to load market data.");
            } finally {
                setLoading(false);
            }
        },
        [selectedArea]
    );

    // Initial load
    useEffect(() => {
        if (user) loadData();
    }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

    // Reload when area changes
    useEffect(() => {
        if (user && selectedArea) loadData(selectedArea);
    }, [selectedArea, user]); // eslint-disable-line react-hooks/exhaustive-deps

    // Format helpers
    const fmtPrice = (v: number | null | undefined) =>
        v != null ? `$${(v / 1000).toFixed(0)}K` : "—";
    const fmtPriceFull = (v: number | null | undefined) =>
        v != null ? `$${v.toLocaleString()}` : "—";
    const fmtNum = (v: number | null | undefined) => (v != null ? v.toLocaleString() : "—");
    const fmtPct = (v: number | null | undefined) =>
        v != null ? `${v > 0 ? "+" : ""}${v.toFixed(1)}%` : "—";
    const pctColor = (v: number | null | undefined) =>
        v == null ? "text-[var(--color-cream-muted)]"
            : v > 0 ? "text-emerald-400"
                : v < 0 ? "text-red-400"
                    : "text-[var(--color-cream)]";

    // Prepare chart data for rates comparison
    const ratesChartData = data?.rates
        ? [
            { name: "5-Yr Fixed", rate: data.rates.five_year_fixed, fill: RATE_COLORS.five_year_fixed },
            { name: "Variable", rate: data.rates.variable_rate, fill: RATE_COLORS.variable_rate },
            { name: "1-3 Yr Fixed", rate: data.rates.one_to_three_year_fixed, fill: RATE_COLORS.one_to_three_year_fixed },
            { name: "Overnight", rate: data.rates.overnight_rate, fill: RATE_COLORS.overnight_rate },
        ].filter((d) => d.rate !== null)
        : [];

    // Prepare chart data for area price by type
    const priceByTypeData =
        data?.area_stats?.by_type
            ?.filter((t) => t.avg_price !== null)
            .map((t, i) => ({
                name: t.type,
                price: t.avg_price! / 1000,
                dom: t.dom,
                fill: TYPE_COLORS[i % TYPE_COLORS.length],
            })) || [];

    if (authLoading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)]">
                <span className="material-symbols-outlined text-4xl text-[var(--color-gold)] animate-spin">
                    progress_activity
                </span>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen">
            {/* Background */}
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#182136] via-[var(--color-midnight)] to-[var(--color-midnight)] opacity-40" />
            <div className="fixed inset-0 pointer-events-none z-0 mix-blend-overlay opacity-[0.03] bg-grain-overlay" />

            <Navbar variant="app" />

            <main className="max-w-6xl mx-auto px-6 relative z-10 pt-32 pb-20">
                {/* Header */}
                <div className="mb-16">
                    <div className="flex items-center gap-4 mb-4">
                        <span className="h-px w-8 bg-[var(--color-gold)]" />
                        <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                            Market Analytics
                        </span>
                    </div>
                    <h1 className="text-4xl md:text-5xl font-serif font-thin text-[var(--color-cream)]">
                        GTA Market Pulse
                    </h1>
                    <p className="mt-3 text-sm text-[var(--color-cream-muted)] max-w-lg font-light leading-relaxed">
                        Live interest rates and regional market data to help you
                        price homes accurately and write compelling listings.
                    </p>
                </div>

                {/* Error */}
                {error && (
                    <div className="mb-8 bg-red-900/20 border border-red-500/20 rounded-sm px-6 py-4 flex items-center gap-4">
                        <span className="material-symbols-outlined text-red-400">error</span>
                        <p className="text-sm text-red-300">{error}</p>
                    </div>
                )}

                {/* ── Section 1: Interest Rates ──────────────────────── */}
                <section className="mb-16">
                    <div className="flex items-center gap-3 mb-8">
                        <span className="material-symbols-outlined text-[var(--color-gold)]">
                            account_balance
                        </span>
                        <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--color-cream-muted)]">
                            Bank of Canada Rates
                        </h2>
                        {data?.rates?.as_of && (
                            <span className="text-[10px] text-[var(--color-cream-muted)] opacity-40 ml-auto font-mono">
                                As of {data.rates.as_of}
                            </span>
                        )}
                    </div>

                    {loading && !data?.rates ? (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="bg-[#111620] border border-white/5 rounded-sm p-6 animate-pulse">
                                    <div className="h-3 w-20 bg-white/5 rounded mb-4" />
                                    <div className="h-8 w-16 bg-white/5 rounded" />
                                </div>
                            ))}
                        </div>
                    ) : data?.rates ? (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                            {/* Rate KPI cards */}
                            <div className="md:col-span-5 grid grid-cols-2 gap-4">
                                {/* 5-year fixed */}
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-6 group hover:border-[var(--color-gold)]/20 transition-colors">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        5-Year Fixed
                                    </p>
                                    <p className="text-3xl font-serif text-[var(--color-gold)]">
                                        {data.rates.five_year_fixed?.toFixed(2)}
                                        <span className="text-lg ml-0.5">%</span>
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        Uninsured
                                    </p>
                                </div>

                                {/* Variable */}
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-6 group hover:border-emerald-500/20 transition-colors">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        Variable Rate
                                    </p>
                                    <p className="text-3xl font-serif text-emerald-400">
                                        {data.rates.variable_rate?.toFixed(2)}
                                        <span className="text-lg ml-0.5">%</span>
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        Uninsured
                                    </p>
                                </div>

                                {/* 1-3 year */}
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-6 group hover:border-blue-500/20 transition-colors">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        1–3 Year Fixed
                                    </p>
                                    <p className="text-3xl font-serif text-blue-400">
                                        {data.rates.one_to_three_year_fixed?.toFixed(2)}
                                        <span className="text-lg ml-0.5">%</span>
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        Uninsured
                                    </p>
                                </div>

                                {/* Overnight */}
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-6 group hover:border-purple-500/20 transition-colors">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        BoC Overnight
                                    </p>
                                    <p className="text-3xl font-serif text-purple-400">
                                        {data.rates.overnight_rate?.toFixed(2)}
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
                                                formatter={(value: number) => [`${value.toFixed(2)}%`, "Rate"]}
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

                {/* ── Section 2: CREA National ────────────────────────── */}
                {data?.national_stats && (
                    <section className="mb-16">
                        <div className="flex items-center gap-3 mb-8">
                            <span className="material-symbols-outlined text-emerald-400">
                                public
                            </span>
                            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--color-cream-muted)]">
                                CREA National Market
                            </h2>
                            <span className="text-[10px] text-[var(--color-cream-muted)] opacity-40 ml-auto">
                                Canadian Real Estate Association
                            </span>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                            {data.national_stats.avg_price && (
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        National Avg Price
                                    </p>
                                    <p className="text-xl font-serif text-[var(--color-cream)]">
                                        {fmtPriceFull(data.national_stats.avg_price)}
                                    </p>
                                    {data.national_stats.avg_price_yoy_pct !== null && (
                                        <p className={`text-[10px] mt-1 font-mono ${pctColor(data.national_stats.avg_price_yoy_pct)}`}>
                                            {fmtPct(data.national_stats.avg_price_yoy_pct)} YoY
                                        </p>
                                    )}
                                </div>
                            )}
                            {data.national_stats.sales_mom_pct !== null && (
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        Sales MoM
                                    </p>
                                    <p className={`text-xl font-serif ${pctColor(data.national_stats.sales_mom_pct)}`}>
                                        {fmtPct(data.national_stats.sales_mom_pct)}
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        Month-over-Month
                                    </p>
                                </div>
                            )}
                            {data.national_stats.sales_yoy_pct !== null && (
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        Sales YoY
                                    </p>
                                    <p className={`text-xl font-serif ${pctColor(data.national_stats.sales_yoy_pct)}`}>
                                        {fmtPct(data.national_stats.sales_yoy_pct)}
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        Year-over-Year
                                    </p>
                                </div>
                            )}
                            {data.national_stats.hpi_yoy_pct !== null && (
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        MLS® HPI YoY
                                    </p>
                                    <p className={`text-xl font-serif ${pctColor(data.national_stats.hpi_yoy_pct)}`}>
                                        {fmtPct(data.national_stats.hpi_yoy_pct)}
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        Home Price Index
                                    </p>
                                </div>
                            )}
                            {data.national_stats.new_listings_mom_pct !== null && (
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        New Listings MoM
                                    </p>
                                    <p className={`text-xl font-serif ${pctColor(data.national_stats.new_listings_mom_pct)}`}>
                                        {fmtPct(data.national_stats.new_listings_mom_pct)}
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        Supply Change
                                    </p>
                                </div>
                            )}
                            {data.national_stats.months_of_inventory !== null && (
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        Months of Inventory
                                    </p>
                                    <p className="text-xl font-serif text-[var(--color-cream)]">
                                        {data.national_stats.months_of_inventory.toFixed(1)}
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        {data.national_stats.sales_to_new_listings_ratio !== null
                                            ? `S/L Ratio: ${data.national_stats.sales_to_new_listings_ratio.toFixed(1)}%`
                                            : "Market Balance"}
                                    </p>
                                </div>
                            )}
                        </div>
                    </section>
                )}

                {/* ── Section 3: Area Explorer ────────────────────────── */}
                <section>
                    <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-3">
                            <span className="material-symbols-outlined text-purple-400">
                                location_city
                            </span>
                            <h2 className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--color-cream-muted)]">
                                TRREB Area Explorer
                            </h2>
                        </div>

                        {/* Area dropdown */}
                        {data?.available_areas && data.available_areas.length > 0 && (
                            <div className="relative">
                                <select
                                    value={selectedArea}
                                    onChange={(e) => setSelectedArea(e.target.value)}
                                    className="bg-[#111620] border border-white/10 text-[var(--color-cream)] py-2 px-4 pr-10 rounded-sm text-sm focus:border-[var(--color-gold)] focus:ring-0 appearance-none font-sans"
                                >
                                    <option value="">All Areas</option>
                                    {data.available_areas.map((a) => (
                                        <option key={a} value={a}>
                                            {a}
                                        </option>
                                    ))}
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-[var(--color-gold)]">
                                    <span className="material-symbols-outlined text-xs">
                                        expand_more
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    {data?.area_stats && data.area_stats.overall ? (
                        <div className="space-y-6">
                            {/* Overview KPIs */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-6">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        Average Sale Price
                                    </p>
                                    <p className="text-2xl font-serif text-[var(--color-gold)]">
                                        {fmtPriceFull(data.area_stats.overall.avg_price)}
                                    </p>
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                                        {data.area_stats.area} · All Types
                                    </p>
                                </div>
                                <div className="bg-[#111620] border border-white/5 rounded-sm p-6">
                                    <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                        Days on Market
                                    </p>
                                    <p className="text-2xl font-serif text-[var(--color-cream)]">
                                        {fmtNum(data.area_stats.overall.dom)}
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
                                        {fmtNum(data.area_stats.overall.sales)}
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
                                        {fmtNum(data.area_stats.overall.active_listings)}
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
                                            {data.area_stats.area}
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
                                                    formatter={(value: number) => [
                                                        `$${(value * 1000).toLocaleString()}`,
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
                                            {data.area_stats.by_type.map((t, i) => (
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
                    ) : (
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
                                {data?.available_areas && data.available_areas.length > 0 && (
                                    <span className="block mt-1">
                                        Available areas:{" "}
                                        {data.available_areas.join(", ")}
                                    </span>
                                )}
                            </p>
                        </div>
                    )}
                </section>

                {/* Footer note */}
                <div className="mt-16 text-center">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-[var(--color-cream-muted)] opacity-40">
                        Data sources: Bank of Canada Valet API · CREA National Stats · TRREB MarketWatch
                    </p>
                </div>
            </main>
        </div>
    );
}
