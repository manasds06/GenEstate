import Link from "next/link";

interface NavbarProps {
    variant?: "landing" | "app";
}

export default function Navbar({ variant = "landing" }: NavbarProps) {
    if (variant === "app") {
        return (
            <header className="fixed top-0 left-0 w-full z-50 px-8 py-6 flex justify-between items-center text-white bg-gradient-to-b from-black/80 to-transparent">
                <Link href="/" className="flex items-center gap-4 group cursor-pointer">
                    <span className="material-symbols-outlined text-[var(--color-gold)] font-thin text-3xl">
                        lens_blur
                    </span>
                    <span className="text-xl tracking-[0.2em] font-light uppercase text-[var(--color-cream)]">
                        GenEstate
                    </span>
                </Link>
                <div className="flex items-center gap-12">
                    <nav className="hidden md:flex gap-10 text-[10px] font-medium uppercase tracking-[0.25em]">
                        <Link
                            href="/"
                            className="nav-link transition-colors text-[var(--color-cream)]"
                        >
                            Dashboard
                        </Link>
                        <Link
                            href="/generate"
                            className="nav-link text-[var(--color-gold)]"
                        >
                            Create
                        </Link>
                        <Link
                            href="#"
                            className="nav-link transition-colors text-[var(--color-cream)]"
                        >
                            Listings
                        </Link>
                    </nav>
                    <div className="size-8 rounded-full border border-white/20 p-1 cursor-pointer hover:border-[var(--color-gold)] transition-colors">
                        <div className="w-full h-full rounded-full bg-[var(--color-gold)]/30" />
                    </div>
                </div>
            </header>
        );
    }

    return (
        <header className="fixed top-0 z-50 w-full bg-[var(--color-midnight)]/80 backdrop-blur-md border-b border-[var(--color-border-dark)] transition-all duration-300">
            <div className="mx-auto flex h-24 max-w-7xl items-center justify-between px-6 lg:px-12">
                <Link href="/" className="flex items-center gap-3">
                    <span className="font-serif text-2xl font-bold tracking-tight text-[var(--color-cream)]">
                        GenEstate.
                    </span>
                </Link>
                <nav className="hidden md:flex items-center gap-10">
                    <a
                        className="text-sm font-medium text-[var(--color-cream)]/70 transition-colors hover:text-[var(--color-gold)] tracking-wide"
                        href="#features"
                    >
                        Solutions
                    </a>
                    <a
                        className="text-sm font-medium text-[var(--color-cream)]/70 transition-colors hover:text-[var(--color-gold)] tracking-wide"
                        href="#pricing"
                    >
                        Pricing
                    </a>
                    <a
                        className="text-sm font-medium text-[var(--color-cream)]/70 transition-colors hover:text-[var(--color-gold)] tracking-wide"
                        href="#"
                    >
                        Blog
                    </a>
                </nav>
                <div className="flex items-center gap-6">
                    <a
                        className="hidden text-[11px] font-semibold text-[var(--color-cream)] uppercase tracking-wider hover:text-[var(--color-gold)] transition-colors sm:block"
                        href="#"
                    >
                        Log in
                    </a>
                    <button className="relative overflow-hidden rounded-sm border border-[var(--color-gold)]/40 px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-[var(--color-gold)] transition-all hover:bg-[var(--color-gold)] hover:text-[var(--color-midnight)] hover:shadow-glow">
                        Request Access
                    </button>
                </div>
            </div>
        </header>
    );
}
