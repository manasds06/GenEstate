import Link from "next/link";

const LINKS = [
    { href: "/generate", label: "Create a listing" },
    { href: "/staging", label: "Virtual staging" },
    { href: "/market", label: "Market data" },
    { href: "/#pricing", label: "Credits" },
];

export default function Footer() {
    return (
        <footer className="bg-[var(--color-midnight)] text-white/80 py-16 border-t border-[var(--color-border-dark)]">
            <div className="mx-auto max-w-7xl px-6 lg:px-12 flex flex-col md:flex-row justify-between gap-10">
                <div>
                    <span className="font-serif text-2xl font-bold tracking-tight text-white mb-4 block">
                        GenEstate.
                    </span>
                    <p className="text-sm text-white/40 max-w-xs font-light leading-relaxed">
                        Listing copy and virtual staging for Ontario real estate agents.
                    </p>
                </div>
                <ul className="space-y-4 text-sm font-light text-white/50">
                    {LINKS.map((link) => (
                        <li key={link.href}>
                            <Link className="hover:text-white transition-colors" href={link.href}>
                                {link.label}
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </footer>
    );
}
