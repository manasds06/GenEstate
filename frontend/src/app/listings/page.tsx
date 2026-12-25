"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Trash2 } from "lucide-react";
import AppPage from "@/components/layout/AppPage";
import ListingCard from "@/components/listing/ListingCard";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FrontDoor from "@/components/ui/FrontDoor";
import Notice from "@/components/ui/Notice";
import { shortAddress } from "@/lib/address";
import { ApiError, deleteListing, fetchListings, ListingSummary } from "@/lib/api";
import { fmtNum, plural } from "@/lib/formatters";

export default function ListingsPage() {
    return <AppPage><Listings /></AppPage>;
}

const SORTS = {
    newest: { label: "Newest first", compare: (a: ListingSummary, b: ListingSummary) => b.created_at.localeCompare(a.created_at) },
    high: { label: "Highest price", compare: (a: ListingSummary, b: ListingSummary) => b.price - a.price },
    low: { label: "Lowest price", compare: (a: ListingSummary, b: ListingSummary) => a.price - b.price },
};

function Listings() {
    const [listings, setListings] = useState<ListingSummary[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState("");
    const [sort, setSort] = useState<keyof typeof SORTS>("newest");
    const [removing, setRemoving] = useState<ListingSummary | null>(null);
    const [note, setNote] = useState("");

    useEffect(() => {
        fetchListings()
            .then(setListings)
            .catch((err) => setError(err instanceof ApiError ? err.message : "Your listings could not be loaded."));
    }, []);

    const remove = async (listing: ListingSummary) => {
        setRemoving(null);
        setError(null);
        try {
            await deleteListing(listing.id);
            setListings((prev) => prev?.filter((l) => l.id !== listing.id) ?? null);
            setNote(`${shortAddress(listing.address)} deleted`);
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "The listing could not be deleted.");
        }
    };

    const shown = (listings ?? [])
        .filter((l) => l.address.toLowerCase().includes(query.trim().toLowerCase()))
        .sort(SORTS[sort].compare);

    return (
        <>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <h1 className="text-3xl sm:text-4xl">Saved listings</h1>
                {!!listings?.length && <Link href="/generate" className="btn btn-main">New listing</Link>}
            </div>
            <span role="status" className="sr-only">{note}</span>
            {error && <Notice kind="error" className="mb-5">{error}</Notice>}

            {!listings ? !error && (
                <div role="status" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><span className="sr-only">Loading your listings</span>{[0, 1, 2].map((i) => <div key={i} className="skeleton h-80 !rounded-2xl" />)}</div>
            ) : !listings.length ? (
                <div className="mx-auto max-w-lg overflow-hidden rounded-3xl bg-surface text-center">
                    <FrontDoor style="family" className="aspect-[16/9] w-full" />
                    <div className="p-8">
                        <h2 className="text-2xl">No saved listings yet</h2>
                        <p className="mt-2 text-soft">Write a listing and save it. You can copy the text again whenever you need it.</p>
                        <Link href="/generate" className="btn btn-main btn-lg mt-6">Write your first listing</Link>
                    </div>
                </div>
            ) : (
                <>
                    {listings.length > 3 && (
                        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
                            <div className="relative flex-1">
                                <Search className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-soft" aria-hidden="true" />
                                <input type="search" aria-label="Search by address" placeholder="Search by address" className="input !pl-11" value={query} onChange={(e) => setQuery(e.target.value)} />
                            </div>
                            <select aria-label="Sort" className="input sm:!w-48" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}>
                                {Object.entries(SORTS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        </div>
                    )}
                    {shown.length ? (
                        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {shown.map((l) => (
                                <ListingCard key={l.id} {...l}
                                    detail={`${plural(l.bedrooms, "bed")}, ${plural(l.bathrooms, "bath")}, ${fmtNum(l.sqft)} sq ft${l.has_staged_images ? ", staged photos" : ""}`}
                                    action={
                                        <button type="button" onClick={() => setRemoving(l)} aria-label={`Delete ${shortAddress(l.address)}`} className="-mb-2 -mr-2 grid size-11 place-items-center rounded-lg text-soft hover:bg-brick-soft hover:text-brick">
                                            <Trash2 className="size-5" aria-hidden="true" />
                                        </button>
                                    } />
                            ))}
                        </ul>
                    ) : <p className="panel text-soft">No address matches &ldquo;{query}&rdquo;. <button className="link" onClick={() => setQuery("")}>Show all listings</button></p>}
                </>
            )}

            {removing && (
                <ConfirmDialog title={`Delete ${shortAddress(removing.address)}?`} body="The copy and its link to any staged photos are removed. This can't be undone."
                    confirm="Delete listing" onConfirm={() => remove(removing)} onCancel={() => setRemoving(null)} />
            )}
        </>
    );
}
