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
        <div className="grid border-2 border-ink lg:grid-cols-[22rem_1fr]">
            <div className="on-dark bg-ink text-white">
                <h3 className="px-5 pb-3 pt-5 text-lg sm:px-6">What the agent entered</h3>
                <div className="grid grid-cols-2 lg:grid-cols-1">
                    {FACTS.map(({ id, label, value }) => (
                        <button key={id} type="button" aria-pressed={active === id} onClick={() => setActive(id)} onMouseEnter={() => setActive(id)} onFocus={() => setActive(id)}
                            className={`flex min-h-14 flex-col justify-center gap-x-4 border-t border-white/25 px-5 py-2 text-left leading-tight -outline-offset-4 transition-colors sm:px-6 lg:flex-row lg:items-center lg:justify-between ${active === id ? "bg-accent" : "hover:bg-white/10"} ${["price", "windows", "parking"].includes(id) ? "col-span-2 lg:col-span-1" : ""}`}>
                            <span className={`text-base ${active === id ? "" : "text-white/70"}`}>{label}</span>
                            <span className="text-lg font-bold lg:text-right">{value}</span>
                        </button>
                    ))}
                </div>
            </div>
            <div className="flex flex-col p-5 sm:p-10">
                <h3 className="mb-4 text-lg">What the app wrote</h3>
                <p className="mb-8 whitespace-pre-line text-lg leading-relaxed sm:text-xl sm:leading-relaxed">
                    {COPY.map((part, i) => {
                        if (typeof part === "string") return <Fragment key={i}>{part}</Fragment>;
                        if ("flag" in part) return <mark key={i}>{part.flag}</mark>;
                        return <span key={i} className={`transition-colors [box-decoration-break:clone] ${active === part.fact ? "bg-accent px-1 py-0.5 text-white" : "underline decoration-accent decoration-2 underline-offset-4"}`}>{part.text}</span>;
                    })}
                </p>
                <p className="mt-auto border-t-2 border-brick pt-4"><strong className="text-brick">Flagged.</strong> Nobody entered a view. The app marks it so you can cut it or confirm it.</p>
            </div>
        </div>
    );
}
