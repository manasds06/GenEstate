"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bookmark, Check } from "lucide-react";
import AppPage from "@/components/layout/AppPage";
import PropertyForm, { checkForm, FormErrors, MAX_FEATURES } from "@/components/generate/PropertyForm";
import StagingPanel, { StagedImage } from "@/components/generate/StagingPanel";
import ListingCopy from "@/components/listing/ListingCopy";
import PropertyFacts from "@/components/listing/PropertyFacts";
import HouseNumber from "@/components/ui/HouseNumber";
import Notice from "@/components/ui/Notice";
import { useAuth } from "@/lib/auth-context";
import { shortAddress } from "@/lib/address";
import { ApiError, fetchMarketInsights, generateListing, saveListing } from "@/lib/api";
import { clearDraft, ListingForm, loadDraft, loadUnsavedCopy, saveDraft, saveSignOff, saveUnsavedCopy, UnsavedCopy } from "@/lib/draft";
import { fmtNum, fmtPrice, fmtRate, isUnlimited, LISTING_COST, plural } from "@/lib/formatters";
import type { ListingInput } from "@/types/listing";

export default function GeneratePage() {
    return <AppPage><NewListing /></AppPage>;
}

function NewListing() {
    const { user, refreshUser } = useAuth();
    const userId = user!.id;
    const [form, setForm] = useState<ListingForm>(() => loadDraft(userId, user!.full_name ?? ""));
    const [featureInput, setFeatureInput] = useState("");
    const [errors, setErrors] = useState<FormErrors>({});
    const [result, setResult] = useState<UnsavedCopy | null>(() => loadUnsavedCopy(userId));
    // Return to unsaved copy, unless a different address was started on the home page.
    const [view, setView] = useState<"form" | "writing" | "result">(() =>
        result && (!form.address.trim() || form.address.trim() === result.input.address) ? "result" : "form");
    const [error, setError] = useState<string | null>(null);
    const [savedId, setSavedId] = useState<string | null>(null);
    const [changed, setChanged] = useState(false);
    const [saving, setSaving] = useState(false);
    const [photos, setPhotos] = useState<StagedImage[]>([]);
    const [photoStyle, setPhotoStyle] = useState("modern");
    const top = useRef<HTMLHeadingElement>(null);

    useEffect(() => saveDraft(userId, form), [userId, form]);

    // Each view replaces the page, so start it from the top.
    const firstView = useRef(true);
    useEffect(() => {
        if (firstView.current) {
            firstView.current = false;
            return;
        }
        window.scrollTo({ top: 0, behavior: "instant" });
        top.current?.focus({ preventScroll: true });
    }, [view]);

    // `photos` on the copy are the ones restored with it; the panel holds this visit's.
    const staged = [
        ...(result?.photos ?? []),
        ...photos.filter((p) => p.status === "done").map(({ original_url, staged_url, style, room_type }) => ({ original_url, staged_url, style, room_type })),
    ];
    const unsaved = !!result && (!savedId || changed);
    const toKeep = unsaved ? JSON.stringify({ ...result, photos: staged }) : "";
    useEffect(() => saveUnsavedCopy(userId, toKeep ? JSON.parse(toKeep) : null), [userId, toKeep]);
    useEffect(() => {
        if (!unsaved) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [unsaved]);

    const set = (changes: Partial<ListingForm>) => {
        setForm((f) => ({ ...f, ...changes }));
        setErrors((e) => Object.fromEntries(Object.entries(e).filter(([key]) => !(key in changes))));
    };

    const write = async () => {
        // Include a feature that was typed but not added.
        const typed = featureInput.split(",").map((s) => s.trim()).filter(Boolean);
        const features = [...new Set([...form.features, ...typed])].slice(0, MAX_FEATURES);
        set({ features });
        setFeatureInput("");

        const problems = checkForm(form);
        setErrors(problems);
        const first = Object.keys(problems)[0];
        if (first) {
            document.getElementById(first)?.focus();
            return;
        }

        const input: ListingInput = {
            address: form.address.trim(),
            price: Number(form.price),
            bedrooms: Number(form.bedrooms),
            bathrooms: Number(form.bathrooms),
            sqft: Number(form.sqft),
            features,
            style: form.style,
            tone: form.tone,
            property_type: form.propertyType,
            neighborhood: form.neighborhood.trim() || undefined,
            agent_name: form.agentName.trim() || undefined,
            brokerage: form.brokerage.trim() || undefined,
        };
        setError(null);
        setView("writing");
        saveSignOff(userId, form);
        try {
            const out = await generateListing(input);
            setResult({
                input,
                text: {
                    mls: out.mls_description,
                    instagram: out.instagram_caption,
                    subject: out.email_subject_line,
                    email: out.email_body,
                    points: out.key_selling_points.join("\n"),
                },
                checks: out.claim_check,
                photos: result?.input.address === input.address ? result.photos : [],
            });
            setSavedId(null);
            setChanged(false);
            setView("result");
            refreshUser();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
            setView("form");
        }
    };

    const save = async () => {
        if (!result) return;
        const { input, text } = result;
        setSaving(true);
        setError(null);
        try {
            const saved = await saveListing({
                address: input.address, price: input.price, bedrooms: input.bedrooms, bathrooms: input.bathrooms, sqft: input.sqft,
                style: input.style, tone: input.tone, features: input.features,
                mls_description: text.mls,
                instagram_caption: text.instagram,
                email_subject_line: text.subject,
                email_body: text.email,
                key_selling_points: text.points.split("\n").map((p) => p.trim()).filter(Boolean),
                staging_images: staged,
            });
            setSavedId(saved.id);
            setChanged(false);
            clearDraft(userId);
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "The listing could not be saved.");
        } finally {
            setSaving(false);
        }
    };

    const clearForm = () => {
        clearDraft(userId);
        setForm(loadDraft(userId, user!.full_name ?? ""));
        setErrors({});
    };

    const startOver = () => {
        clearForm();
        photos.forEach((p) => URL.revokeObjectURL(p.preview));
        setPhotos([]);
        setResult(null);
        setSavedId(null);
        setChanged(false);
        setError(null);
        setView("form");
    };

    if (view === "writing") {
        return (
            <div className="on-dark flex min-h-[70svh] flex-col justify-between bg-ink p-6 text-white sm:p-12" role="status">
                <HouseNumber address={form.address} className="aspect-[2/1] w-full max-w-xl" />
                <div className="mt-12">
                    <h1 ref={top} tabIndex={-1} className="text-4xl outline-none sm:text-6xl">Writing your listing</h1>
                    <div className="mt-8 h-1.5 overflow-hidden bg-white/25" aria-hidden="true"><div className="running h-full w-1/3 bg-white" /></div>
                    <p className="mt-6 max-w-prose text-lg text-white/80">We write three pieces, then check each claim against the details you entered. This usually takes under a minute. Keep this page open.</p>
                    <Elapsed />
                </div>
            </div>
        );
    }

    if (view === "result" && result) {
        return (
            <>
                <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <button type="button" onClick={() => { setError(null); setView("form"); }} className="link inline-flex min-h-11 items-center gap-1.5"><ArrowLeft className="size-4" aria-hidden="true" />Change details</button>
                        <h1 ref={top} tabIndex={-1} className="text-4xl outline-none sm:text-6xl">{shortAddress(result.input.address)}</h1>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {savedId && !changed ? (
                            <>
                                <Link href={`/listings/${savedId}`} className="btn btn-plain"><Check className="size-5 text-leaf" aria-hidden="true" />Saved, view listing</Link>
                                <button type="button" className="btn btn-plain" onClick={startOver}>Start another</button>
                            </>
                        ) : (
                            <button type="button" className="btn btn-plain" onClick={save} disabled={saving}><Bookmark className="size-5" aria-hidden="true" />{saving ? "Saving" : savedId ? "Save as a new copy" : "Save listing"}</button>
                        )}
                    </div>
                </div>
                {error && <Notice kind="error" className="mb-5">{error}</Notice>}
                <div className="grid items-start gap-8 lg:grid-cols-[1fr_21rem]">
                    <ListingCopy text={result.text} photos={staged} checks={result.checks}
                        onChange={(text) => { setResult({ ...result, text }); setChanged(true); }} />
                    <PropertyFacts home={result.input} />
                </div>
            </>
        );
    }

    const missing = Object.keys(checkForm(form)).map((key) => ({ key, label: { address: "address", price: "price", sqft: "size", bedrooms: "bedrooms", bathrooms: "bathrooms" }[key]! }));
    const broke = !isUnlimited(user!) && user!.credits < LISTING_COST;

    return (
        <form noValidate onSubmit={(e) => { e.preventDefault(); write(); }}>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 ref={top} tabIndex={-1} className="text-4xl outline-none sm:text-6xl">New listing</h1>
                    <p className="mt-2 text-soft">Fill this in once and get all three pieces.</p>
                </div>
                <div className="flex gap-3">
                    {result && <button type="button" className="btn btn-plain" onClick={() => setView("result")}>Back to your copy</button>}
                    {(form.address || form.price || form.features.length > 0) && <button type="button" className="btn btn-plain" onClick={clearForm}>Clear form</button>}
                </div>
            </div>
            <div className="grid items-start gap-10 lg:grid-cols-[1fr_21rem]">
                <div className="min-w-0 border-b-2 border-ink">
                    <PropertyForm form={form} set={set} errors={errors} featureInput={featureInput} setFeatureInput={setFeatureInput} />
                    <StagingPanel photos={photos} setPhotos={setPhotos} style={photoStyle} setStyle={setPhotoStyle} refreshUser={refreshUser} />
                </div>
                <aside className="on-dark bg-ink text-white lg:sticky lg:top-24" aria-label="Your listing so far">
                    <HouseNumber address={form.address} className="mx-6 mt-6 hidden aspect-[2/1] lg:flex" />
                    <div className="p-5 sm:p-6">
                        <p className="text-2xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{form.address.trim() ? shortAddress(form.address) : "Your listing"}</p>
                        {form.price && <p className="mt-1 text-lg font-semibold">{fmtPrice(Number(form.price))}</p>}
                        {(form.bedrooms || form.bathrooms || form.sqft) && (
                            <p className="text-white/75">{[form.bedrooms && plural(Number(form.bedrooms), "bed"), form.bathrooms && plural(Number(form.bathrooms), "bath"), form.sqft && `${fmtNum(Number(form.sqft))} sq ft`].filter(Boolean).join(", ")}</p>
                        )}
                        {missing.length > 0 && (
                            <div className="mt-4">
                                <p className="text-white/75">Still needed</p>
                                <div className="mt-1 flex flex-wrap gap-x-4">
                                    {missing.map(({ key, label }) => <button key={key} type="button" className="link min-h-9" onClick={() => document.getElementById(key)?.focus()}>{label}</button>)}
                                </div>
                            </div>
                        )}
                        {error && <Notice kind="error" className="mt-4">{error}</Notice>}
                        {broke && <Notice kind="warn" className="mt-4">You have no credits left, so a listing can&apos;t be written.</Notice>}
                        <button className="btn btn-main btn-lg mt-5 w-full" disabled={broke}>Write my listing</button>
                        <p className="mt-3 text-center text-sm text-white/75">Costs {plural(LISTING_COST, "credit")}. Free if it fails.</p>
                        <RateNote />
                    </div>
                </aside>
            </div>
        </form>
    );
}

function Elapsed() {
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
        return () => clearInterval(timer);
    }, []);
    return <p className="mt-3 text-white/70" aria-hidden="true">{plural(seconds, "second")} so far</p>;
}

/** The one market figure the copy may quote, so a rate in the text is no surprise. */
function RateNote() {
    const [rate, setRate] = useState<number | null>(null);
    useEffect(() => {
        fetchMarketInsights().then((m) => setRate(m.rates?.five_year_fixed ?? null)).catch(() => { /* optional note */ });
    }, []);
    if (rate == null) return null;
    return <p className="mt-5 border-t border-white/25 pt-4 text-sm text-white/75">The copy may quote a current mortgage rate, such as {fmtRate(rate)} for 5-year fixed. <Link href="/market" className="link">See rates</Link></p>;
}
