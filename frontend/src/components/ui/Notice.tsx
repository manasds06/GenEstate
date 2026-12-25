import { ReactNode } from "react";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";

const KINDS = {
    error: { box: "bg-brick-soft", icon: "text-brick", Icon: CircleAlert },
    warn: { box: "bg-door-soft", icon: "text-[#7a5200]", Icon: TriangleAlert },
    ok: { box: "bg-leaf-soft", icon: "text-leaf", Icon: CircleCheck },
};

export default function Notice({ kind, children, className = "" }: { kind: keyof typeof KINDS; children: ReactNode; className?: string }) {
    const { box, icon, Icon } = KINDS[kind];
    return (
        <div role={kind === "error" ? "alert" : undefined} className={`flex gap-3 rounded-xl px-4 py-3 ${box} ${className}`}>
            <Icon className={`mt-0.5 size-5 shrink-0 ${icon}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">{children}</div>
        </div>
    );
}
