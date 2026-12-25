/** The street number, set as large as the plate allows. */
export default function HouseNumber({ address, className = "" }: { address: string; className?: string }) {
    // "1208-450 Queens Quay" is unit 1208 at number 450.
    const number = address.trim().match(/^(?:\w+\s*-\s*)?(\d{1,5})/)?.[1] ?? "";
    // No street number: fall back to the first letter of the address.
    const text = number || address.trim().charAt(0).toUpperCase();
    return (
        <div aria-hidden="true" className={`@container flex items-end overflow-hidden ${className}`}>
            <span className="display !leading-[0.74] !tracking-[-0.03em]" style={{ fontSize: `${Math.min(56, 130 / Math.max(text.length, 1))}cqw` }}>{text}</span>
        </div>
    );
}
