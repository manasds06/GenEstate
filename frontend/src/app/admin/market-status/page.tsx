"use client";

import { useCallback, useEffect, useState } from "react";
import AppPage from "@/components/layout/AppPage";
import Notice from "@/components/ui/Notice";
import { ApiError, fetchMarketStatus, MarketDataStatus, refreshMarketData } from "@/lib/api";
import { plural } from "@/lib/formatters";

const SOURCES = [
    { key: "bank_of_canada", label: "Bank of Canada", description: "Mortgage and overnight rates from the Valet API" },
    { key: "crea", label: "CREA", description: "National housing statistics" },
    { key: "trreb", label: "TRREB Market Watch", description: "GTA figures by area" },
] as const;

export default function MarketStatusPage() {
    return <AppPage><Status /></AppPage>;
}

function Status() {
    const [status, setStatus] = useState<MarketDataStatus | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [done, setDone] = useState<string | null>(null);

    const load = useCallback(
        () => fetchMarketStatus()
            .then((data) => { setStatus(data); setError(null); })
            .catch((err) => setError(err instanceof ApiError ? err.message : "The data sources could not be loaded.")),
        [],
    );
    useEffect(() => { load(); }, [load]);

    const refresh = async () => {
        setRefreshing(true);
        setDone(null);
        try {
            const { results } = await refreshMarketData();
            setDone(Object.entries(results).map(([k, v]) => `${SOURCES.find((s) => s.key === k)?.label ?? k}: ${v.status}`).join(", "));
            await load();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Refresh failed. Check the server logs.");
        } finally {
            setRefreshing(false);
        }
    };

    return (
        <div className="mx-auto max-w-3xl">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl sm:text-4xl">Data sources</h1>
                    <p className="mt-2 text-soft">Market data that listing copy may quote. Sources that are switched off are not shown.</p>
                </div>
                {status && <button type="button" className="btn btn-main" onClick={refresh} disabled={refreshing}>{refreshing ? "Refreshing" : "Refresh now"}</button>}
            </div>
            {error && <Notice kind="error" className="mb-5">{error}</Notice>}
            {done && <Notice kind="ok" className="mb-5"><span role="status">Refresh finished. {done}</span></Notice>}
            {!status ? !error && <div className="skeleton h-32 !rounded-2xl" role="status"><span className="sr-only">Loading data sources</span></div> : (
                <ul className="space-y-4">
                    {SOURCES.map(({ key, label, description }) => {
                        const s = status.sources[key];
                        if (!s?.enabled) return null;
                        const [text, tone] = !s.last_refresh ? ["No data yet", "bg-ground text-soft"] : s.stale ? ["Out of date", "bg-door-soft text-[#6b4700]"] : ["Up to date", "bg-leaf-soft text-leaf"];
                        return (
                            <li key={key} className="panel flex flex-wrap items-start justify-between gap-4">
                                <div>
                                    <h2 className="text-lg">{label}</h2>
                                    <p className="text-soft">{description}</p>
                                    <p className="mt-2 text-sm text-soft">
                                        {s.last_refresh ? `Last refreshed ${new Date(s.last_refresh).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })}, ` : ""}{plural(s.chunks, "entry", "entries")} stored
                                    </p>
                                </div>
                                <span className={`rounded-lg px-3 py-1 text-sm font-semibold ${tone}`}>{text}</span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
