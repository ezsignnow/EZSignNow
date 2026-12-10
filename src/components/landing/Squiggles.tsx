/**
 * Original hand-drawn line doodles used as section decoration
 * (Wave-inspired playful accents, drawn for EZSignNow).
 */
type Props = { className?: string; variant?: "hero" | "cta" };

export function Squiggles({ className = "", variant = "hero" }: Props) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {/* Loop-de-loop signature stroke, lilac */}
      <svg
        className={variant === "hero" ? "absolute -left-10 top-24 hidden w-56 lg:block" : "absolute -left-6 top-8 w-40"}
        viewBox="0 0 220 120"
        fill="none"
      >
        <path
          d="M6 88c26-6 40-40 30-52-11-13-30 10-14 30 18 22 52 8 64-14 9-17-2-30-13-22-14 10 2 44 30 44 30 0 40-30 64-34 20-3 32 14 44 24"
          stroke="#e8aaff"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {/* Zig-zag spark, carrot */}
      <svg
        className={variant === "hero" ? "absolute right-[6%] top-10 hidden w-20 lg:block" : "absolute right-10 top-6 w-14"}
        viewBox="0 0 80 60"
        fill="none"
      >
        <path d="M4 40 18 14l12 30 12-30 12 30 12-30 8 16" stroke="#fd6f00" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {/* Underline swoosh, powder blue */}
      <svg
        className={variant === "hero" ? "absolute bottom-10 right-[38%] hidden w-44 lg:block" : "absolute bottom-6 right-6 w-36"}
        viewBox="0 0 180 40"
        fill="none"
      >
        <path d="M4 26c30-18 60-18 86-4s58 14 86-8" stroke="#76c3fc" strokeWidth="7" strokeLinecap="round" />
      </svg>
      {/* Dotted circle, navy */}
      <svg
        className={variant === "hero" ? "absolute bottom-24 right-[3%] hidden w-14 lg:block" : "absolute bottom-8 left-12 w-10"}
        viewBox="0 0 50 50"
        fill="none"
      >
        <circle cx="25" cy="25" r="20" stroke="#0b1b3f" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" />
      </svg>
    </div>
  );
}
