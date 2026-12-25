import FrontDoor from "@/components/ui/FrontDoor";
import { shortAddress } from "@/lib/address";
import { fmtNum, fmtPrice, plural } from "@/lib/formatters";

/** The door and the facts the copy was written from. */
export default function PropertyFacts({ home }: {
    home: { address: string; price: number; bedrooms: number; bathrooms: number; sqft: number; style?: string | null; features?: string[] | null };
}) {
    const place = home.address.split(",").slice(1).join(",").trim();
    return (
        <aside className="overflow-hidden rounded-2xl bg-surface">
            <FrontDoor style={home.style} address={home.address} className="h-48 w-full" />
            <div className="p-5 sm:p-6">
                <h2 className="text-xl">{shortAddress(home.address)}</h2>
                {place && <p className="text-soft">{place}</p>}
                <p className="mt-3 text-2xl font-bold tracking-tight">{fmtPrice(home.price)}</p>
                <p className="mt-1">{plural(home.bedrooms, "bed")}, {plural(home.bathrooms, "bath")}, {fmtNum(home.sqft)} sq ft</p>
                {!!home.features?.length && <ul className="mt-4 list-disc space-y-1 border-t border-line pt-4 pl-5 marker:text-teal">{home.features.map((f) => <li key={f}>{f}</li>)}</ul>}
            </div>
        </aside>
    );
}
