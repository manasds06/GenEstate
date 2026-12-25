import { ReactNode } from "react";
import Link from "next/link";
import FrontDoor from "@/components/ui/FrontDoor";
import Logo from "@/components/ui/Logo";

/** Log in and sign up: the form beside an open door. */
export default function AuthPage({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
    return (
        <div className="grid min-h-dvh bg-surface lg:grid-cols-2">
            <main className="flex flex-col px-5 py-6 sm:px-10">
                <Link href="/" className="flex min-h-11 items-center self-start" aria-label="GenEstate home"><Logo /></Link>
                <div className="m-auto w-full max-w-md py-10">
                    <h1 className="text-3xl sm:text-4xl">{title}</h1>
                    {intro && <p className="mt-2 text-soft">{intro}</p>}
                    <div className="mt-8">{children}</div>
                    {footer && <p className="mt-6 text-soft">{footer}</p>}
                </div>
            </main>
            <FrontDoor style="modern" className="hidden h-dvh w-full lg:sticky lg:top-0 lg:block" />
        </div>
    );
}
