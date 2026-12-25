"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppPage from "@/components/layout/AppPage";
import ListingCard from "@/components/listing/ListingCard";
import Notice from "@/components/ui/Notice";
import { useAuth } from "@/lib/auth-context";
import { ApiError, fetchDashboardStats, DashboardStats } from "@/lib/api";
import { loadDraft, saveDraft } from "@/lib/draft";
import { isUnlimited, LISTING_COST, plural, STAGING_COST } from "@/lib/formatters";

export default function Dashboard() {
    return <AppPage><Home /></AppPage>;
}

function Home() {
    const user = useAuth().user!;
    const router = useRouter();
    const [draft] = useState(() => loadDraft(user.id, user.full_name ?? ""));
    const [address, setAddress] = useState(draft.address);
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchDashboardStats()
            .then(setStats)
            .catch((err) => setError(err instanceof ApiError ? err.message : "Your listings could not be loaded."));
    }, [user.id]);

    const start = (e: React.FormEvent) => {
        e.preventDefault();
        saveDraft(user.id, { ...draft, address: address.trim() });
        router.push("/generate");
    };

    const recent = stats?.recent_listings ?? [];

    return (
        <>
            <section className="on-dark relative isolate -mx-4 -mt-10 overflow-hidden bg-ink px-4 py-14 text-white sm:-mx-8 sm:-mt-14 sm:px-8 sm:py-24 xl:mx-[calc(50%-50vw)] xl:px-[calc(50vw-50%)]">
                <img src="/img/house-concrete.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover object-[50%_75%]" />
                <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgb(0_0_0/.88),rgb(0_0_0/.55)_60%,rgb(0_0_0/.15))]" />
                <h1 className="max-w-[12ch] text-5xl sm:text-7xl">What are you listing?</h1>
                <form onSubmit={start} className="mt-10 max-w-3xl">
                    <label htmlFor="start-address" className="mb-2 block text-lg font-semibold">Property address</label>
                    <div className="flex flex-col gap-3 sm:flex-row sm:gap-0">
                        <input id="start-address" className="input min-h-16 !border-0 text-lg sm:text-xl" autoComplete="off" maxLength={500} placeholder="60 Lakeshore Mews, Mississauga, ON" value={address} onChange={(e) => setAddress(e.target.value)} />
                        <button className="btn btn-main btn-lg min-h-16 shrink-0">{draft.price || draft.features.length ? "Continue draft" : "Start listing"}</button>
                    </div>
                </form>
            </section>

            <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_20rem]">
                <section aria-labelledby="recent">
                    <div className="mb-5 flex items-baseline justify-between gap-4">
                        <h2 id="recent" className="text-3xl">Recent listings</h2>
                        {(stats?.total_listings ?? 0) > recent.length && <Link href="/listings" className="link">See all {stats?.total_listings}</Link>}
                    </div>
                    {error ? (
                        <Notice kind="error">{error} <button className="link" onClick={() => window.location.reload()}>Try again</button></Notice>
                    ) : !stats ? (
                        <div className="grid gap-5 sm:grid-cols-2" role="status"><span className="sr-only">Loading your listings</span><div className="skeleton h-72 !" /><div className="skeleton h-72 !" /></div>
                    ) : recent.length ? (
                        <ul className="grid gap-5 sm:grid-cols-2">{recent.slice(0, 4).map((l) => <ListingCard key={l.id} {...l} />)}</ul>
                    ) : (
                        <p className="border-t-2 border-ink pt-5 text-lg text-soft">Listings you save will show up here, ready to copy again.</p>
                    )}
                </section>

                <aside className="space-y-5 lg:pt-1">
                    <Link href="/staging" className="group block border-[1.5px] border-ink hover:bg-ink hover:text-white">
                        <span className="flex overflow-hidden">
                            <img src="/img/room-empty.webp" alt="" className="h-32 w-1/2 object-cover object-left" />
                            <img src="/img/room-modern.webp" alt="" className="h-32 w-1/2 object-cover object-right" />
                        </span>
                        <span className="block p-5">
                            <span className="block text-lg font-bold tracking-tight ">Stage an empty room</span>
                            <span className="mt-1 block opacity-75">Add furniture to a photo. {STAGING_COST} credits each.</span>
                        </span>
                    </Link>
                    <div className="bg-ground p-5">
                        <h2 className="text-lg">{isUnlimited(user) ? "Unlimited credits" : `${plural(user.credits, "credit")} left`}</h2>
                        {!isUnlimited(user) && (
                            <p className="mt-1 text-soft">
                                Enough for {plural(Math.floor(user.credits / LISTING_COST), "listing")} or {plural(Math.floor(user.credits / STAGING_COST), "staged photo")}.
                            </p>
                        )}
                    </div>
                </aside>
            </div>
        </>
    );
}
