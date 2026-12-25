"use client";

import { Fragment, useState } from "react";

/**
 * The first two paragraphs the app wrote for a made-up condo, word for word
 * (p27 in backend/evals/results/gen-lite-fixed-by-3.8.jsonl), and what its own
 * check flagged. Pick a fact to see where the copy used it.
 */
const FACTS = [
    { id: "price", label: "Price", value: "$1,395,000" },
    { id: "type", label: "Type", value: "Luxury condo" },
    { id: "size", label: "Size", value: "1,180 sq ft" },
    { id: "beds", label: "Bedrooms", value: "3" },
    { id: "baths", label: "Bathrooms", value: "2" },
    { id: "windows", label: "Feature", value: "Floor-to-ceiling windows" },
    { id: "parking", label: "Feature", value: "Two parking spots" },
];

const COPY: (string | { fact: string; text: string } | { flag: string })[] = [
    "Listed at ", { fact: "price", text: "$1,395,000" }, ", this meticulously designed ", { fact: "type", text: "luxury condo" },
    " redefines sophisticated urban living across its expansive ", { fact: "size", text: "1,180 sq ft" }, " floor plan.\n\nBoasting ",
    { fact: "beds", text: "3 well-appointed bedrooms" }, " and ", { fact: "baths", text: "2.0 sleek bathrooms" },
    ", this home is crafted for comfort and style. The interior is defined by striking ", { fact: "windows", text: "floor-to-ceiling windows" },
    " that maximize natural light and offer ", { flag: "sweeping views of the surrounding cityscape" },
    ". Every square foot of this 1,180 sq ft layout has been optimized for modern living, delivering a seamless flow between the living, dining, and sleeping quarters. As an exceptional bonus in the downtown core, this property includes ",
    { fact: "parking", text: "two parking spots" }, "—a rare and highly coveted feature for city dwellers.",
];

export default function FactTrace() {
    const [active, setActive] = useState("windows");
    return (
        <div className="grid overflow-hidden rounded-3xl bg-surface md:grid-cols-[17rem_1fr]">
            <div className="bg-teal p-5 text-white sm:p-6">
                <p className="mb-3 text-lg font-bold tracking-tight">What the agent entered</p>
                <div className="grid grid-cols-2 gap-1.5 md:grid-cols-1">
                    {FACTS.map(({ id, label, value }) => (
                        <button key={id} type="button" aria-pressed={active === id} onClick={() => setActive(id)} onMouseEnter={() => setActive(id)} onFocus={() => setActive(id)}
                            className={`min-h-12 rounded-lg px-3 py-1.5 text-left leading-tight outline-door transition-colors ${active === id ? "bg-door text-ink" : "bg-white/10 hover:bg-white/20"} ${["price", "windows", "parking"].includes(id) ? "col-span-2 md:col-span-1" : ""}`}>
                            <span className={`block text-sm ${active === id ? "" : "text-white/80"}`}>{label}</span>
                            <span className="font-semibold">{value}</span>
                        </button>
                    ))}
                </div>
            </div>
            <div className="flex flex-col p-5 sm:p-8">
                <p className="mb-3 text-lg font-bold tracking-tight">What the app wrote</p>
                <p className="whitespace-pre-line text-lg leading-relaxed lg:text-[1.1875rem] lg:leading-relaxed">
                    {COPY.map((part, i) => {
                        if (typeof part === "string") return <Fragment key={i}>{part}</Fragment>;
                        if ("flag" in part) return <span key={i} className="bg-brick-soft underline decoration-brick decoration-wavy decoration-2 underline-offset-4">{part.flag}</span>;
                        return <span key={i} className={`rounded transition-colors [box-decoration-break:clone] ${active === part.fact ? "bg-door px-1 font-semibold" : "underline decoration-teal/40 decoration-2 underline-offset-4"}`}>{part.text}</span>;
                    })}
                </p>
                <p className="mt-6 rounded-xl bg-brick-soft px-4 py-3 md:mt-auto"><strong>Flagged:</strong> nobody entered a view. The app marks it so you can cut it or confirm it.</p>
            </div>
        </div>
    );
}
