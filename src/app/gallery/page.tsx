import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Wifi, Zap, BedDouble } from "lucide-react";

export const metadata = {
  title: "Gallery | Rethanesh Bus Service",
  description: "Explore our fleet of premium AC Sleeper and Seater buses at Rethanesh Bus Service.",
};

const BUSES = [
  {
    src: "/assets/fleet-1.png",
    name: "Rethanesh Garuda",
    type: "AC Sleeper (2+1)",
    seats: 36,
    badge: "Most Popular",
    badgeColor: "bg-redbrand",
    desc: "Our flagship overnight sleeper with plush individual berths, privacy curtains, and dual-zone climate control. The first choice for Chennai & Bangalore night travel.",
    highlight: "Overnight Comfort",
  },
  {
    src: "/assets/fleet-2.png",
    name: "Rethanesh Falcon",
    type: "AC Seater (2x2)",
    seats: 42,
    badge: "Best Value",
    badgeColor: "bg-emerald-500",
    desc: "Spacious push-back seats with generous legroom, perfect for day trips to Madurai and Salem. USB charging at every seat keeps you powered throughout.",
    highlight: "Day Trip Favourite",
  },
  {
    src: "/assets/fleet-3.png",
    name: "Rethanesh Eagle",
    type: "AC Sleeper (2+1)",
    seats: 36,
    badge: "Premium",
    badgeColor: "bg-skybrand",
    desc: "Premium sleeper coach with individual reading lights, fresh blankets, and mineral water. Ideal for families and senior travellers seeking extra comfort.",
    highlight: "Family Favourite",
  },
  {
    src: "/assets/fleet-4-v3.png",
    name: "Rethanesh Phoenix",
    type: "AC Seater (2x2)",
    seats: 42,
    badge: "Corporate Pick",
    badgeColor: "bg-navy",
    desc: "Modern seater coach with onboard Wi-Fi, live GPS tracking, and CCTV security. The top pick for corporate teams and business travellers.",
    highlight: "Business Travel",
  },
];

const STATS = [
  { value: "4", label: "Premium Coaches" },
  { value: "156", label: "Seats Available Daily" },
  { value: "8+", label: "Routes Served" },
  { value: "100%", label: "AC & Wi-Fi Equipped" },
];

export default function GalleryPage() {
  return (
    <div className="min-h-screen bg-surface">

      {/* ── Header ── */}
      <div className="bg-navy py-14 px-4 text-center">
        <span className="text-xs font-bold uppercase tracking-widest text-skybrand">Visual Tour</span>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-white mt-2">Fleet Gallery</h1>
        <p className="text-slate-300 text-sm mt-2 max-w-lg mx-auto">
          Step inside our coaches — every seat tells a story of comfort, safety, and on-time travel.
        </p>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">

        {/* ── Hero Fleet Image ── */}
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-full max-w-4xl aspect-[16/7] rounded-2xl overflow-hidden shadow-card border-4 border-white group">
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-navy/80 backdrop-blur-sm text-white text-sm font-semibold px-5 py-1.5 rounded-full border border-white/20 whitespace-nowrap">
              All 4 Coaches
            </div>
            <Image
              src="/assets/buses.png"
              alt="Rethanesh Fleet — All 4 Coaches"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 896px"
              className="object-cover group-hover:scale-105 transition-transform duration-700"
            />
            {/* Bottom overlay */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-navy/90 to-transparent px-6 py-5">
              <p className="text-white font-heading font-bold text-lg">Rethanesh Bus Service</p>
              <p className="text-skybrand text-xs font-medium mt-0.5">Safe • Comfortable • On Time — Coimbatore, Tamil Nadu</p>
            </div>
          </div>

          {/* Stats strip */}
          <div className="w-full max-w-4xl grid grid-cols-2 sm:grid-cols-4 gap-4">
            {STATS.map((s) => (
              <div key={s.label} className="bg-navy rounded-xl px-4 py-4 text-center">
                <p className="font-heading text-2xl font-bold text-skybrand">{s.value}</p>
                <p className="text-slate-300 text-xs mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Section Label ── */}
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-skybrand">Meet the Fleet</span>
          <h2 className="font-heading text-2xl font-bold text-navy mt-1">Our Individual Coaches</h2>
        </div>

        {/* ── Bus Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
          {BUSES.map((bus) => (
            <div
              key={bus.src}
              className="group bg-white rounded-2xl overflow-hidden shadow-soft border border-slate-100 hover:shadow-card hover:border-skybrand/30 transition-all flex flex-col"
            >
              {/* Image */}
              <div className="relative aspect-[16/9] w-full overflow-hidden">
                <span className={`absolute top-3 left-3 z-10 ${bus.badgeColor} text-white text-[11px] font-bold px-3 py-1 rounded-full`}>
                  {bus.badge}
                </span>
                <Image
                  src={bus.src}
                  alt={bus.name}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>

              {/* Content */}
              <div className="p-5 flex flex-col gap-3 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-heading font-bold text-navy text-lg">{bus.name}</h3>
                    <p className="text-skybrand text-xs font-semibold mt-0.5">{bus.type} • {bus.seats} Seats</p>
                  </div>
                  <span className="text-xs bg-surface border border-slate-200 text-navy font-medium px-3 py-1 rounded-full shrink-0">
                    {bus.highlight}
                  </span>
                </div>

                <p className="text-slate-600 text-sm leading-relaxed">{bus.desc}</p>

                {/* Amenity icons */}
                <div className="flex items-center gap-3 pt-1">
                  <ShieldCheck className="h-4 w-4 text-skybrand" />
                  <Wifi className="h-4 w-4 text-skybrand" />
                  <Zap className="h-4 w-4 text-skybrand" />
                  {bus.type.includes("Sleeper") && <BedDouble className="h-4 w-4 text-skybrand" />}
                </div>

                <Link
                  href={`/booking/search?from=Coimbatore&to=Chennai`}
                  className="mt-auto inline-flex items-center gap-1.5 self-start text-sm font-semibold text-navy hover:text-redbrand transition-colors"
                >
                  Book a Seat <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* ── CTA Banner ── */}
        <div className="bg-navy rounded-2xl px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
          <div>
            <p className="font-heading text-xl font-bold text-white">Ready to travel with Rethanesh?</p>
            <p className="text-slate-300 text-sm mt-1">Book your seat online in under 2 minutes. Instant E-Ticket on your phone.</p>
          </div>
          <Link
            href="/booking/search?from=Coimbatore&to=Chennai"
            className="inline-flex items-center gap-2 rounded-full bg-redbrand hover:bg-redbrand-700 text-white font-semibold text-sm px-6 py-3 shadow-lg transition-all hover:scale-105 shrink-0"
          >
            Book Now <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

      </div>
    </div>
  );
}
