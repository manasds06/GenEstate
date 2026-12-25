/** Labelled horizontal bars from zero, for comparing a handful of figures. */
export default function Bars({ rows, format }: {
    rows: { label: string; value: number | null; main?: boolean }[];
    format: (value: number) => string;
}) {
    const known = rows.filter((r): r is typeof r & { value: number } => r.value != null);
    const max = Math.max(...known.map((r) => r.value), 0) || 1;
    return (
        <dl className="space-y-4">
            {known.map(({ label, value, main }) => (
                <div key={label} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[14rem_1fr_7rem]">
                    <dt className={main ? "font-semibold" : ""}>{label}</dt>
                    <dd className="text-right text-lg font-bold tabular-nums sm:order-last">{format(value)}</dd>
                    <dd aria-hidden="true" className="col-span-2 h-4 rounded-r bg-ground sm:col-span-1">
                        <span className={`block h-full rounded-r ${main ? "bg-teal" : "bg-[#7fa9b5]"}`} style={{ width: `${(value / max) * 100}%` }} />
                    </dd>
                </div>
            ))}
        </dl>
    );
}
