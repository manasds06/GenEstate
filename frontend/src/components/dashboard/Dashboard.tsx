"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppPage from "@/components/layout/AppPage";
import ListingCard from "@/components/listing/ListingCard";
import FrontDoor from "@/components/ui/FrontDoor";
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
    const firstName = user.full_name?.trim().split(/\s+/)[0];

    return (
        <>
            <section className="grid overflow-hidden rounded-3xl bg-sky md:grid-cols-[1.35fr_1fr]">
                <div className="p-6 sm:p-10">
                    <h1 className="text-3xl sm:text-4xl">{firstName ? `Hi ${firstName}, what are you listing?` : "What are you listing?"}</h1>
                    <p className="mt-3 max-w-prose">Start with the address. You get an MLS description, an Instagram caption and an email to send to buyers.</p>
                    <form onSubmit={start} className="mt-6">
                        <label htmlFor="start-address" className="mb-1.5 block font-semibold">Property address</label>
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <input id="start-address" className="input sm:min-h-13" autoComplete="off" maxLength={500} placeholder="60 Lakeshore Mews, Mississauga, ON" value={address} onChange={(e) => setAddress(e.target.value)} />
                            <button className="btn btn-main btn-lg shrink-0">{draft.price || draft.features.length ? "Continue draft" : "Start listing"}</button>
                        </div>
                    </form>
                </div>
                <FrontDoor style={draft.style} address={address} className="h-44 w-full md:h-full" />
            </section>

            <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_18rem]">
                <section aria-labelledby="recent">
                    <div className="mb-5 flex items-baseline justify-between gap-4">
                        <h2 id="recent" className="text-2xl">Recent listings</h2>
                        {(stats?.total_listings ?? 0) > recent.length && <Link href="/listings" className="link">See all {stats?.total_listings}</Link>}
                    </div>
                    {error ? (
                        <Notice kind="error">{error} <button className="link" onClick={() => window.location.reload()}>Try again</button></Notice>
                    ) : !stats ? (
                        <div className="grid gap-5 sm:grid-cols-2" role="status"><span className="sr-only">Loading your listings</span><div className="skeleton h-72 !rounded-2xl" /><div className="skeleton h-72 !rounded-2xl" /></div>
                    ) : recent.length ? (
                        <ul className="grid gap-5 sm:grid-cols-2">{recent.slice(0, 4).map((l) => <ListingCard key={l.id} {...l} />)}</ul>
                    ) : (
                        <p className="panel text-soft">Listings you save will show up here, ready to copy again.</p>
                    )}
                </section>

                <aside className="space-y-5">
                    <Link href="/staging" className="group block overflow-hidden rounded-2xl bg-surface">
                        <span className="flex overflow-hidden">
                            <img src="/img/room-empty.webp" alt="" className="h-32 w-1/2 object-cover object-left" />
                            <img src="/img/room-modern.webp" alt="" className="h-32 w-1/2 object-cover object-right" />
                        </span>
                        <span className="block p-5">
                            <span className="block text-lg font-bold tracking-tight group-hover:underline">Stage an empty room</span>
                            <span className="mt-1 block text-soft">Add furniture to a photo. {STAGING_COST} credits each.</span>
                        </span>
                    </Link>
                    <div className="panel !p-5">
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
