"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import AppPage from "@/components/layout/AppPage";
import Bars from "@/components/ui/Bars";
import Notice from "@/components/ui/Notice";
import { ApiError, fetchMarketInsights, MarketInsights } from "@/lib/api";
import { fmtDay, fmtNum, fmtPct, fmtPrice, fmtRate } from "@/lib/formatters";

export default function MarketPage() {
    return <AppPage><Market /></AppPage>;
}

function Market() {
    const [data, setData] = useState<MarketInsights | null>(null);
    const [area, setArea] = useState("");
    const [error, setError] = useState<string | null>(null);

    // Load rates, then the chosen area. The first area is picked once areas are known.
    useEffect(() => {
        let current = true;
        fetchMarketInsights(area || undefined)
            .then((result) => {
                if (!current) return; // a newer area was picked meanwhile
                setData(result);
                setError(null);
                if (!area && result.available_areas.length) setArea(result.available_areas[0]);
            })
            .catch((err) => { if (current) setError(err instanceof ApiError ? err.message : "Market data could not be loaded."); });
        return () => { current = false; };
    }, [area]);

    const rates = data?.rates;
    const national = data?.national_stats;

    return (
        <>
            <h1 className="text-4xl sm:text-5xl">Market data</h1>
            <p className="mb-8 mt-2 max-w-prose text-soft">Your listing copy may quote one of these figures.</p>
            {error && <Notice kind="error" className="mb-5">{error}</Notice>}

            <section className="border-t-2 border-ink pt-7" aria-labelledby="rates">
                <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h2 id="rates" className="display text-3xl">Mortgage and policy rates</h2>
                    {rates && <p className="text-soft">Bank of Canada, {fmtDay(rates.as_of)}</p>}
                </div>
                {rates ? (
                    <Bars format={fmtRate} rows={[
                        { label: "5-year fixed mortgage", value: rates.five_year_fixed, main: true },
                        { label: "1 to 3-year fixed mortgage", value: rates.one_to_three_year_fixed },
                        { label: "Variable mortgage", value: rates.variable_rate },
                        { label: "Overnight policy rate", value: rates.overnight_rate },
                    ]} />
                ) : data || error ? <p className="text-soft">Rates are not available right now. Please check back later.</p> : <div className="skeleton h-48" role="status"><span className="sr-only">Loading rates</span></div>}
                {rates && <p className="mt-6 text-sm text-soft">Mortgage figures are averages for uninsured loans. A buyer&apos;s own rate will differ.</p>}
            </section>

            {national && (
                <section className="mt-12 border-t-2 border-ink pt-7" aria-labelledby="national">
                    <h2 id="national" className="display mb-5 text-3xl">Canada, from CREA</h2>
                    <Facts rows={[
                        ["Average price", fmtPrice(national.avg_price), national.avg_price],
                        ["Average price, past year", fmtPct(national.avg_price_yoy_pct), national.avg_price_yoy_pct],
                        ["Sales, past month", fmtPct(national.sales_mom_pct), national.sales_mom_pct],
                        ["Sales, past year", fmtPct(national.sales_yoy_pct), national.sales_yoy_pct],
                        ["Home price index, past year", fmtPct(national.hpi_yoy_pct), national.hpi_yoy_pct],
                        ["New listings, past month", fmtPct(national.new_listings_mom_pct), national.new_listings_mom_pct],
                        ["Months of inventory", national.months_of_inventory?.toFixed(1) ?? "", national.months_of_inventory],
                    ]} />
                </section>
            )}

            {data && (data.available_areas.length ? (
                <section className="mt-12 border-t-2 border-ink pt-7" aria-labelledby="area">
                    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                        <h2 id="area" className="display text-3xl">{area || "Your area"}, from TRREB</h2>
                        <select aria-label="Area" className="input !w-auto" value={area} onChange={(e) => setArea(e.target.value)}>
                            {data.available_areas.map((a) => <option key={a}>{a}</option>)}
                        </select>
                    </div>
                    {data.area_stats ? (
                        <>
                            <Facts rows={[
                                ["Average sale price", fmtPrice(data.area_stats.overall.avg_price), data.area_stats.overall.avg_price],
                                ["Days on market", fmtNum(data.area_stats.overall.dom), data.area_stats.overall.dom],
                                ["Sales", fmtNum(data.area_stats.overall.sales), data.area_stats.overall.sales],
                                ["Active listings", fmtNum(data.area_stats.overall.active_listings), data.area_stats.overall.active_listings],
                            ]} />
                            {data.area_stats.by_type.length > 0 && (
                                <>
                                    <h3 className="mb-4 mt-8 text-lg">Average price by home type</h3>
                                    <Bars format={fmtPrice} rows={data.area_stats.by_type.map((t) => ({ label: t.type, value: t.avg_price }))} />
                                </>
                            )}
                        </>
                    ) : <p className="text-soft">No figures for {area || "this area"} yet.</p>}
                </section>
            ) : (
                <section className="mt-16 border-t-2 border-ink pt-7" aria-labelledby="reports">
                    <h2 id="reports" className="display text-3xl">Sales figures for your area</h2>
                    <p className="mb-5 mt-2 max-w-prose text-soft">The real estate boards publish these. They need permission to be shown here, so read them at the source.</p>
                    <div className="grid gap-5 sm:grid-cols-2">
                        {[
                            { name: "TRREB Market Watch", desc: "Monthly GTA sales, prices and days on market by area", href: "https://trreb.ca/market-data/market-watch/" },
                            { name: "CREA housing statistics", desc: "National sales, average prices and the MLS® Home Price Index", href: "https://stats.crea.ca/en-CA/" },
                        ].map((r) => (
                            <a key={r.name} href={r.href} target="_blank" rel="noreferrer" className="group block bg-ground p-6 hover:bg-ink hover:text-white">
                                <span className="flex items-center gap-2 text-lg font-bold tracking-tight">{r.name}<ExternalLink className="size-4" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></span>
                                <span className="mt-1 block opacity-75">{r.desc}</span>
                            </a>
                        ))}
                    </div>
                </section>
            ))}
        </>
    );
}

function Facts({ rows }: { rows: [label: string, text: string, value: number | null | undefined][] }) {
    return (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
            {rows.filter(([, , value]) => value != null).map(([label, text]) => (
                <div key={label}><dt className="text-soft">{label}</dt><dd className="text-xl font-bold tracking-tight">{text}</dd></div>
            ))}
        </dl>
    );
}
