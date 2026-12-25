import { ReactNode } from "react";
import Link from "next/link";
import HouseNumber from "@/components/ui/HouseNumber";
import { shortAddress } from "@/lib/address";
import { fmtDate, fmtPrice } from "@/lib/formatters";

/** A saved listing: the whole card opens it; `action` stays clickable on top. */
export default function ListingCard({ id, address, price, created_at, detail, action }: {
    id: string;
    address: string;
    price: number;
    created_at: string;
    detail?: string;
    action?: ReactNode;
}) {
    const place = address.split(",").slice(1).join(",").trim();
    return (
        <li className="group relative flex flex-col border-[1.5px] border-ink has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent">
            <HouseNumber address={address} className="aspect-[2/1] bg-ink px-5 pb-5 text-white transition-colors duration-200 group-hover:bg-accent" />
            <div className="flex flex-1 flex-col p-5">
                <h3 className="text-xl">
                    <Link href={`/listings/${id}`} className="outline-none after:absolute after:inset-0">{shortAddress(address)}</Link>
                </h3>
                {place && <p className="truncate text-soft">{place}</p>}
                <p className="mt-4 text-2xl font-bold tracking-tight">{fmtPrice(price)}</p>
                {detail && <p className="text-base">{detail}</p>}
                <div className="mt-auto flex min-h-11 items-end justify-between pt-4 text-sm text-soft">
                    <span className="pb-1">Saved {fmtDate(created_at)}</span>
                    {action && <span className="relative z-10">{action}</span>}
                </div>
            </div>
        </li>
    );
}
