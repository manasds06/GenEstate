"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AppPage from "@/components/layout/AppPage";
import ListingCopy from "@/components/listing/ListingCopy";
import PropertyFacts from "@/components/listing/PropertyFacts";
import Notice from "@/components/ui/Notice";
import { shortAddress } from "@/lib/address";
import { ApiError, fetchListing, SavedListing } from "@/lib/api";
import { fmtDate } from "@/lib/formatters";

export default function ListingPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    return <AppPage><Listing key={id} id={id} /></AppPage>;
}

function Listing({ id }: { id: string }) {
    const [listing, setListing] = useState<SavedListing | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchListing(id)
            .then(setListing)
            .catch((err) => setError(err instanceof ApiError ? err.message : "This listing could not be loaded."));
    }, [id]);

    return (
        <>
            <Link href="/listings" className="link inline-flex min-h-11 items-center gap-1.5"><ArrowLeft className="size-4" aria-hidden="true" />Saved listings</Link>
            {error ? <Notice kind="error" className="mt-4">{error}</Notice> : !listing ? (
                <div role="status" className="mt-2"><span className="sr-only">Loading the listing</span><div className="skeleton h-11 w-72 max-w-full" /><div className="skeleton mt-8 h-96 !rounded-2xl" /></div>
            ) : (
                <>
                    <h1 className="text-3xl sm:text-4xl">{shortAddress(listing.address)}</h1>
                    <p className="mb-6 mt-2 text-soft">Saved {fmtDate(listing.created_at)}</p>
                    <div className="grid items-start gap-6 lg:grid-cols-[1fr_19rem]">
                        <ListingCopy photos={listing.staging_images ?? []} text={{
                            mls: listing.mls_description,
                            instagram: listing.instagram_caption,
                            subject: listing.email_subject_line,
                            email: listing.email_body ?? "",
                            points: listing.key_selling_points.join("\n"),
                        }} />
                        <PropertyFacts home={listing} />
                    </div>
                </>
            )}
        </>
    );
}
