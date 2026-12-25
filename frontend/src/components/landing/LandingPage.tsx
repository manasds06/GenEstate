import Link from "next/link";
import FactTrace from "@/components/landing/FactTrace";
import CompareSlider from "@/components/ui/CompareSlider";
import Logo from "@/components/ui/Logo";

const WRAP = "mx-auto w-full max-w-[90rem] px-5 sm:px-10";

export default function LandingPage() {
    return (
        <>
            <a href="#main" className="btn btn-main sr-only z-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-3">Skip to content</a>

                <header className="on-dark absolute inset-x-0 top-0 z-10 text-white">
                <div className={`${WRAP} flex min-h-20 items-center gap-10`}>
                    <Link href="/" aria-label="GenEstate home" className="flex min-h-11 items-center"><Logo /></Link>
                    <nav aria-label="Main" className="hidden gap-8 font-semibold md:flex">
                        <a href="#check" className="underline-offset-8 hover:underline">Fact check</a>
                        <a href="#staging" className="underline-offset-8 hover:underline">Virtual staging</a>
                        <a href="#pieces" className="underline-offset-8 hover:underline">What you get</a>
                    </nav>
                    <Link href="/login" className="ml-auto flex min-h-11 items-center font-semibold underline-offset-8 hover:underline">Log in</Link>
                </div>
            </header>

            <main id="main" tabIndex={-1} className="outline-none">
            <div className="on-dark relative isolate flex min-h-[max(100svh,40rem)] flex-col overflow-hidden bg-ink text-white">
                <img src="/img/house-concrete.webp" alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover object-[78%_100%]" />
                <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(0_0_0/.5),rgb(0_0_0/.22)_45%,rgb(0_0_0/.8))]" />
                <div className={`${WRAP} flex flex-1 flex-col justify-between gap-12 pb-10 pt-28 sm:pb-14 sm:pt-36`}>
                    <h1 className="max-w-[11ch] text-[clamp(2.75rem,8.2vw,8rem)] !leading-[0.97]">Listing copy, checked against your facts</h1>
                    <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                        <p className="max-w-[34rem] text-lg font-medium sm:text-xl">For Ontario real estate agents. Enter a property once and get an MLS description, an Instagram caption and a buyer email.</p>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                            <Link href="/signup" className="btn btn-white btn-lg w-full sm:w-auto">Create free account</Link>
                            <span className="font-medium">50 credits included</span>
                        </div>
                    </div>
                </div>
            </div>

            <section id="check" className={`${WRAP} py-20 sm:py-28`}>
                <div className="mb-12 grid items-end gap-x-12 gap-y-5 lg:grid-cols-[1.6fr_1fr]">
                    <h2 className="display text-[clamp(2.25rem,5.2vw,5rem)]">Trace each claim to a fact</h2>
                    <p className="text-lg text-soft">Choose a fact to see where the copy used it. Claims that don&apos;t match what you entered are flagged for you to check.</p>
                </div>
                <FactTrace />
            </section>

            <section id="staging" className="on-dark bg-ink text-white">
                <div className={`${WRAP} grid items-end gap-x-12 gap-y-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.7fr]`}>
                    <div className="lg:self-stretch lg:flex lg:flex-col lg:justify-between">
                        <h2 className="display text-[clamp(2.25rem,4.4vw,4.25rem)]">Furnish an empty room</h2>
                        <div className="mt-6 space-y-4 text-lg text-white/80">
                            <p>Upload a photo and choose from ten furniture styles. The app staged this bedroom. Drag the handle to compare.</p>
                            <p>AI can shift a window or a wall, so you always see your original beside the new photo.</p>
                        </div>
                    </div>
                    <CompareSlider before="/img/room-empty.webp" after="/img/room-modern.webp" start={42} className="aspect-[1184/864]" />
                </div>
            </section>

            <section id="pieces" className={`${WRAP} py-20 sm:py-28`}>
                <h2 className="sr-only">What you get</h2>
                <dl>
                    {[
                        ["MLS description", "Price, size, rooms and the features you listed, in the style and tone you pick."],
                        ["Instagram caption", "The same home in a shorter, lighter voice, with hashtags."],
                        ["Buyer email", "A subject line and a short note that asks for a viewing."],
                        ["Ontario wording check", "Risky advertising wording pointed out, with a link to the RECO rule."],
                    ].map(([name, text]) => (
                        <div key={name} className="grid items-baseline gap-x-12 gap-y-2 border-t-2 border-ink py-7 lg:grid-cols-[1.6fr_1fr]">
                            <dt className="display text-[clamp(1.75rem,4vw,3.75rem)]">{name}</dt>
                            <dd className="text-lg text-soft">{text}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section className="on-dark relative isolate flex min-h-[85svh] flex-col justify-between overflow-hidden bg-ink text-white">
                <img src="/img/house-lawn.webp" alt="" loading="lazy" className="absolute inset-0 -z-20 size-full object-cover object-[60%_100%]" />
                <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(0_0_0/.45),rgb(0_0_0/.1)_50%,rgb(0_0_0/.75))]" />
                <div className={`${WRAP} pt-16 sm:pt-24`}>
                    <h2 className="display max-w-[12ch] text-[clamp(2.5rem,7vw,7rem)] !leading-[0.97]">Start with 50 free credits</h2>
                </div>
                <div className={`${WRAP} flex flex-col gap-6 pb-12 pt-40 sm:pb-16 lg:flex-row lg:items-end lg:justify-between`}>
                    <p className="max-w-[40rem] text-lg font-medium">A listing costs 1 credit and a staged photo costs 5. If something fails, you aren&apos;t charged. Paid plans are not available yet. The check can miss things, so read your copy before you publish it.</p>
                    <Link href="/signup" className="btn btn-white btn-lg shrink-0">Create free account</Link>
                </div>
            </section>

            </main>

            <footer className="on-dark bg-ink text-white">
                <div className={`${WRAP} flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-10`}>
                    <Logo />
                    <p className="max-w-3xl text-sm text-white/75">
                        House images are AI-generated. Bedroom photo by <a className="link" href="https://commons.wikimedia.org/wiki/File:Empty_apartment_room_with_corner_windows.jpg">aismallard</a>, <a className="link" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. The staged version was made with GenEstate and has the same licence.
                    </p>
                </div>
            </footer>
        </>
    );
}
