"use client";

import { useEffect, useState, useRef } from "react";
import { fetchMarketInsights, fetchMarketAreas, MarketInsights } from "@/lib/api";
import { extractCityFromAddress } from "@/lib/address";
import { fmtRate, fmtPrice, fmtNum, fmtPct, pctColor } from "@/lib/formatters";

// =============================================================================
// COMPONENT
// =============================================================================

interface MarketPulseProps {
    address: string;
}

export default function MarketPulse({ address }: MarketPulseProps) {
    const [data, setData] = useState<MarketInsights | null>(null);
    const [loading, setLoading] = useState(false);
    const [city, setCity] = useState<string | null>(null);
    const [availableAreas, setAvailableAreas] = useState<string[]>([]);
    const [areasLoading, setAreasLoading] = useState(true);
    const debounceRef = useRef<NodeJS.Timeout | null>(null);

    // Eagerly fetch available areas on mount
    useEffect(() => {
        fetchMarketAreas()
            .then((areas) => setAvailableAreas(areas))
            .catch(() => { /* graceful fallback — keep empty */ })
            .finally(() => setAreasLoading(false));
    }, []);

    // Debounced fetch: 800ms after the user stops typing
    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);

        debounceRef.current = setTimeout(() => {
            const extracted = extractCityFromAddress(address);
            setCity(extracted);

            setLoading(true);
            fetchMarketInsights(extracted || undefined)
                .then((res) => setData(res))
                .catch(() => setData(null))
                .finally(() => setLoading(false));
        }, 800);

        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [address]);

    /** Handle clicking a suggested area */
    const handleAreaClick = (area: string) => {
        setCity(area);
        setLoading(true);
        fetchMarketInsights(area)
            .then((res) => setData(res))
            .catch(() => setData(null))
            .finally(() => setLoading(false));
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center gap-3 mb-2">
                <span className="material-symbols-outlined text-[var(--color-gold)] text-lg">
                    monitoring
                </span>
                <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-[var(--color-gold)]">
                    Market Pulse
                </h3>
            </div>

            {city && data?.area_stats && (
                <p className="text-[10px] text-[var(--color-cream-muted)] -mt-2">
                    Showing data for{" "}
                    <span className="text-[var(--color-cream)] font-semibold">
                        {city}
                    </span>
                </p>
            )}

            {loading && (
                <div className="flex items-center justify-center py-8">
                    <span className="material-symbols-outlined text-2xl text-[var(--color-gold)] animate-spin">
                        progress_activity
                    </span>
                </div>
            )}

            {!loading && data && (
                <>
                    {/* BoC Rates */}
                    {data.rates && (
                        <div className="bg-[#111620] border border-white/5 rounded-sm p-4">
                            <div className="flex items-center justify-between mb-3">
                                <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-70">
                                    Bank of Canada Rates
                                </p>
                                <span className="text-[8px] text-[var(--color-cream-muted)] opacity-40 font-mono">
                                    {data.rates.as_of}
                                </span>
                            </div>
                            <div className="space-y-2.5">
                                <div className="flex justify-between items-center">
                                    <span className="text-[11px] text-[var(--color-cream-muted)]">
                                        5-Year Fixed
                                    </span>
                                    <span className="text-sm font-semibold text-[var(--color-gold)] font-mono">
                                        {fmtRate(data.rates.five_year_fixed)}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-[11px] text-[var(--color-cream-muted)]">
                                        Variable
                                    </span>
                                    <span className="text-sm font-semibold text-emerald-400 font-mono">
                                        {fmtRate(data.rates.variable_rate)}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-[11px] text-[var(--color-cream-muted)]">
                                        1–3 Year Fixed
                                    </span>
                                    <span className="text-sm font-semibold text-[var(--color-cream)] font-mono">
                                        {fmtRate(
                                            data.rates.one_to_three_year_fixed
                                        )}
                                    </span>
                                </div>
                                <div className="h-px bg-white/5 my-1" />
                                <div className="flex justify-between items-center">
                                    <span className="text-[11px] text-[var(--color-cream-muted)]">
                                        Overnight Rate
                                    </span>
                                    <span className="text-xs text-[var(--color-cream-muted)] font-mono">
                                        {fmtRate(data.rates.overnight_rate)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* CREA National Stats */}
                    {data.national_stats && (
                        <div className="bg-[#111620] border border-white/5 rounded-sm p-4">
                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-70 mb-3">
                                CREA National
                            </p>
                            <div className="space-y-2.5">
                                {data.national_stats.avg_price != null && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-[11px] text-[var(--color-cream-muted)]">
                                            Avg Price
                                        </span>
                                        <span className="text-sm font-semibold text-[var(--color-cream)] font-mono">
                                            ${(data.national_stats.avg_price / 1000).toFixed(0)}K
                                        </span>
                                    </div>
                                )}
                                {data.national_stats.sales_mom_pct != null && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-[11px] text-[var(--color-cream-muted)]">
                                            Sales MoM
                                        </span>
                                        <span className={`text-sm font-semibold font-mono ${pctColor(data.national_stats.sales_mom_pct)}`}>
                                            {fmtPct(data.national_stats.sales_mom_pct)}
                                        </span>
                                    </div>
                                )}
                                {data.national_stats.months_of_inventory != null && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-[11px] text-[var(--color-cream-muted)]">
                                            Inventory
                                        </span>
                                        <span className="text-sm font-semibold text-[var(--color-cream)] font-mono">
                                            {data.national_stats.months_of_inventory.toFixed(1)} mo
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Area Stats */}
                    {data.area_stats && data.area_stats.overall && (
                        <div className="bg-[#111620] border border-white/5 rounded-sm p-4">
                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-70 mb-3">
                                {data.area_stats.area} Market
                            </p>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <p className="text-[8px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-50 mb-0.5">
                                        Avg Price
                                    </p>
                                    <p className="text-lg font-serif text-[var(--color-gold)]">
                                        {fmtPrice(
                                            data.area_stats.overall.avg_price
                                        )}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[8px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-50 mb-0.5">
                                        Days on Market
                                    </p>
                                    <p className="text-lg font-serif text-[var(--color-cream)]">
                                        {fmtNum(data.area_stats.overall.dom)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[8px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-50 mb-0.5">
                                        Active Listings
                                    </p>
                                    <p className="text-sm text-[var(--color-cream)]">
                                        {fmtNum(
                                            data.area_stats.overall
                                                .active_listings
                                        )}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[8px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-50 mb-0.5">
                                        Recent Sales
                                    </p>
                                    <p className="text-sm text-[var(--color-cream)]">
                                        {fmtNum(data.area_stats.overall.sales)}
                                    </p>
                                </div>
                            </div>

                            {/* By-type breakdown */}
                            {data.area_stats.by_type &&
                                data.area_stats.by_type.length > 0 && (
                                    <>
                                        <div className="h-px bg-white/5 my-3" />
                                        <p className="text-[8px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-50 mb-2">
                                            By Property Type
                                        </p>
                                        <div className="space-y-1.5">
                                            {data.area_stats.by_type.map(
                                                (t) => (
                                                    <div
                                                        key={t.type}
                                                        className="flex justify-between items-center text-[11px]"
                                                    >
                                                        <span className="text-[var(--color-cream-muted)]">
                                                            {t.type}
                                                        </span>
                                                        <span className="text-[var(--color-cream)] font-mono">
                                                            {fmtPrice(
                                                                t.avg_price
                                                            )}
                                                        </span>
                                                    </div>
                                                )
                                            )}
                                        </div>
                                    </>
                                )}
                        </div>
                    )}

                    {/* No area data fallback — show available areas from API */}
                    {!data.area_stats && city && availableAreas.length > 0 && (
                        <div className="bg-[#111620] border border-white/5 rounded-sm p-4">
                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-70 mb-2">
                                Area Stats
                            </p>
                            <p className="text-[11px] text-[var(--color-cream-muted)] italic">
                                No TRREB data available for {city} yet.
                            </p>
                            {availableAreas.length > 0 && (
                                <div className="mt-2">
                                    <p className="text-[9px] text-[var(--color-cream-muted)] opacity-60 mb-1.5">
                                        Available areas:
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {availableAreas.map((a) => (
                                            <button
                                                key={a}
                                                onClick={() => handleAreaClick(a)}
                                                className="text-[10px] px-2 py-0.5 rounded border border-white/10 text-[var(--color-cream-muted)] hover:text-[var(--color-gold)] hover:border-[var(--color-gold)]/30 transition-colors"
                                            >
                                                {a}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* Empty / idle state — show available areas if loaded */}
            {!loading && !data && (
                <div className="bg-[#111620] border border-white/5 rounded-sm p-4">
                    <p className="text-[11px] text-[var(--color-cream-muted)] italic text-center py-2">
                        Market data is unavailable right now
                    </p>
                    {!areasLoading && availableAreas.length > 0 && (
                        <div className="mt-3 border-t border-white/5 pt-3">
                            <p className="text-[9px] text-[var(--color-cream-muted)] opacity-60 mb-1.5">
                                Or explore an area:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {availableAreas.map((a) => (
                                    <button
                                        key={a}
                                        onClick={() => handleAreaClick(a)}
                                        className="text-[10px] px-2 py-0.5 rounded border border-white/10 text-[var(--color-cream-muted)] hover:text-[var(--color-gold)] hover:border-[var(--color-gold)]/30 transition-colors"
                                    >
                                        {a}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
