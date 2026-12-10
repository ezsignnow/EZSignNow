import { useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCheck, faChevronDown, faGift } from "@fortawesome/free-solid-svg-icons";
import { activePromo, promoLastDayLabel, savePendingPromo } from "@/lib/promotions";
import { Squiggles } from "./Squiggles";

const PLANS = [
  {
    title: "Free",
    monthly: 0,
    annual: 0,
    desc: "For occasional agreements.",
    features: ["3 documents a month", "1 sender", "All field types", "Audit trail and certificate", "PDF tools"],
    cta: "Start free",
  },
  {
    title: "Personal Pro",
    monthly: 3,
    annual: 2,
    desc: "For freelancers and solo professionals.",
    features: [
      "Unlimited documents",
      "1 sender",
      "Signing order and copy recipients",
      "Templates with signing links",
      "Access codes for signers",
      "Collect payments with Stripe",
    ],
    cta: "Go Pro",
    popular: true,
  },
  {
    title: "Business",
    monthly: 5,
    annual: 4,
    desc: "For teams that send every week.",
    features: [
      "Everything in Personal Pro",
      "Multiple senders",
      "Shared team templates",
      "Your company logo",
      "In-person kiosk signing",
    ],
    cta: "Start free trial",
  },
];

export function HomePricing() {
  const [annual, setAnnual] = useState(true);
  const promo = activePromo();
  return (
    <section id="pricing" className="border-t border-slate-200/70 bg-[#f9f4f1] py-24 dark:border-slate-800 dark:bg-slate-950/40">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0040ff]">Pricing</p>
          <h2 className="font-heading text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Simple pricing, per sender
          </h2>
          <p className="mt-4 text-slate-600 dark:text-slate-300">Signers never pay and never need an account.</p>

          <div className="mx-auto mt-8 flex w-fit items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900" role="radiogroup" aria-label="Billing period">
            {[
              { v: false, l: "Monthly" },
              { v: true, l: "Annual" },
            ].map((o) => (
              <button
                key={o.l}
                role="radio"
                aria-checked={annual === o.v}
                onClick={() => setAnnual(o.v)}
                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  annual === o.v ? "bg-[#0040ff] text-white shadow-sm" : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {o.l}
                {o.v && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${annual ? "bg-white/20" : "bg-[#2a5cff]/15 text-[#0033cc]"}`}>
                    Save 20%
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {PLANS.map((p) => {
            const price = annual ? p.annual : p.monthly;
            const dealHere = promo && promo.plan === p.title ? promo : null;
            return (
              <div
                key={p.title}
                className={`relative flex flex-col rounded-2xl border bg-white p-8 dark:bg-slate-900 ${
                  p.popular
                    ? "border-[#0040ff] shadow-[0_20px_60px_-20px_rgba(71,124,19,0.45)] ring-1 ring-[#0040ff]"
                    : "border-slate-200 shadow-sm dark:border-slate-800"
                }`}
              >
                {p.popular && (
                  <span className="absolute -top-3 left-8 rounded-full bg-[#0040ff] px-3 py-1 text-[11px] font-semibold text-white">
                    Most popular
                  </span>
                )}
                {dealHere && (
                  <span className="absolute -top-3 left-8 inline-flex items-center gap-1.5 rounded-full bg-[#b45309] px-3 py-1 text-[11px] font-semibold text-white">
                    <FontAwesomeIcon icon={faGift} className="h-3 w-3" />
                    Thanksgiving: {dealHere.freeMonths} months free
                  </span>
                )}
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{p.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{p.desc}</p>
                <p className="mt-6 flex items-baseline gap-1">
                  <span className="font-heading text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">${price}</span>
                  <span className="text-sm text-slate-500">/ sender / month</span>
                </p>
                <p className="mt-1 h-4 text-xs text-slate-400">{price > 0 && annual ? "Billed yearly" : ""}</p>
                {dealHere && (
                  <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    Free for your first {dealHere.freeMonths} months with code{" "}
                    <span className="font-mono font-bold tracking-wider">{dealHere.code}</span>. Offer ends {promoLastDayLabel(dealHere)}.
                  </p>
                )}
                <Link
                  to={dealHere ? `/try-trial?promo=${dealHere.code}` : "/try-for-free"}
                  onClick={dealHere ? () => savePendingPromo(dealHere.code) : undefined}
                  className={`mt-6 inline-flex h-11 items-center justify-center rounded-lg text-sm font-semibold transition ${
                    p.popular
                      ? "bg-[#0040ff] text-white hover:bg-[#0033cc]"
                      : "border border-slate-300 text-slate-800 hover:border-[#0040ff] hover:text-[#0033cc] dark:border-slate-700 dark:text-slate-100"
                  }`}
                >
                  {dealHere ? `Claim ${dealHere.freeMonths} months free` : p.cta}
                </Link>
                <ul className="mt-8 space-y-3 border-t border-slate-100 pt-6 dark:border-slate-800">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-3 text-sm text-slate-700 dark:text-slate-300">
                      <FontAwesomeIcon icon={faCheck} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0040ff]" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <p className="mt-10 text-center text-sm text-slate-500">
          Switching from signNow?{" "}
          <Link to="/compare/signnow" className="font-semibold text-[#0033cc] hover:underline dark:text-[#5c86ff]">
            See how we compare
          </Link>
          {" · "}
          <Link to="/forms" className="font-semibold text-[#0033cc] hover:underline dark:text-[#5c86ff]">
            Browse free form templates
          </Link>
        </p>
      </div>
    </section>
  );
}

export function HomeFaq({ faqs }: { faqs: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="bg-white py-24 dark:bg-background">
      <div className="container mx-auto grid max-w-6xl gap-12 px-4 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0040ff]">FAQ</p>
          <h2 className="font-heading text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Questions, answered
          </h2>
          <p className="mt-4 text-slate-600 dark:text-slate-300">
            Can't find what you need?{" "}
            <Link to="/support" className="font-semibold text-[#0033cc] hover:underline dark:text-[#5c86ff]">
              Contact support
            </Link>
            .
          </p>
        </div>
        <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q}>
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-6 py-5 text-left"
                >
                  <span className="font-semibold text-slate-900 dark:text-white">{f.q}</span>
                  <FontAwesomeIcon
                    icon={faChevronDown}
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180 text-[#0040ff]" : ""}`}
                  />
                </button>
                <div className={`grid transition-all duration-300 ${isOpen ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]"}`}>
                  <p className="overflow-hidden text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function HomeCta() {
  return (
    <section className="bg-white pb-24 dark:bg-background">
      <div className="container mx-auto max-w-6xl px-4">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#f9f4f1] px-8 py-20 text-center text-[#0b1b3f] dark:bg-slate-900 dark:text-white sm:px-16">
          <Squiggles variant="cta" />
          <h2 className="relative font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">Send your first document in minutes</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-slate-600 dark:text-slate-300">Free to start. No card required.</p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/try-for-free"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#0040ff] px-8 text-base font-semibold text-white shadow-sm transition hover:bg-[#0033cc]"
            >
              Create free account <FontAwesomeIcon icon={faArrowRight} className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/login"
              className="inline-flex h-12 items-center justify-center rounded-full border-2 border-[#0b1b3f] px-8 text-base font-semibold text-[#0b1b3f] transition hover:bg-[#0b1b3f] hover:text-white dark:border-white dark:text-white"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
