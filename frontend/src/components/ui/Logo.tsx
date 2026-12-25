export default function Logo({ className = "" }: { className?: string }) {
    return (
        <span className={`inline-flex items-center gap-2.5 text-xl font-bold tracking-tight ${className}`}>
            <svg viewBox="0 0 24 32" className="h-7 w-auto" aria-hidden="true">
                <path d="M0 32V12a12 12 0 0 1 24 0v20z" fill="#0b5563" />
                <path d="M4 32V12a8 8 0 0 1 16 0v20z" fill="#ffc53d" />
                <circle cx="16" cy="20" r="1.8" fill="#12262e" />
            </svg>
            GenEstate
        </span>
    );
}
