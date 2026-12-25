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
                                <a href="#features" className="px-6 py-4 text-sm font-semibold text-[var(--color-cream)]/80 hover:text-[var(--color-gold)] transition-colors">
                                    See How It Works
                                </a>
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
                            Enter the facts once. Each piece is checked against them, and
                            claims they do not support are rewritten or flagged for you.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {[
                            {
                                icon: "edit_note",
                                title: "Listing Descriptions",
                                desc: "An MLS description written from the details you enter, in the style and tone you choose.",
                            },
                            {
                                icon: "auto_awesome",
                                title: "Social Media Posts",
                                desc: "An Instagram caption for the same listing, with hashtags and your brokerage sign-off.",
                            },
                            {
                                icon: "mail",
                                title: "Outreach Emails",
                                desc: "A short email with a subject line, ready to personalise and send yourself.",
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
                    <div className="text-center mb-16">
                        <h2 className="font-serif text-4xl text-[var(--color-cream)] mb-6">Start free</h2>
                        <p className="text-[var(--color-cream)]/60 font-light">
                            Every account begins with 50 credits. Paid plans are not available yet.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto mb-12">
                        {[
                            { cost: "1 credit", what: "One listing: MLS description, Instagram caption and email" },
                            { cost: "5 credits", what: "One virtually staged room photo" },
                        ].map((item) => (
                            <div key={item.cost} className="bg-[var(--color-midnight-card)]/50 border border-white/5 p-8">
                                <p className="text-3xl font-serif text-[var(--color-gold)] mb-3">{item.cost}</p>
                                <p className="text-sm text-[var(--color-cream)]/70 font-light">{item.what}</p>
                            </div>
                        ))}
                    </div>
                    <p className="text-center text-sm text-[var(--color-cream)]/60 mb-10">If a generation fails, it costs nothing.</p>
                    <div className="text-center">
                        <Link href="/signup" className="inline-block px-10 py-4 border border-[var(--color-gold)]/40 text-[var(--color-gold)] text-xs font-bold uppercase tracking-widest hover:bg-[var(--color-gold)] hover:text-[var(--color-midnight)] transition-colors">
                            Create an account
                        </Link>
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
                        Create your first listing in a few minutes.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                        <Link
                            href="/generate"
                            className="px-10 py-4 bg-[var(--color-gold)] text-[var(--color-midnight)] text-sm font-bold uppercase tracking-widest hover:bg-white hover:text-[var(--color-midnight)] transition-all shadow-glow hover:shadow-lg hover:-translate-y-1"
                        >
                            Start Generating Now
                        </Link>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
}
