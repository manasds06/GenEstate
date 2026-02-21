"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

interface NavbarProps {
    variant?: "landing" | "app";
}

export default function Navbar({ variant = "landing" }: NavbarProps) {
    const { user, logout } = useAuth();
    const pathname = usePathname();

    const navLinks = [
        { href: "/", label: "Dashboard" },
        { href: "/generate", label: "Create" },
        { href: "/listings", label: "Listings" },
        { href: "/market", label: "Market" },
    ];

    const isActive = (href: string) =>
        href === "/" ? pathname === "/" : pathname.startsWith(href);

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
                        {navLinks.map((link) => (
                            <Link
                                key={link.href}
                                href={link.href}
                                className={`nav-link transition-colors ${isActive(link.href) ? "text-[var(--color-gold)]" : "text-[var(--color-cream)]"}`}
                            >
                                {link.label}
                            </Link>
                        ))}
                    </nav>

                    {/* Credit balance badge + profile */}
                    {user && (
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--color-gold)]/10 border border-[var(--color-gold)]/20 rounded-sm">
                                <span className="material-symbols-outlined text-[var(--color-gold)] text-sm">
                                    toll
                                </span>
                                <span className="text-xs font-bold text-[var(--color-gold)] tracking-wide">
                                    {user.credits}
                                </span>
                            </div>
                            <Link
                                href="/profile"
                                className="w-8 h-8 rounded-full bg-[var(--color-gold)]/10 border border-[var(--color-gold)]/20 flex items-center justify-center hover:bg-[var(--color-gold)]/20 transition-colors"
                                title="Profile"
                            >
                                <span className="material-symbols-outlined text-[var(--color-gold)] text-sm">
                                    person
                                </span>
                            </Link>
                            <button
                                onClick={() => {
                                    logout();
                                    window.location.href = "/";
                                }}
                                className="text-[var(--color-cream-muted)] hover:text-red-400 transition-colors"
                                title="Log out"
                            >
                                <span className="material-symbols-outlined text-xl">
                                    logout
                                </span>
                            </button>
                        </div>
                    )}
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
                        href="#"
                    >
                        Blog
                    </a>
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
                </nav>
                <div className="flex items-center gap-6">
                    {user ? (
                        <>
                            <Link
                                href="/generate"
                                className="hidden text-[11px] font-semibold text-[var(--color-cream)] uppercase tracking-wider hover:text-[var(--color-gold)] transition-colors sm:block"
                            >
                                Generate
                            </Link>
                            <button
                                onClick={() => {
                                    logout();
                                    window.location.href = "/";
                                }}
                                className="text-[11px] font-semibold text-[var(--color-cream-muted)] uppercase tracking-wider hover:text-red-400 transition-colors"
                            >
                                Log out
                            </button>
                        </>
                    ) : (
                        <>
                            <a
                                className="hidden text-[11px] font-semibold text-[var(--color-cream)] uppercase tracking-wider hover:text-[var(--color-gold)] transition-colors sm:block"
                                href="/login"
                            >
                                Log in
                            </a>
                            <a href="/signup" className="relative overflow-hidden rounded-sm border border-[var(--color-gold)]/40 px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-[var(--color-gold)] transition-all hover:bg-[var(--color-gold)] hover:text-[var(--color-midnight)] hover:shadow-glow">
                                Sign Up
                            </a>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
