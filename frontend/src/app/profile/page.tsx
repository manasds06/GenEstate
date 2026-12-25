"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import AppPage from "@/components/layout/AppPage";
import { useAuth } from "@/lib/auth-context";
import { isUnlimited, LISTING_COST, planLabel, plural, STAGING_COST } from "@/lib/formatters";

export default function ProfilePage() {
    return <AppPage><Account /></AppPage>;
}

function Account() {
    const { user, logout } = useAuth();
    const router = useRouter();
    if (!user) return null;
    const rows = [["Name", user.full_name || "Not set"], ["Email", user.email], ["Plan", planLabel(user.subscription_tier)]];

    return (
        <div className="mx-auto max-w-2xl">
            <h1 className="mb-8 text-4xl sm:text-5xl">Your account</h1>
            <section className="bg-ink p-6 text-white sm:p-10">
                <h2 className="display text-4xl">{isUnlimited(user) ? "Unlimited credits" : `${plural(user.credits, "credit")} left`}</h2>
                <p className="mt-2">A listing costs {plural(LISTING_COST, "credit")} and a staged photo costs {STAGING_COST}. You&apos;re never charged when something fails. Extra credits are not on sale yet.</p>
            </section>
            <dl className="mt-8 divide-y divide-line border-y-2 border-ink">
                {rows.map(([label, value]) => (
                    <div key={label} className="flex flex-wrap justify-between gap-x-6 py-4">
                        <dt className="text-soft">{label}</dt>
                        <dd className="font-semibold [overflow-wrap:anywhere]">{value}</dd>
                    </div>
                ))}
            </dl>
            <button type="button" className="btn btn-plain mt-5" onClick={() => { logout(); router.push("/"); }}><LogOut className="size-5" aria-hidden="true" />Log out</button>
        </div>
    );
}
