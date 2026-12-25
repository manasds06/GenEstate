import { ReactNode } from "react";
import Link from "next/link";
import Logo from "@/components/ui/Logo";

/** Log in and sign up: the form beside a full-height photograph. */
export default function AuthPage({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
    return (
        <div className="grid min-h-dvh lg:grid-cols-2">
            <main className="flex flex-col px-5 py-6 sm:px-12">
                <Link href="/" className="flex min-h-11 items-center self-start" aria-label="GenEstate home"><Logo /></Link>
                <div className="m-auto w-full max-w-lg py-10">
                    <h1 className="text-4xl sm:text-5xl">{title}</h1>
                    {intro && <p className="mt-4 text-lg text-soft">{intro}</p>}
                    <div className="mt-10">{children}</div>
                    {footer && <p className="mt-6 text-soft">{footer}</p>}
                </div>
            </main>
            <img src="/img/house-brick.webp" alt="" className="hidden h-dvh w-full object-cover lg:sticky lg:top-0 lg:block" />
        </div>
    );
}
