"use client";

import { ReactNode, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Armchair, ChartNoAxesColumn, Files, House, SquarePen } from "lucide-react";
import Logo from "@/components/ui/Logo";
import { useAuth } from "@/lib/auth-context";
import { creditLabel } from "@/lib/formatters";

const LINKS = [
    { href: "/", label: "Home", Icon: House },
    { href: "/generate", label: "New listing", Icon: SquarePen },
    { href: "/staging", label: "Staging", Icon: Armchair },
    { href: "/listings", label: "Listings", Icon: Files },
    { href: "/market", label: "Market", Icon: ChartNoAxesColumn },
];

/**
 * Every signed-in screen: header, page body and, on phones, a tab bar.
 * Sends signed-out visitors to /login, and only mounts the page for a user.
 */
export default function AppPage({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (!loading && !user) router.push("/login");
    }, [loading, user, router]);

    if (loading || !user) {
        return <div className="grid min-h-dvh place-items-center" role="status"><Logo /><span className="sr-only">Loading</span></div>;
    }

    const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

    return (
        <div className="min-h-dvh pb-24 md:pb-0">
            <a href="#main" className="btn btn-main sr-only z-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-3">Skip to content</a>
            <header className="sticky top-0 z-40 border-b border-line bg-surface">
                <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4 sm:px-6">
                    <Link href="/" aria-label="GenEstate home" className="flex min-h-11 items-center"><Logo /></Link>
                    <nav aria-label="Main" className="hidden h-full md:flex md:gap-1">
                        {LINKS.map(({ href, label }) => (
                            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
                                className="relative flex items-center px-3 font-medium text-soft hover:text-ink aria-[current]:text-ink aria-[current]:after:absolute aria-[current]:after:inset-x-3 aria-[current]:after:bottom-0 aria-[current]:after:h-1 aria-[current]:after:rounded-t aria-[current]:after:bg-door">
                                {label}
                            </Link>
                        ))}
                    </nav>
                    <Link href="/profile" aria-current={active("/profile") ? "page" : undefined}
                        className="group ml-auto flex min-h-11 items-center gap-3 font-medium">
                        <span className="text-sm text-soft group-hover:text-ink">{creditLabel(user)}</span>
                        <span className="grid size-9 place-items-center rounded-full bg-teal font-semibold text-white" aria-hidden="true">
                            {(user.full_name || user.email).charAt(0).toUpperCase()}
                        </span>
                        <span className="sr-only">Your account</span>
                    </Link>
                </div>
            </header>

            <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 outline-none sm:px-6 sm:py-12">{children}</main>

            <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
                <div className="grid grid-cols-5">
                    {LINKS.map(({ href, label, Icon }) => (
                        <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
                            className="group flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-soft aria-[current]:text-ink">
                            <span className="grid h-7 w-12 place-items-center rounded-full group-aria-[current]:bg-door"><Icon className="size-5" aria-hidden="true" /></span>
                            {label}
                        </Link>
                    ))}
                </div>
            </nav>
        </div>
    );
}
