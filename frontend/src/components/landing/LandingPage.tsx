import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";

export default function LandingPage() {
    return (
        <div className="relative flex h-auto min-h-screen w-full flex-col overflow-x-hidden">
            {/* Grain overlay */}
            <div className="fixed inset-0 pointer-events-none z-[60] opacity-20 bg-grain-overlay mix-blend-overlay" />

            <Navbar variant="landing" />

            {/* ===== HERO ===== */}
            <section className="relative pt-32 lg:pt-0 min-h-screen flex items-center bg-[var(--color-midnight)] overflow-hidden">
                <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-[var(--color-gold)]/5 rounded-full blur-[120px] pointer-events-none" />
                <div className="container mx-auto px-6 lg:px-12 h-full relative z-10">
                    <div className="flex flex-col lg:flex-row h-full items-center gap-12 lg:gap-20">
                        <div className="flex-1 py-12 lg:py-24 z-10">
                            <div className="inline-flex items-center gap-3 mb-8">
                                <span className="h-px w-12 bg-[var(--color-gold)]" />
                                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-gold)]">
                                    The Future of Agency
                                </span>
                            </div>
                            <h1 className="font-serif text-5xl lg:text-7xl leading-[1.1] text-[var(--color-cream)] mb-8">
                                AI-Powered Marketing for{" "}
                                <i className="font-light italic text-[var(--color-gold)]">
                                    Top Real Estate
                                </i>{" "}
                                Agents.
                            </h1>
                            <p className="text-lg text-[var(--color-cream)]/60 leading-relaxed max-w-lg mb-12 font-light">
                                Save hours on listing descriptions, social media, and client
                                emails with our professional AI content generator.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
                                <Link
                                    href="/generate"
                                    className="group relative flex items-center justify-center gap-3 rounded-sm bg-[var(--color-gold)] px-8 py-4 text-sm font-bold uppercase tracking-widest text-[var(--color-midnight)] transition-all shadow-glow hover:bg-white hover:text-[var(--color-midnight)] hover:-translate-y-0.5"
                                >
                                    <span>Start Generating Now</span>
                                    <span className="material-symbols-outlined text-lg transition-transform group-hover:translate-x-1">
                                        arrow_forward
                                    </span>
                                </Link>
                                <button className="flex items-center gap-2 px-6 py-4 text-sm font-semibold text-[var(--color-cream)]/80 hover:text-[var(--color-gold)] group transition-colors">
                                    <span className="material-symbols-outlined text-2xl text-[var(--color-gold)] group-hover:scale-110 transition-transform">
                                        play_circle
                                    </span>
                                    <span>See How It Works</span>
                                </button>
                            </div>
                            <div className="mt-16 border-t border-[var(--color-border-dark)] pt-8 flex items-center gap-8">
                                <div>
                                    <p className="font-serif text-2xl text-[var(--color-cream)]">
                                        2k+
                                    </p>
                                    <p className="text-xs uppercase tracking-wider text-[var(--color-cream)]/40 mt-1">
                                        Elite Agents
                                    </p>
                                </div>
                                <div className="h-8 w-px bg-[var(--color-border-dark)]" />
                                <div>
                                    <p className="font-serif text-2xl text-[var(--color-cream)]">
                                        98%
                                    </p>
                                    <p className="text-xs uppercase tracking-wider text-[var(--color-cream)]/40 mt-1">
                                        Conversion Lift
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className="flex-1 h-full w-full lg:h-[85vh] relative lg:-mr-12 xl:-mr-24 opacity-90">
                            <div className="relative h-full w-full overflow-hidden lg:rounded-l-sm shadow-2xl border-l border-t border-b border-white/5">
                                <img
                                    alt="Architectural modern home interior with warm lighting"
                                    className="h-full w-full object-cover scale-105 transition-transform duration-[3s] hover:scale-100 grayscale-[20%] contrast-[1.1]"
                                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDqIh1e4tdYlLWdWmmekHSSVzhLgz-3eVTnHwxX5d7EFhocAKUQjzvj-wc3xgb8LNRbEFfyC90k7RVAYiOJaE3k89YhNemnULDfyvgKISqeAEqD1lz217ZiOtOCWxkTqw6GO_VkN61NAQx5All304n9N2-MGWEisRv46IeqZGWv9dTri0vgyrbEvMI37EvdinS6Yrcvy_-ynnCJ2SO2UXv85sZgKvtV3sGdBm0bMXn9HVHGPcFIh4RJvbbrrJYJnm2uBPIpvh5xqZGH"
                                />
                                <div className="absolute inset-0 bg-[var(--color-midnight)]/30 mix-blend-multiply" />
                                <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-midnight)] via-transparent to-transparent" />
                                <div className="absolute bottom-8 left-8 backdrop-blur-xl bg-black/40 border border-white/10 p-6 rounded-sm max-w-xs text-[var(--color-cream)] shadow-lg">
                                    <div className="flex gap-1 text-[var(--color-gold)] mb-2">
                                        {[...Array(5)].map((_, i) => (
                                            <span
                                                key={i}
                                                className="material-symbols-outlined text-sm"
                                            >
                                                star
                                            </span>
                                        ))}
                                    </div>
                                    <p className="font-serif text-lg italic leading-snug">
                                        &quot;It doesn&apos;t just write. It captures the soul of the
                                        home.&quot;
                                    </p>
                                    <p className="text-xs mt-3 uppercase tracking-widest opacity-60 text-[var(--color-gold)]">
                                        — Sarah Jenkins, Sotheby&apos;s
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ===== FEATURES ===== */}
            <section
                id="features"
                className="bg-[var(--color-midnight-card)] py-32 relative border-t border-[var(--color-border-dark)]"
            >
                <div className="mx-auto max-w-7xl px-6 lg:px-12 relative z-10">
                    <div className="flex flex-col md:flex-row justify-between items-end mb-20 gap-8">
                        <div className="max-w-xl">
                            <span className="text-[var(--color-gold)] font-bold uppercase tracking-widest text-xs mb-4 block">
                                Features
                            </span>
                            <h2 className="font-serif text-4xl lg:text-5xl text-[var(--color-cream)] leading-tight">
                                Everything you need to <br />
                                market your listings.
                            </h2>
                        </div>
                        <p className="max-w-sm text-[var(--color-cream)]/60 font-light leading-relaxed pb-2 border-l border-[var(--color-gold)]/30 pl-6">
                            Abandon the generic. Our AI is trained on architectural digest
                            styling and luxury market vernacular.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {[
                            {
                                icon: "edit_note",
                                title: "Listing Descriptions",
                                desc: "Craft property descriptions that read like editorial features. Emphasize light, flow, and texture over mere square footage.",
                            },
                            {
                                icon: "auto_awesome",
                                title: "Social Media Posts",
                                desc: "Automatically generate captions tailored to your brand voice—sophisticated, minimal, or warm—complete with curated hashtags.",
                            },
                            {
                                icon: "mail",
                                title: "Client Email Automation",
                                desc: "Compose emails that feel personal and high-touch. Keep your sophisticated clientele engaged with market insights that matter.",
                            },
                        ].map((feature) => (
                            <div
                                key={feature.title}
                                className="group relative bg-[var(--color-midnight)] p-10 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] hover:shadow-glow transition-all duration-500 border border-white/5 hover:border-[var(--color-gold)]/30"
                            >
                                <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-[var(--color-gold)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                <div className="mb-8 inline-flex items-center justify-center text-[var(--color-cream)]/80 group-hover:text-[var(--color-gold)] transition-colors">
                                    <span className="material-symbols-outlined text-4xl font-light">
                                        {feature.icon}
                                    </span>
                                </div>
                                <h3 className="mb-4 font-serif text-2xl text-[var(--color-cream)] group-hover:text-white transition-colors">
                                    {feature.title}
                                </h3>
                                <p className="text-[var(--color-cream)]/50 font-light leading-relaxed group-hover:text-[var(--color-cream)]/70 transition-colors">
                                    {feature.desc}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ===== PRICING ===== */}
            <section
                id="pricing"
                className="bg-[var(--color-midnight)] py-32 relative overflow-hidden border-t border-[var(--color-border-dark)]"
            >
                <div className="absolute top-0 right-0 -mt-20 -mr-20 w-96 h-96 bg-[var(--color-gold)]/5 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 -mb-20 -ml-20 w-96 h-96 bg-blue-900/10 rounded-full blur-3xl pointer-events-none" />
                <div className="mx-auto max-w-7xl px-6 lg:px-12 relative z-10">
                    <div className="text-center mb-20">
                        <h2 className="font-serif text-4xl text-[var(--color-cream)] mb-6">
                            Choose Your Plan
                        </h2>
                        <p className="text-[var(--color-cream)]/60 font-light">
                            Select the level of service that suits your portfolio.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
                        {/* Starter */}
                        <div className="bg-[var(--color-midnight-card)]/50 backdrop-blur-sm border border-white/5 p-8 lg:p-10 hover:bg-[var(--color-midnight-card)] transition-colors duration-300">
                            <h3 className="font-serif text-xl text-[var(--color-cream)] mb-2">
                                Starter
                            </h3>
                            <p className="text-sm text-[var(--color-cream)]/50 mb-8 font-light">
                                For emerging talent.
                            </p>
                            <div className="flex items-baseline gap-1 mb-8">
                                <span className="text-4xl font-serif text-[var(--color-gold)]">
                                    $29
                                </span>
                                <span className="text-sm text-[var(--color-cream)]/40">
                                    /mo
                                </span>
                            </div>
                            <ul className="space-y-4 mb-8 text-sm text-[var(--color-cream)]/70 font-light">
                                <li className="flex items-center gap-3">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-gold)]" />
                                    5 Boutique Listings
                                </li>
                                <li className="flex items-center gap-3">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-gold)]" />
                                    Standard Narratives
                                </li>
                                <li className="flex items-center gap-3">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-gold)]" />
                                    Email Concierge
                                </li>
                            </ul>
                            <a
                                className="block w-full py-3 border border-white/10 text-center text-xs font-bold uppercase tracking-widest text-[var(--color-cream)] hover:bg-white hover:text-[var(--color-midnight)] transition-all"
                                href="#"
                            >
                                Select Starter
                            </a>
                        </div>
                        {/* Professional */}
                        <div className="bg-[var(--color-midnight-card)] text-[var(--color-cream)] p-8 lg:p-12 relative shadow-2xl scale-105 transform z-10 border border-[var(--color-gold)]/30">
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-[var(--color-gold)] text-[var(--color-midnight)] px-4 py-1 text-[10px] font-bold uppercase tracking-widest shadow-glow">
                                Most Popular
                            </div>
                            <h3 className="font-serif text-2xl text-white mb-2">
                                Professional
                            </h3>
                            <p className="text-sm text-white/50 mb-8 font-light">
                                For the established professional.
                            </p>
                            <div className="flex items-baseline gap-1 mb-8">
                                <span className="text-5xl font-serif text-[var(--color-gold)]">
                                    $59
                                </span>
                                <span className="text-sm text-white/40">/mo</span>
                            </div>
                            <ul className="space-y-4 mb-10 text-sm text-white/80 font-light">
                                {[
                                    "Unlimited Portfolio",
                                    "Advanced Style Models",
                                    "Social Automation Suite",
                                    "Priority Access",
                                ].map((item) => (
                                    <li key={item} className="flex items-center gap-3">
                                        <span className="material-symbols-outlined text-[var(--color-gold)] text-sm">
                                            check_circle
                                        </span>
                                        {item}
                                    </li>
                                ))}
                            </ul>
                            <a
                                className="block w-full py-4 bg-[var(--color-gold)] text-[var(--color-midnight)] text-center text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-[var(--color-midnight)] hover:shadow-glow transition-all"
                                href="#"
                            >
                                Join Professional
                            </a>
                        </div>
                        {/* Agency */}
                        <div className="bg-[var(--color-midnight-card)]/50 backdrop-blur-sm border border-white/5 p-8 lg:p-10 hover:bg-[var(--color-midnight-card)] transition-colors duration-300">
                            <h3 className="font-serif text-xl text-[var(--color-cream)] mb-2">
                                Agency
                            </h3>
                            <p className="text-sm text-[var(--color-cream)]/50 mb-8 font-light">
                                For brokerages and teams.
                            </p>
                            <div className="flex items-baseline gap-1 mb-8">
                                <span className="text-4xl font-serif text-[var(--color-gold)]">
                                    $199
                                </span>
                                <span className="text-sm text-[var(--color-cream)]/40">
                                    /mo
                                </span>
                            </div>
                            <ul className="space-y-4 mb-8 text-sm text-[var(--color-cream)]/70 font-light">
                                <li className="flex items-center gap-3">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-gold)]" />
                                    5+ Seats
                                </li>
                                <li className="flex items-center gap-3">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-gold)]" />
                                    Custom Brand Voice
                                </li>
                                <li className="flex items-center gap-3">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-gold)]" />
                                    API Integration
                                </li>
                            </ul>
                            <a
                                className="block w-full py-3 border border-white/10 text-center text-xs font-bold uppercase tracking-widest text-[var(--color-cream)] hover:bg-white hover:text-[var(--color-midnight)] transition-all"
                                href="#"
                            >
                                Inquire Agency
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            {/* ===== CTA ===== */}
            <section className="relative py-32 bg-[#0A0B0E] overflow-hidden border-t border-[var(--color-border-dark)]">
                <div className="absolute top-0 left-1/4 w-px h-full bg-gradient-to-b from-transparent via-[var(--color-gold)]/20 to-transparent" />
                <div className="absolute top-0 right-1/4 w-px h-full bg-gradient-to-b from-transparent via-[var(--color-gold)]/20 to-transparent" />
                <div className="mx-auto max-w-4xl px-6 text-center relative z-10">
                    <h2 className="font-serif text-4xl lg:text-6xl text-[var(--color-cream)] mb-8">
                        Ready to redefine your presence?
                    </h2>
                    <p className="text-lg text-white/60 font-light mb-12 max-w-2xl mx-auto">
                        Join the vanguard of real estate professionals using AI to curate,
                        not just create. Experience the difference of GenEstate.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                        <Link
                            href="/generate"
                            className="px-10 py-4 bg-[var(--color-gold)] text-[var(--color-midnight)] text-sm font-bold uppercase tracking-widest hover:bg-white hover:text-[var(--color-midnight)] transition-all shadow-glow hover:shadow-lg hover:-translate-y-1"
                        >
                            Start Generating Now
                        </Link>
                        <a
                            className="text-sm font-medium text-white/60 hover:text-[var(--color-gold)] uppercase tracking-wider border-b border-transparent hover:border-[var(--color-gold)] pb-1 transition-all"
                            href="#"
                        >
                            View Sample Works
                        </a>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
}
