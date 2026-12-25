"use client";

import { useEffect, useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import AppPage from "@/components/layout/AppPage";
import CompareSlider from "@/components/ui/CompareSlider";
import Notice from "@/components/ui/Notice";
import PhotoDrop, { photoProblem } from "@/components/ui/PhotoDrop";
import { useAuth } from "@/lib/auth-context";
import { ApiError, generateStaging, StagingJobResponse } from "@/lib/api";
import { STAGING_STYLES, stagingStyleLabel } from "@/lib/constants";
import { isUnlimited, STAGING_COST } from "@/lib/formatters";

export default function StagingPage() {
    return <AppPage><Staging /></AppPage>;
}

function Staging() {
    const { user, refreshUser } = useAuth();
    const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
    const [style, setStyle] = useState("modern");
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<StagingJobResponse | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

    const choose = ([file]: File[]) => {
        const problem = photoProblem(file);
        setError(problem);
        if (problem) return;
        setPhoto({ file, url: URL.createObjectURL(file) });
        setResult(null);
    };

    const stage = async () => {
        if (!photo) return;
        setBusy(true);
        setError(null);
        try {
            setResult(await generateStaging(photo.file, style));
            refreshUser();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Staging failed. Please try again.");
        } finally {
            setBusy(false);
        }
    };

    const download = async () => {
        if (!result?.generated_image_url) return;
        // The image is on another domain, where browsers ignore the download
        // attribute, so fetch it and save the copy.
        const extension = result.generated_image_url.split(".").at(-1);
        const room = result.detected_room_type?.toLowerCase().replace(/\s+/g, "-") || "room";
        try {
            const res = await fetch(result.generated_image_url);
            if (!res.ok) throw new Error();
            const url = URL.createObjectURL(await res.blob());
            const a = document.createElement("a");
            a.href = url;
            a.download = `virtually-staged-${room}-${result.style}.${extension}`;
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            window.open(result.generated_image_url, "_blank", "noopener");
        }
    };

    const reset = () => {
        setPhoto(null);
        setResult(null);
        setError(null);
    };

    const broke = !isUnlimited(user!) && user!.credits < STAGING_COST;
    const staged = result?.generated_image_url;

    return (
        <>
            <h1 className="text-3xl sm:text-4xl">Stage an empty room</h1>
            <p className="mb-8 mt-2 max-w-prose text-soft">Upload a photo of an empty room and pick a style. The app works out which room it is and adds furniture.</p>
            {error && <Notice kind="error" className="mb-5">{error}</Notice>}

            {!photo ? <PhotoDrop onFiles={choose} /> : (
                <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
                    <div>
                        {staged ? <CompareSlider key={staged} before={photo.url} after={staged} /> : (
                            <div className="relative overflow-hidden rounded-2xl bg-line">
                                <img src={photo.url} alt="Your room" className={`aspect-[4/3] w-full object-cover transition-opacity ${busy ? "opacity-40" : ""}`} />
                                {busy && (
                                    <div role="status" className="absolute inset-0 grid place-content-center justify-items-center gap-3 p-6 text-center">
                                        <LoaderCircle className="size-12 animate-spin text-teal" aria-hidden="true" />
                                        <span className="text-xl font-bold tracking-tight">Adding {stagingStyleLabel(style).toLowerCase()} furniture</span>
                                        <span>This usually takes 15 to 30 seconds.</span>
                                    </div>
                                )}
                            </div>
                        )}
                        {staged && (
                            <Notice kind="warn" className="mt-4">
                                <strong>Compare the two photos before you publish.</strong> The AI sometimes adds or moves a window, door or wall. Tell buyers the photo is virtually staged.
                            </Notice>
                        )}
                    </div>

                    <div className="panel">
                        {staged ? (
                            <>
                                <h2 className="text-xl">{result.detected_room_type || "Room"}, {stagingStyleLabel(result.style).toLowerCase()}</h2>
                                <div className="mt-5 space-y-3">
                                    <button type="button" className="btn btn-main btn-lg w-full" onClick={download}><Download className="size-5" aria-hidden="true" />Download photo</button>
                                    <button type="button" className="btn btn-plain w-full" onClick={() => setResult(null)}>Try another style</button>
                                    <button type="button" className="btn btn-plain w-full" onClick={reset}>Stage another room</button>
                                </div>
                            </>
                        ) : (
                            <>
                                <fieldset disabled={busy}>
                                    <legend className="mb-3 text-xl font-bold tracking-tight">Furniture style</legend>
                                    <div className="grid grid-cols-2 gap-2">
                                        {STAGING_STYLES.map((s) => (
                                            <label key={s.value} className="choice px-3 py-2.5">
                                                <input type="radio" name="staging-style" className="sr-only" checked={style === s.value} onChange={() => setStyle(s.value)} />
                                                <span className="block font-semibold">{s.label}</span>
                                                <span className="block text-sm leading-snug text-soft">{s.desc}</span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>
                                {broke && <Notice kind="warn" className="mt-4">Staging needs {STAGING_COST} credits and you have {user!.credits}.</Notice>}
                                <button type="button" className="btn btn-main btn-lg mt-5 w-full" onClick={stage} disabled={busy || broke}>{busy ? "Staging" : "Stage this room"}</button>
                                <p className="mt-2 text-center text-sm text-soft">Costs {STAGING_COST} credits. Free if it fails.</p>
                                <button type="button" className="link mx-auto mt-2 block min-h-11" onClick={reset} disabled={busy}>Use a different photo</button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
