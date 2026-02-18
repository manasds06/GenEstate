export default function Footer() {
    return (
        <footer className="bg-[var(--color-midnight)] text-white/80 py-20 border-t border-[var(--color-border-dark)]">
            <div className="mx-auto max-w-7xl px-6 lg:px-12">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
                    <div className="col-span-1 md:col-span-2">
                        <span className="font-serif text-2xl font-bold tracking-tight text-white mb-6 block">
                            GenEstate.
                        </span>
                        <p className="text-sm text-white/40 max-w-xs font-light leading-relaxed">
                            The #1 AI content tool for modern real estate professionals.
                        </p>
                    </div>
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-[var(--color-gold)] mb-6">
                            Platform
                        </h4>
                        <ul className="space-y-4 text-sm font-light text-white/50">
                            <li>
                                <a className="hover:text-white transition-colors" href="#">
                                    Narratives
                                </a>
                            </li>
                            <li>
                                <a className="hover:text-white transition-colors" href="#">
                                    Social Suite
                                </a>
                            </li>
                            <li>
                                <a className="hover:text-white transition-colors" href="#">
                                    Email Campaigns
                                </a>
                            </li>
                            <li>
                                <a className="hover:text-white transition-colors" href="#">
                                    Pricing
                                </a>
                            </li>
                        </ul>
                    </div>
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-widest text-[var(--color-gold)] mb-6">
                            Company
                        </h4>
                        <ul className="space-y-4 text-sm font-light text-white/50">
                            <li>
                                <a className="hover:text-white transition-colors" href="#">
                                    Our Story
                                </a>
                            </li>
                            <li>
                                <a className="hover:text-white transition-colors" href="#">
                                    Journal
                                </a>
                            </li>
                            <li>
                                <a className="hover:text-white transition-colors" href="#">
                                    Contact
                                </a>
                            </li>
                            <li>
                                <a className="hover:text-white transition-colors" href="#">
                                    Legal
                                </a>
                            </li>
                        </ul>
                    </div>
                </div>
                <div className="border-t border-white/5 pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
                    <p className="text-xs text-white/30 font-light">
                        © 2025 GenEstate Inc. All rights reserved.
                    </p>
                    <div className="flex gap-6">
                        <a
                            className="text-white/30 hover:text-[var(--color-gold)] transition-colors"
                            href="#"
                            aria-label="Instagram"
                        >
                            <svg
                                className="h-5 w-5"
                                fill="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    fillRule="evenodd"
                                    clipRule="evenodd"
                                    d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.944 2.013 9.284 2 11.714 2h.601zm0 1.962h-3.21c-2.612 0-2.938.01-3.65.045-.636.03-1.08.136-1.428.27-.456.177-.84.42-1.156.736-.316.316-.56.7-.736 1.156-.134.348-.24.792-.27 1.428-.035.712-.045 1.038-.045 3.651v3.21c0 2.612.01 2.938.045 3.65.03.636.136 1.08.27 1.428.177.456.42.84.736 1.156.316.316.7.56 1.156.736.348.134.792.24 1.428.27.712.035 1.038.045 3.651.045h3.21c2.612 0 2.938-.01 3.65-.045.636-.03 1.08-.136 1.428-.27.456-.177.84-.42 1.156-.736.316-.316.56-.7.736-1.156.134-.348.24-.792.27-1.428.035-.712.045-1.038.045-3.651v-3.21c0-2.612-.01-2.938-.045-3.65-.03-.636-.136-1.08-.27-1.428-.177-.456-.42-.84-.736-1.156-.316-.316-.7-.56-1.156-.736-.348-.134-.792-.24-1.428-.27-.712-.035-1.038-.045-3.651-.045zM12.315 6.82a5.495 5.495 0 110 10.99 5.495 5.495 0 010-10.99zm0 1.962a3.532 3.532 0 100 7.065 3.532 3.532 0 000-7.065zm5.728-2.65a1.308 1.308 0 110 2.615 1.308 1.308 0 010-2.615z"
                                />
                            </svg>
                        </a>
                        <a
                            className="text-white/30 hover:text-[var(--color-gold)] transition-colors"
                            href="#"
                            aria-label="LinkedIn"
                        >
                            <svg
                                className="h-5 w-5"
                                fill="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    fillRule="evenodd"
                                    clipRule="evenodd"
                                    d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"
                                />
                            </svg>
                        </a>
                    </div>
                </div>
            </div>
        </footer>
    );
}
