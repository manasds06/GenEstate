import { ReactNode } from "react";

/** A ruled block with its heading in the left margin on wide screens. */
export default function Section({ id, title, intro, children }: { id: string; title: ReactNode; intro?: ReactNode; children: ReactNode }) {
    return (
        <section aria-labelledby={id} className="grid gap-x-10 gap-y-6 border-t-2 border-ink py-8 xl:grid-cols-[15rem_minmax(0,1fr)]">
            <div>
                <h2 id={id} className="display text-[1.75rem]">{title}</h2>
                {intro && <p className="mt-2 max-w-prose text-base text-soft">{intro}</p>}
            </div>
            <div className="min-w-0">{children}</div>
        </section>
    );
}
