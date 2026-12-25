import { ReactNode } from "react";
import Link from "next/link";
import FrontDoor from "@/components/ui/FrontDoor";
import { shortAddress } from "@/lib/address";
import { fmtDate, fmtPrice } from "@/lib/formatters";

/** A saved listing: the whole card opens it; `action` stays clickable on top. */
export default function ListingCard({ id, address, price, style, created_at, detail, action }: {
    id: string;
    address: string;
    price: number;
    style: string | null;
    created_at: string;
    detail?: string;
    action?: ReactNode;
}) {
    const place = address.split(",").slice(1).join(",").trim();
    return (
        <li className="group relative flex flex-col overflow-hidden rounded-2xl bg-surface has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-teal">
            <div className="overflow-hidden"><FrontDoor style={style} address={address} className="aspect-[16/9] w-full transition-transform duration-300 group-hover:scale-[1.03]" /></div>
            <div className="flex flex-1 flex-col p-5">
                <h3 className="text-lg">
                    <Link href={`/listings/${id}`} className="outline-none after:absolute after:inset-0 group-hover:underline">{shortAddress(address)}</Link>
                </h3>
                {place && <p className="truncate text-soft">{place}</p>}
                <p className="mt-3 text-lg font-bold">{fmtPrice(price)}</p>
                {detail && <p>{detail}</p>}
                <div className="mt-auto flex min-h-11 items-end justify-between pt-3 text-sm text-soft">
                    <span className="pb-1">Saved {fmtDate(created_at)}</span>
                    {action && <span className="relative z-10">{action}</span>}
                </div>
            </div>
        </li>
    );
}
