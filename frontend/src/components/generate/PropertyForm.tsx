"use client";

import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import Field from "@/components/ui/Field";
import FrontDoor from "@/components/ui/FrontDoor";
import type { ListingForm } from "@/lib/draft";
import { ListingStyle, ListingTone, PROPERTY_TYPE_LABELS, PropertyType, STYLE_LABELS, TONE_LABELS } from "@/types/listing";

export type FormErrors = Partial<Record<"address" | "price" | "sqft" | "bedrooms" | "bathrooms", string>>;

export const MAX_FEATURES = 20;

const SUGGESTIONS: Record<"house" | "condo", string[]> = {
    house: ["finished basement", "double car garage", "fenced backyard", "renovated kitchen", "hardwood floors", "new roof 2024", "separate entrance", "corner lot"],
    condo: ["balcony", "one parking spot", "locker", "ensuite laundry", "floor-to-ceiling windows", "lake view", "den", "building gym"],
};

const TONE_HINTS: Record<ListingTone, string> = {
    professional: "Clear and polished",
    warm: "Friendly and personal",
    bold: "Confident and direct",
    witty: "Light, with some humour",
    urgent: "Brisk, act-soon energy",
};

export function checkForm(form: ListingForm): FormErrors {
    const errors: FormErrors = {};
    const price = Number(form.price), sqft = Number(form.sqft), beds = Number(form.bedrooms), baths = Number(form.bathrooms);
    if (form.address.trim().length < 5) errors.address = "Enter the full address, including the city.";
    if (!form.price) errors.price = "Enter the asking price.";
    else if (price <= 0 || price > 1_000_000_000) errors.price = "Enter a price between $1 and $1,000,000,000.";
    if (!form.sqft) errors.sqft = "Enter the size in square feet.";
    else if (sqft < 100 || sqft > 1_000_000) errors.sqft = "Enter a size between 100 and 1,000,000.";
    if (!form.bedrooms) errors.bedrooms = "Enter the number of bedrooms. Use 0 for a studio.";
    else if (!Number.isInteger(beds) || beds < 0 || beds > 20) errors.bedrooms = "Enter a whole number from 0 to 20.";
    if (!form.bathrooms) errors.bathrooms = "Enter the number of bathrooms.";
    else if (!(baths >= 0 && baths <= 20)) errors.bathrooms = "Enter a number from 0 to 20.";
    return errors;
}

