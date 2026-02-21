"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import { fetchMarketInsights, MarketInsights } from "@/lib/api";
import RatesCard from "@/components/market/RatesCard";
import CreaStats from "@/components/market/CreaStats";
import AreaSelector from "@/components/market/AreaSelector";
import TrrebAreaChart from "@/components/market/TrrebAreaChart";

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

                {/* Section 1: Interest Rates */}
                <RatesCard rates={data?.rates ?? null} loading={loading} />

                {/* Section 2: CREA National */}
                {data?.national_stats && (
                    <CreaStats stats={data.national_stats} />
                )}

                {/* Section 3: Area Explorer */}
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

                        <AreaSelector
                            areas={data?.available_areas ?? []}
                            selectedArea={selectedArea}
                            onAreaChange={setSelectedArea}
                        />
                    </div>

                    {data?.area_stats ? (
                        <TrrebAreaChart
                            areaStats={data.area_stats}
                            selectedArea={selectedArea}
                            availableAreas={data?.available_areas ?? []}
                        />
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
