"use client";

import { ReactNode, useRef, useState } from "react";
import { Check, Copy, Mail, PencilLine } from "lucide-react";
import CompareSlider from "@/components/ui/CompareSlider";
import Notice from "@/components/ui/Notice";
import { plural } from "@/lib/formatters";
import { stagingStyleLabel } from "@/lib/constants";
import type { StagingImageRef } from "@/types/api";
import type { ListingOutput } from "@/types/listing";

export interface CopyText {
    mls: string;
    instagram: string;
    subject: string;
    email: string;
    /** One selling point per line */
    points: string;
}

type Tab = "mls" | "instagram" | "email" | "points" | "photos";

const TABS: { key: Tab; label: string }[] = [
    { key: "mls", label: "MLS description" },
    { key: "instagram", label: "Instagram" },
    { key: "email", label: "Email" },
    { key: "points", label: "Selling points" },
    { key: "photos", label: "Photos" },
];

interface Props {
    text: CopyText;
    photos: StagingImageRef[];
    /** Present right after writing; saved listings do not keep it. */
    checks?: ListingOutput["claim_check"];
    /** Makes the text editable. */
    onChange?: (text: CopyText) => void;
}

/** The finished pieces in tabs, with what the fact check found beside the text. */
export default function ListingCopy({ text, photos, checks, onChange }: Props) {
    const [tab, setTab] = useState<Tab>("mls");
    const [editing, setEditing] = useState(false);
    const [edited, setEdited] = useState<Partial<Record<Tab, boolean>>>({});
    const [copied, setCopied] = useState<Tab | null>(null);
    const [copyError, setCopyError] = useState(false);
    const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

    const tabs = TABS.filter((t) => t.key !== "photos" || photos.length > 0);
    const checked = tab === "mls" || tab === "instagram" || tab === "email" ? tab : null;
    const check = checked && checks?.[checked];
    const flags = check ? [...check.flagged_after, ...check.wording.map((w) => w.text).filter(Boolean)] : [];
    const openFlags = (key: Tab) => {
        const c = key === "mls" || key === "instagram" || key === "email" ? checks?.[key] : null;
        return c && !edited[key] ? c.flagged_after.length + c.wording.length : 0;
    };

    const pick = (key: Tab) => {
        setTab(key);
        setEditing(false);
        setCopyError(false);
    };

    const arrow = (e: React.KeyboardEvent) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const i = tabs.findIndex((t) => t.key === tab);
        const next = tabs[(i + step + tabs.length) % tabs.length].key;
        pick(next);
        tabRefs.current[next]?.focus();
    };

    const points = text.points.split("\n").filter((p) => p.trim());
    const plain = {
        mls: text.mls,
        instagram: text.instagram,
        email: `Subject: ${text.subject}\n\n${text.email}`,
        points: points.map((p) => `• ${p}`).join("\n"),
        photos: "",
    }[tab];

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(plain);
            setCopyError(false);
            setCopied(tab);
            setTimeout(() => setCopied(null), 2000);
        } catch {
            setCopyError(true);
        }
    };

    const edit = (changes: Partial<CopyText>) => {
        setEdited((e) => ({ ...e, [tab]: true }));
        onChange?.({ ...text, ...changes });
    };

    return (
        <div className="panel !p-0">
            <div role="tablist" aria-label="Your copy" onKeyDown={arrow} className="flex overflow-x-auto border-b border-line px-2 sm:px-4">
                {tabs.map(({ key, label }) => (
                    <button key={key} ref={(el) => { tabRefs.current[key] = el; }} type="button" role="tab" id={`tab-${key}`}
                        aria-selected={tab === key} aria-controls="copy-panel" tabIndex={tab === key ? 0 : -1} onClick={() => pick(key)}
                        className="relative flex min-h-14 shrink-0 items-center gap-2 px-3 font-semibold text-soft outline-offset-[-4px] hover:text-ink aria-selected:text-ink aria-selected:after:absolute aria-selected:after:inset-x-3 aria-selected:after:bottom-0 aria-selected:after:h-1 aria-selected:after:rounded-t aria-selected:after:bg-door">
                        {label}
                        {openFlags(key) > 0 && (
                            <span className="grid h-6 min-w-6 place-items-center rounded-full bg-door-soft px-1.5 text-sm text-[#6b4700]">
                                {openFlags(key)}<span className="sr-only"> to check</span>
                            </span>
                        )}
                    </button>
                ))}
            </div>

            <div id="copy-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="p-5 sm:p-8">
                {tab === "photos" ? <Photos photos={photos} /> : (
                    <>
                        <div className="mb-5 flex flex-wrap items-center gap-3">
                            <button type="button" onClick={copy} className="btn btn-main min-w-32">
                                {copied === tab ? <Check className="size-5" aria-hidden="true" /> : <Copy className="size-5" aria-hidden="true" />}
                                <span aria-live="polite">{copied === tab ? "Copied" : "Copy text"}</span>
                            </button>
                            {onChange && (
                                <button type="button" onClick={() => setEditing(!editing)} className="btn btn-plain">
                                    {editing ? <Check className="size-5" aria-hidden="true" /> : <PencilLine className="size-5" aria-hidden="true" />}
                                    {editing ? "Done editing" : "Edit text"}
                                </button>
                            )}
                            {tab === "email" && (
                                <a className="btn btn-plain" href={`mailto:?subject=${encodeURIComponent(text.subject)}&body=${encodeURIComponent(text.email)}`}>
                                    <Mail className="size-5" aria-hidden="true" />Open in email
                                </a>
                            )}
                            <span className="ml-auto text-sm text-soft">{plural(plain.length, "character")}</span>
                        </div>

                        {copyError && <Notice kind="error" className="mb-5">Your browser blocked copying. Select the text and copy it yourself.</Notice>}
                        {checks !== undefined && checked && <FactCheck check={check || null} edited={!!edited[tab]} />}

                        {editing ? <Editor tab={tab} text={text} edit={edit} /> : (
                            <div className="max-w-[68ch] text-[1.0625rem] leading-relaxed">
                                {tab === "email" && <p className="mb-4 border-b border-line pb-4"><span className="text-soft">Subject: </span><strong>{highlight(text.subject, flags)}</strong></p>}
                                {tab === "points"
                                    ? <ul className="list-disc space-y-2 pl-5 marker:text-teal">{points.map((p, i) => <li key={i}>{p}</li>)}</ul>
                                    : <div className="whitespace-pre-wrap">{highlight({ mls: text.mls, instagram: text.instagram, email: text.email }[tab], flags)}</div>}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

function Editor({ tab, text, edit }: { tab: Exclude<Tab, "photos">; text: CopyText; edit: (changes: Partial<CopyText>) => void }) {
    const field = tab === "email" ? "email" : tab;
    return (
        <div className="space-y-4">
            {tab === "email" && (
                <label className="block font-semibold">Subject
                    <input className="input mt-1.5 font-normal" maxLength={500} value={text.subject} onChange={(e) => edit({ subject: e.target.value })} />
                </label>
            )}
            <textarea aria-label={tab === "points" ? "Selling points, one per line" : "Text"} autoFocus maxLength={20000} value={text[field]}
                onChange={(e) => edit({ [field]: e.target.value })}
                className="input min-h-80 text-[1.0625rem] leading-relaxed [field-sizing:content]" />
        </div>
    );
}

/** Wraps each flagged phrase that appears word for word in the text. */
function highlight(text: string, phrases: string[]): ReactNode {
    const found = [...new Set(phrases)].filter((p) => p && text.includes(p)).sort((a, b) => b.length - a.length);
    if (!found.length) return text;
    const pattern = new RegExp(`(${found.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
    return text.split(pattern).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

/** What the claim and wording checks found in this piece. */
function FactCheck({ check, edited }: { check: NonNullable<ListingOutput["claim_check"]>["mls"] | null; edited: boolean }) {
    if (!check) {
        return <Notice kind="warn" className="mb-6"><strong>This text was not fact-checked.</strong> Compare every detail with your listing before you publish it.</Notice>;
    }
    if (edited) {
        return <Notice kind="warn" className="mb-6">You changed this text, so the earlier check no longer covers all of it. Read it once more before you publish.</Notice>;
    }
    const total = check.flagged_after.length + check.wording.length;
    if (!total) {
        const fixed = check.flagged_before.length;
        return (
            <Notice kind="ok" className="mb-6">
                <strong>{plural(check.n_claims, "claim")} checked, nothing flagged{fixed > 0 ? ` after ${plural(fixed, "fix", "fixes")}` : ""}.</strong>{" "}
                The check can miss things, so read the text before you publish.
            </Notice>
        );
    }
    return (
        <Notice kind="warn" className="mb-6">
            <p className="font-bold">{total === 1 ? "Check this before you publish" : `Check these ${total} before you publish`}</p>
            <ul className="mt-2 space-y-2">
                {check.flagged_after.map((claim, i) => (
                    <li key={`c${i}`}>&ldquo;{claim}&rdquo; is not in the details you entered. Keep it only if you know it is true.</li>
                ))}
                {check.wording.map((w, i) => (
                    <li key={`w${i}`}>
                        {w.text && <>&ldquo;{w.text}&rdquo;: </>}{w.why}{" "}
                        <a href={w.source} target="_blank" rel="noreferrer" className="link">Read the rule<span className="sr-only"> (opens in a new tab)</span></a>
                    </li>
                ))}
            </ul>
        </Notice>
    );
}

function Photos({ photos }: { photos: StagingImageRef[] }) {
    return (
        <>
            <p className="mb-5 max-w-[68ch]">Tell buyers these photos are virtually staged, and post the original photo beside each one.</p>
            <div className="grid gap-6 lg:grid-cols-2">
                {photos.map((p) => (
                    <figure key={p.staged_url}>
                        <CompareSlider before={p.original_url} after={p.staged_url} />
                        <figcaption className="mt-2 flex flex-wrap justify-between gap-x-4">
                            <span className="font-semibold">{p.room_type}, {stagingStyleLabel(p.style).toLowerCase()}</span>
                            <a className="link" href={p.staged_url} target="_blank" rel="noreferrer">Open full size</a>
                        </figcaption>
                    </figure>
                ))}
            </div>
        </>
    );
}