export default function PropertyForm({ form, set, errors, featureInput, setFeatureInput }: {
    form: ListingForm;
    set: (changes: Partial<ListingForm>) => void;
    errors: FormErrors;
    featureInput: string;
    setFeatureInput: (value: string) => void;
}) {
    const digits = (v: string) => v.replace(/\D/g, "").slice(0, 10);
    const grouped = (v: string) => (v ? Number(v).toLocaleString("en-CA") : "");
    const invalid = (key: keyof FormErrors) => ({ "aria-invalid": !!errors[key], "aria-describedby": errors[key] ? `${key}-note` : undefined });

    return (
        <div className="space-y-5">
            <section className="panel" aria-labelledby="s-property">
                <h2 id="s-property" className="mb-5 text-2xl">The property</h2>
                <div className="grid gap-5 sm:grid-cols-2">
                    <Field id="address" label="Address" error={errors.address} className="sm:col-span-2">
                        <input id="address" className="input" autoComplete="off" maxLength={500} placeholder="60 Lakeshore Mews, Mississauga, ON" value={form.address} onChange={(e) => set({ address: e.target.value })} {...invalid("address")} />
                    </Field>
                    <fieldset className="sm:col-span-2">
                        <legend className="mb-1.5 font-semibold">Property type</legend>
                        <div className="flex flex-wrap gap-2">
                            {(Object.entries(PROPERTY_TYPE_LABELS) as [PropertyType, string][]).map(([value, label]) => (
                                <Pill key={value} name="type" label={label} checked={form.propertyType === value} onSelect={() => set({ propertyType: value })} />
                            ))}
                        </div>
                    </fieldset>
                    <Field id="price" label="Asking price" error={errors.price}>
                        <div className="relative">
                            <span className="pointer-events-none absolute inset-y-0 left-3.5 grid place-items-center text-soft" aria-hidden="true">$</span>
                            <input id="price" className="input !pl-8" inputMode="numeric" autoComplete="off" placeholder="1,675,000" value={grouped(form.price)} onChange={(e) => set({ price: digits(e.target.value) })} {...invalid("price")} />
                        </div>
                    </Field>
                    <Field id="sqft" label="Size" error={errors.sqft}>
                        <div className="relative">
                            <input id="sqft" className="input !pr-16" inputMode="numeric" autoComplete="off" placeholder="2,100" value={grouped(form.sqft)} onChange={(e) => set({ sqft: digits(e.target.value) })} {...invalid("sqft")} />
                            <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-soft">sq ft</span>
                        </div>
                    </Field>
                    <Field id="bedrooms" label="Bedrooms" error={errors.bedrooms}>
                        <Stepper id="bedrooms" step={1} value={form.bedrooms} onChange={(bedrooms) => set({ bedrooms })} noun="bedroom" aria={invalid("bedrooms")} />
                    </Field>
                    <Field id="bathrooms" label="Bathrooms" error={errors.bathrooms}>
                        <Stepper id="bathrooms" step={0.5} value={form.bathrooms} onChange={(bathrooms) => set({ bathrooms })} noun="bathroom" aria={invalid("bathrooms")} />
                    </Field>
                    <Field id="neighborhood" label="Neighbourhood" optional className="sm:col-span-2">
                        <input id="neighborhood" className="input" autoComplete="off" maxLength={200} placeholder="Port Credit" value={form.neighborhood} onChange={(e) => set({ neighborhood: e.target.value })} />
                    </Field>
                </div>
            </section>

            <Features form={form} set={set} input={featureInput} setInput={setFeatureInput} />

            <section className="panel" aria-labelledby="s-voice">
                <h2 id="s-voice" className="mb-5 text-2xl">How it should sound</h2>
                <fieldset>
                    <legend className="mb-1.5 font-semibold">Style</legend>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {(Object.entries(STYLE_LABELS) as [ListingStyle, string][]).map(([value, label]) => (
                            <label key={value} className="choice overflow-hidden">
                                <input type="radio" name="style" className="sr-only" checked={form.style === value} onChange={() => set({ style: value })} />
                                <FrontDoor style={value} className="h-24 w-full" />
                                <span className="block px-3 py-2.5 font-semibold">{label}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>
                <fieldset className="mt-6">
                    <legend className="mb-1.5 font-semibold">Tone</legend>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {(Object.entries(TONE_LABELS) as [ListingTone, string][]).map(([value, label]) => (
                            <label key={value} className="choice px-4 py-2.5">
                                <input type="radio" name="tone" className="sr-only" checked={form.tone === value} onChange={() => set({ tone: value })} />
                                <span className="block font-semibold">{label}</span>
                                <span className="block text-sm text-soft">{TONE_HINTS[value]}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>
            </section>

            <section className="panel" aria-labelledby="s-sign">
                <h2 id="s-sign" className="text-2xl">Your sign-off</h2>
                <p className="mb-5 mt-1.5 max-w-prose text-soft">Ontario requires your brokerage&apos;s registered name on every ad. We remember both for next time on this device.</p>
                <div className="grid gap-5 sm:grid-cols-2">
                    <Field id="agent" label="Your registered name" optional>
                        <input id="agent" className="input" autoComplete="name" maxLength={200} value={form.agentName} onChange={(e) => set({ agentName: e.target.value })} />
                    </Field>
                    <Field id="brokerage" label="Brokerage" optional hint={form.brokerage.trim() ? undefined : "If empty, the copy says [Brokerage] for you to fill in."}>
                        <input id="brokerage" className="input" autoComplete="organization" maxLength={200} value={form.brokerage} onChange={(e) => set({ brokerage: e.target.value })} />
                    </Field>
                </div>
            </section>
        </div>
    );
}

export function Pill({ name, label, checked, onSelect }: { name: string; label: string; checked: boolean; onSelect: () => void }) {
    return (
        <label className="choice flex min-h-11 items-center px-4 font-medium">
            <input type="radio" name={name} className="sr-only" checked={checked} onChange={onSelect} />
            {label}
        </label>
    );
}

function Stepper({ id, value, onChange, step, noun, aria }: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    step: number;
    noun: string;
    aria: object;
}) {
    const now = Number(value) || 0;
    const move = (by: number) => onChange(String(Math.min(20, Math.max(0, now + by))));
    const button = "grid size-12 shrink-0 place-items-center rounded-lg border border-[#8fa4ac] bg-surface hover:border-ink disabled:opacity-40";
    return (
        <div className="flex gap-2">
            <button type="button" className={button} disabled={now <= 0} onClick={() => move(-step)} aria-label={`Fewer ${noun}s`}><Minus className="size-5" aria-hidden="true" /></button>
            <input id={id} className="input text-center text-lg font-semibold" inputMode="decimal" autoComplete="off" value={value} placeholder="0"
                onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, "").slice(0, 4))} {...aria} />
            <button type="button" className={button} disabled={now >= 20} onClick={() => move(value ? step : 1)} aria-label={`More ${noun}s`}><Plus className="size-5" aria-hidden="true" /></button>
        </div>
    );
}

function Features({ form, set, input, setInput }: {
    form: ListingForm;
    set: (changes: Partial<ListingForm>) => void;
    input: string;
    setInput: (value: string) => void;
}) {
    const [note, setNote] = useState("");
    const full = form.features.length >= MAX_FEATURES;
    const ideas = SUGGESTIONS[form.propertyType === "condo" ? "condo" : "house"].filter((s) => !form.features.includes(s));

    const add = (raw: string) => {
        const names = raw.split(",").map((s) => s.trim()).filter(Boolean);
        const features = [...new Set([...form.features, ...names])].slice(0, MAX_FEATURES);
        set({ features });
        setNote(names.length ? `Added ${names.join(", ")}` : "");
    };

    return (
        <section className="panel" aria-labelledby="s-features">
            <h2 id="s-features" className="text-2xl">What stands out</h2>
            <p className="mb-5 mt-1.5 max-w-prose text-soft">The copy only mentions features you list here, so be specific: &ldquo;new roof 2024&rdquo; beats &ldquo;updated&rdquo;.</p>
            <Field id="feature" label="Add a feature">
                <div className="flex gap-2">
                    <input id="feature" className="input" autoComplete="off" maxLength={200} placeholder="rooftop terrace" value={input} disabled={full}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key !== "Enter") return;
                            e.preventDefault();
                            add(input);
                            setInput("");
                        }} />
                    <button type="button" className="btn btn-plain" disabled={full || !input.trim()} onClick={() => { add(input); setInput(""); }}>Add</button>
                </div>
            </Field>
            <span className="sr-only" role="status">{note}</span>
            {full && <p className="mt-2 text-sm text-soft">That is the most a listing can hold ({MAX_FEATURES}). Remove one to add another.</p>}

            {form.features.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2" aria-label="Your features">
                    {form.features.map((f) => (
                        <li key={f}>
                            <button type="button" className="flex min-h-11 items-center gap-2 rounded-lg bg-teal px-3.5 text-left font-medium text-white hover:bg-teal-deep"
                                onClick={() => { set({ features: form.features.filter((x) => x !== f) }); setNote(`Removed ${f}`); }}>
                                <span className="[overflow-wrap:anywhere]">{f}</span><X className="size-4 shrink-0" aria-hidden="true" /><span className="sr-only">Remove</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {!full && ideas.length > 0 && (
                <div className="mt-5">
                    <p className="mb-2 text-sm text-soft">Common ones, tap to add</p>
                    <div className="flex flex-wrap gap-2">
                        {ideas.map((s) => (
                            <button key={s} type="button" onClick={() => add(s)} className="flex min-h-11 items-center gap-1.5 rounded-lg border border-dashed border-[#8fa4ac] px-3 hover:border-solid hover:border-ink">
                                <Plus className="size-4" aria-hidden="true" />{s}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
