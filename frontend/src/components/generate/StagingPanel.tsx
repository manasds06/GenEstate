"use client";

import { Dispatch, SetStateAction } from "react";
import { LoaderCircle, X } from "lucide-react";
import PhotoDrop, { photoProblem } from "@/components/ui/PhotoDrop";
import { ApiError, generateStaging } from "@/lib/api";
import { STAGING_STYLES } from "@/lib/constants";
import { plural, STAGING_COST } from "@/lib/formatters";

export interface StagedImage {
    id: string;
    file: File;
    preview: string;
    original_url: string;
    staged_url: string;
    style: string;
    room_type: string;
    status: "idle" | "staging" | "done" | "error" | "invalid";
    error?: string;
}

/** Optional photos inside the listing form. Each one is staged and charged separately. */
export default function StagingPanel({ photos, setPhotos, style, setStyle, refreshUser }: {
    photos: StagedImage[];
    setPhotos: Dispatch<SetStateAction<StagedImage[]>>;
    style: string;
    setStyle: (style: string) => void;
    refreshUser: () => void;
}) {
    const addFiles = (files: File[]) =>
        setPhotos((prev) => [
            ...prev,
            ...files.map((file): StagedImage => {
                const problem = photoProblem(file);
                return {
                    id: crypto.randomUUID(), file, preview: URL.createObjectURL(file),
                    original_url: "", staged_url: "", style: "", room_type: "",
                    status: problem ? "invalid" : "idle", error: problem ?? undefined,
                };
            }),
        ]);

    const update = (id: string, changes: Partial<StagedImage>) =>
        setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...changes } : p)));

    const remove = (photo: StagedImage) => {
        URL.revokeObjectURL(photo.preview);
        setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    };

    const waiting = photos.filter((p) => p.status === "idle" || p.status === "error");
    const busy = photos.some((p) => p.status === "staging");

    const stageAll = async () => {
        for (const photo of waiting) {
            update(photo.id, { status: "staging", error: undefined });
            try {
                const res = await generateStaging(photo.file, style);
                update(photo.id, {
                    status: "done",
                    original_url: res.original_image_url,
                    staged_url: res.generated_image_url || "",
                    room_type: res.detected_room_type || "Room",
                    style: res.style,
                });
            } catch (err) {
                update(photo.id, { status: "error", error: err instanceof ApiError ? err.message : "Staging failed. Please try again." });
                // No credits or no quota: the remaining photos would fail the same way.
                if (err instanceof ApiError && [0, 401, 402, 429].includes(err.status)) break;
            }
        }
        refreshUser();
    };

    return (
        <section className="panel" aria-labelledby="s-photos">
            <h2 id="s-photos" className="text-2xl">Empty room photos <span className="font-normal text-soft">(optional)</span></h2>
            <p className="mb-5 mt-1.5 max-w-prose text-soft">Add virtual furniture and save the photos with this listing. {STAGING_COST} credits per photo, charged only when it works.</p>
            <PhotoDrop multiple compact onFiles={addFiles} />

            {photos.length > 0 && (
                <>
                    <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
                        {photos.map((photo, i) => (
                            <li key={photo.id}>
                                <div className="relative overflow-hidden rounded-xl bg-line">
                                    <img src={photo.staged_url || photo.preview} alt={`Room photo ${i + 1}`} className={`aspect-[4/3] w-full object-cover ${photo.status === "staging" ? "opacity-40" : ""}`} />
                                    {photo.status === "staging" && <LoaderCircle className="absolute inset-0 m-auto size-9 animate-spin text-teal" aria-hidden="true" />}
                                    {photo.status !== "staging" && (
                                        <button type="button" onClick={() => remove(photo)} aria-label={`Remove room photo ${i + 1}`}
                                            className="absolute right-1.5 top-1.5 grid size-10 place-items-center rounded-full bg-white hover:bg-door"><X className="size-5" aria-hidden="true" /></button>
                                    )}
                                </div>
                                <p role="status" className={`mt-1.5 text-sm ${photo.error ? "font-medium text-brick" : "text-soft"}`}>
                                    {photo.error ?? { idle: "Ready to stage", staging: "Adding furniture", done: `${photo.room_type}, staged`, error: "", invalid: "" }[photo.status]}
                                </p>
                            </li>
                        ))}
                    </ul>
                    {(waiting.length > 0 || busy) && (
                        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                            <label className="block flex-1 font-semibold">Furniture style
                                <select className="input mt-1.5 font-normal" value={style} disabled={busy} onChange={(e) => setStyle(e.target.value)}>
                                    {STAGING_STYLES.map((s) => <option key={s.value} value={s.value}>{s.label}: {s.desc.toLowerCase()}</option>)}
                                </select>
                            </label>
                            <button type="button" className="btn btn-plain min-h-12" onClick={stageAll} disabled={busy}>
                                {busy ? "Staging photos" : `Stage ${plural(waiting.length, "photo")} for ${waiting.length * STAGING_COST} credits`}
                            </button>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
