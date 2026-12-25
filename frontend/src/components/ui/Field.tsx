import { ReactNode } from "react";

/** Label, control, then a hint or the error for this field. */
export default function Field({ id, label, optional, hint, error, children, className = "" }: {
    id: string;
    label: string;
    optional?: boolean;
    hint?: ReactNode;
    error?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1.5 block font-semibold">
                {label}
                {optional && <span className="font-normal text-soft"> (optional)</span>}
            </label>
            {children}
            {error
                ? <p id={`${id}-note`} className="mt-1.5 text-sm font-medium text-brick">{error}</p>
                : hint && <p id={`${id}-note`} className="mt-1.5 text-sm text-soft">{hint}</p>}
        </div>
    );
}
