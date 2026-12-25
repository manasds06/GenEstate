"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import { ApiError, fetchMarketInsights, MarketInsights } from "@/lib/api";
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

    // Load rates, then the chosen area. The first area is picked once areas are known.
    useEffect(() => {
        if (!user) return;
        let current = true;
        fetchMarketInsights(selectedArea || undefined)
            .then((result) => {
                if (!current) return; // a newer area was picked meanwhile
                setData(result);
                setError(null);
                if (!selectedArea && result.available_areas.length) setSelectedArea(result.available_areas[0]);
            })
            .catch((err) => {
                if (current) setError(err instanceof ApiError ? err.message : "Unable to load market data.");
            })
            .finally(() => {
                if (current) setLoading(false);
            });
        return () => {
            current = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id, selectedArea]);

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
                        Bank of Canada interest rates, and where to find official
                        sales figures for your area.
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
                {data && data.available_areas.length === 0 && <OfficialReports />}
                {data && data.available_areas.length > 0 && <section>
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
                </section>}

                {/* Footer note */}
                <div className="mt-16 text-center">
                    <p className="text-[10px] uppercase tracking-[0.3em] text-[var(--color-cream-muted)] opacity-40">
                        Source: Bank of Canada{data?.national_stats && " · CREA"}{!!data?.available_areas.length && " · TRREB"}
                    </p>
                </div>
            </main>
        </div>
    );
}

/** Shown instead of area figures, which need the boards' permission to republish. */
function OfficialReports() {
    const reports = [
        { name: "TRREB Market Watch", desc: "Monthly GTA sales, prices and days on market by area", href: "https://trreb.ca/market-data/market-watch/" },
        { name: "CREA housing statistics", desc: "National sales, average prices and the MLS® Home Price Index", href: "https://stats.crea.ca/en-CA/" },
    ];
    return (
        <section>
            <h2 className="mb-8 text-xs font-bold uppercase tracking-[0.25em] text-[var(--color-cream-muted)]">
                Sales figures for your area
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
                {reports.map((r) => (
                    <a key={r.name} href={r.href} target="_blank" rel="noreferrer"
                        className="block bg-[#111620] border border-white/5 hover:border-[var(--color-gold)]/40 rounded-sm p-8 transition-colors">
                        <span className="block text-[var(--color-cream)] font-semibold mb-2">{r.name}</span>
                        <span className="block text-sm text-[var(--color-cream-muted)]">{r.desc}</span>
                    </a>
                ))}
            </div>
        </section>
    );
}
