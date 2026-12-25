import HouseNumber from "@/components/ui/HouseNumber";
import { shortAddress } from "@/lib/address";
import { fmtNum, fmtPrice, plural } from "@/lib/formatters";

/** The number plate and the facts the copy was written from. */
export default function PropertyFacts({ home }: {
    home: { address: string; price: number; bedrooms: number; bathrooms: number; sqft: number; features?: string[] | null };
}) {
    const place = home.address.split(",").slice(1).join(",").trim();
    return (
        <aside className="bg-ink p-6 text-white">
            <HouseNumber address={home.address} className="aspect-[2/1]" />
            <h2 className="mt-7 text-xl">{shortAddress(home.address)}</h2>
            {place && <p className="text-white/75">{place}</p>}
            <p className="mt-5 text-3xl font-bold tracking-tight">{fmtPrice(home.price)}</p>
            <p className="mt-1">{plural(home.bedrooms, "bed")}, {plural(home.bathrooms, "bath")}, {fmtNum(home.sqft)} sq ft</p>
            {!!home.features?.length && <ul className="mt-5 divide-y divide-white/25 border-t border-white/25">{home.features.map((f) => <li key={f} className="py-2">{f}</li>)}</ul>}
        </aside>
    );
}
