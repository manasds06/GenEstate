"use client";

import { MarketInsights } from "@/lib/api";
import { fmtPriceFull, fmtPct, pctColor } from "@/lib/formatters";

// =============================================================================
// TYPES
// =============================================================================

interface CreaStatsProps {
    stats: NonNullable<MarketInsights["national_stats"]>;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function CreaStats({ stats }: CreaStatsProps) {
    return (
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
                {stats.avg_price != null && (
                    <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                        <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                            National Avg Price
                        </p>
                        <p className="text-xl font-serif text-[var(--color-cream)]">
                            {fmtPriceFull(stats.avg_price)}
                        </p>
                        {stats.avg_price_yoy_pct != null && (
                            <p className={`text-[10px] mt-1 font-mono ${pctColor(stats.avg_price_yoy_pct)}`}>
                                {fmtPct(stats.avg_price_yoy_pct)} YoY
                            </p>
                        )}
                    </div>
                )}
                {stats.sales_mom_pct != null && (
                    <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                        <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                            Sales MoM
                        </p>
                        <p className={`text-xl font-serif ${pctColor(stats.sales_mom_pct)}`}>
                            {fmtPct(stats.sales_mom_pct)}
                        </p>
                        <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                            Month-over-Month
                        </p>
                    </div>
                )}
                {stats.sales_yoy_pct != null && (
                    <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                        <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                            Sales YoY
                        </p>
                        <p className={`text-xl font-serif ${pctColor(stats.sales_yoy_pct)}`}>
                            {fmtPct(stats.sales_yoy_pct)}
                        </p>
                        <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                            Year-over-Year
                        </p>
                    </div>
                )}
                {stats.hpi_yoy_pct != null && (
                    <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                        <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                            MLS® HPI YoY
                        </p>
                        <p className={`text-xl font-serif ${pctColor(stats.hpi_yoy_pct)}`}>
                            {fmtPct(stats.hpi_yoy_pct)}
                        </p>
                        <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                            Home Price Index
                        </p>
                    </div>
                )}
                {stats.new_listings_mom_pct != null && (
                    <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                        <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                            New Listings MoM
                        </p>
                        <p className={`text-xl font-serif ${pctColor(stats.new_listings_mom_pct)}`}>
                            {fmtPct(stats.new_listings_mom_pct)}
                        </p>
                        <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                            Supply Change
                        </p>
                    </div>
                )}
                {stats.months_of_inventory != null && (
                    <div className="bg-[#111620] border border-white/5 rounded-sm p-5">
                        <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                            Months of Inventory
                        </p>
                        <p className="text-xl font-serif text-[var(--color-cream)]">
                            {stats.months_of_inventory.toFixed(1)}
                        </p>
                        <p className="text-[9px] text-[var(--color-cream-muted)] opacity-40 mt-1">
                            {stats.sales_to_new_listings_ratio != null
                                ? `S/L Ratio: ${stats.sales_to_new_listings_ratio.toFixed(1)}%`
                                : "Market Balance"}
                        </p>
                    </div>
                )}
            </div>
        </section>
    );
}
