import Link from "next/link";
import FactTrace from "@/components/landing/FactTrace";
import CompareSlider from "@/components/ui/CompareSlider";
import FrontDoor from "@/components/ui/FrontDoor";
import Logo from "@/components/ui/Logo";

const WRAP = "mx-auto max-w-6xl px-4 sm:px-6";

export default function LandingPage() {
    return (
        <>
            <a href="#main" className="btn btn-main sr-only z-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-3">Skip to content</a>
            <header className="sticky top-0 z-40 bg-sky">
                <div className={`${WRAP} flex h-18 items-center gap-6`}>
                    <Link href="/" aria-label="GenEstate home" className="flex min-h-11 items-center"><Logo /></Link>
                    <nav aria-label="Main" className="ml-4 hidden gap-6 font-medium md:flex">
                        <a href="#pieces" className="hover:underline">Listing copy</a>
                        <a href="#staging" className="hover:underline">Virtual staging</a>
                        <a href="#credits" className="hover:underline">Credits</a>
                    </nav>
                    <div className="ml-auto flex items-center gap-2 sm:gap-4">
                        <Link href="/login" className="flex min-h-11 items-center px-2 font-semibold hover:underline">Log in</Link>
                        <Link href="/signup" className="btn btn-plain hidden sm:inline-flex">Create free account</Link>
                    </div>
                </div>
            </header>

            <main id="main" tabIndex={-1} className="outline-none">
                <section className="bg-[linear-gradient(to_bottom,var(--color-sky)_calc(100%-9rem),var(--color-ground)_calc(100%-9rem))] pt-10 sm:pt-14">
                    <div className={WRAP}>
                        <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[1.25fr_1fr]">
                            <h1 className="text-[2.5rem] leading-[1.04] sm:text-6xl">Listing copy for Ontario agents, checked against your facts</h1>
                            <div>
                                <p className="text-lg">Enter a property once. You get an MLS description, an Instagram caption and an email for buyers, and each claim is checked against what you entered.</p>
                                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                                    <Link href="/signup" className="btn btn-main btn-lg w-full sm:w-auto">Create free account</Link>
                                    <span>50 credits included. A listing costs 1.</span>
                                </div>
                            </div>
                        </div>
                        <div className="mt-10"><FactTrace /></div>
                    </div>
                </section>

                <section id="pieces" className={`${WRAP} pt-20 sm:pt-28`}>
                    <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[1fr_1.4fr]">
                        <div>
                            <h2 className="text-3xl sm:text-4xl">Three pieces from one form</h2>
                            <p className="mt-4 max-w-prose text-lg text-soft">Pick a style and tone. Edit any piece, then copy it where you need it. Saved listings are there when you want them again.</p>
                        </div>
                        <dl className="divide-y divide-line border-y border-line text-lg">
                            {[
                                ["MLS description", "Price, size, rooms and the features you listed."],
                                ["Instagram caption", "The same home in a shorter, lighter voice, with hashtags."],
                                ["Buyer email", "A subject line and a short note that asks for a viewing."],
                                ["Ontario wording check", "Points out risky advertising wording and links to the RECO rule."],
                            ].map(([name, text]) => (
                                <div key={name} className="grid gap-x-6 py-4 sm:grid-cols-[13rem_1fr]"><dt className="font-bold">{name}</dt><dd className="text-soft">{text}</dd></div>
                            ))}
                        </dl>
                    </div>
                </section>

                <section id="staging" className={`${WRAP} pt-20 sm:pt-28`}>
                    <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[1.7fr_1fr]">
                        <CompareSlider before="/img/room-empty.webp" after="/img/room-modern.webp" start={42} className="aspect-[1184/864]" />
                        <div className="max-lg:order-first">
                            <h2 className="text-3xl sm:text-4xl">Virtual staging for empty rooms</h2>
                            <p className="mt-4 text-lg text-soft">Upload a photo and choose from ten furniture styles. This bedroom was staged by the app. Drag the handle to compare.</p>
                            <p className="mt-4 text-lg text-soft">AI can shift a window or a wall, so the app always shows your original beside the new photo.</p>
                        </div>
                    </div>
                </section>

                <section id="credits" className={`${WRAP} py-20 sm:py-28`}>
                    <div className="grid overflow-hidden rounded-3xl bg-teal text-white md:grid-cols-[1.4fr_1fr]">
                        <div className="p-6 sm:p-12">
                            <h2 className="text-3xl sm:text-4xl">50 free credits to start</h2>
                            <p className="mt-4 max-w-prose text-lg">A listing costs 1 credit and a staged photo costs 5. If something fails, you aren&apos;t charged. Paid plans are not available yet.</p>
                            <p className="mt-4 max-w-prose text-lg">The check can miss things, so read your copy before you publish it.</p>
                            <Link href="/signup" className="btn btn-main btn-lg mt-8 w-full outline-door sm:w-auto">Create free account</Link>
                        </div>
                        <FrontDoor style="modern" address="50" className="h-56 w-full md:h-full" />
                    </div>
                </section>
            </main>

            <footer className="border-t border-line bg-surface">
                <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-8`}>
                    <Logo />
                    <p className="text-sm text-soft">
                        Room photo by <a className="link" href="https://commons.wikimedia.org/wiki/File:Empty_apartment_room_with_corner_windows.jpg">aismallard</a>, <a className="link" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. The staged version was made with GenEstate and has the same licence.
                    </p>
                </div>
            </footer>
        </>
    );
}
