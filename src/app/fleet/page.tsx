import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Snowflake, Wifi, Zap, Camera, BedDouble, Droplets, MapPin, Sun } from "lucide-react";

export const metadata = {
  title: "Our Fleet | Rethanesh Bus Service",
  description: "Explore Rethanesh Bus Service's premium fleet of AC Sleeper and AC Seater coaches.",
};

const BUSES = [
  {
    src: "/assets/fleet-1.png",
    name: "Rethanesh Garuda",
    type: "AC Sleeper (2+1)",
    seats: 36,
    amenities: ["AC", "WiFi", "Charging", "Blanket", "CCTV", "GPS", "ReadingLight", "Water"],
    description: "Our flagship overnight sleeper coach with plush 2+1 berths, individual curtains, and premium comfort for long-distance travel.",
  },
  {
    src: "/assets/fleet-2.png",
    name: "Rethanesh Falcon",
    type: "AC Seater (2x2)",
    seats: 42,
    amenities: ["AC", "WiFi", "Charging", "CCTV", "GPS", "Water"],
    description: "Spacious 2x2 push-back seater coach ideal for day trips and business travel with ample legroom.",
  },
  {
    src: "/assets/fleet-3.png",
    name: "Rethanesh Eagle",
    type: "AC Sleeper (2+1)",
    seats: 36,
    amenities: ["AC", "WiFi", "Charging", "Blanket", "CCTV", "GPS", "ReadingLight", "Water"],
    description: "Premium sleeper coach with dual-zone climate control and individual reading lights for a restful overnight journey.",
  },
  {
    src: "/assets/fleet-4-v3.png",
    name: "Rethanesh Phoenix",
    type: "AC Seater (2x2)",
    seats: 42,
    amenities: ["AC", "WiFi", "Charging", "CCTV", "GPS", "Water"],
    description: "Modern seater coach with ergonomic seats, USB charging at every seat, and live GPS tracking.",
  },
];

const AMENITY_META: Record<string, { label: string; icon: React.ElementType }> = {
  AC: { label: "Climate AC", icon: Snowflake },
  WiFi: { label: "Free Wi-Fi", icon: Wifi },
  Charging: { label: "USB Charging", icon: Zap },
  CCTV: { label: "CCTV", icon: Camera },
  GPS: { label: "Live GPS", icon: MapPin },
  Blanket: { label: "Blanket", icon: BedDouble },
  Water: { label: "Water", icon: Droplets },
  ReadingLight: { label: "Reading Light", icon: Sun },
};

export default function FleetPage() {
  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <div className="bg-navy py-12 px-4 text-center">
        <span className="text-xs font-bold uppercase tracking-widest text-skybrand">Premium Coaches</span>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-white mt-2">Our Fleet</h1>
        <p className="text-slate-300 text-sm mt-2 max-w-xl mx-auto">
          4 modern coaches maintained to airline-grade comfort standards — safe, clean, and always on time.
        </p>
      </div>

      {/* Fleet Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        {BUSES.map((bus, i) => (
          <div
            key={bus.name}
            className={`bg-white rounded-2xl shadow-soft border border-slate-100 overflow-hidden flex flex-col ${i % 2 === 0 ? "lg:flex-row" : "lg:flex-row-reverse"}`}
          >
            <div className="relative w-full lg:w-[45%] aspect-[16/10] lg:aspect-auto shrink-0 overflow-hidden">
              <Image
                src={bus.src}
                alt={bus.name}
                fill
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="p-6 sm:p-8 flex flex-col justify-center gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-skybrand">{bus.type}</span>
                <h2 className="font-heading text-2xl font-bold text-navy mt-1">{bus.name}</h2>
                <p className="text-slate-600 text-sm mt-2 leading-relaxed">{bus.description}</p>
              </div>
              <div className="flex items-center gap-2 text-sm font-semibold text-navy">
                <span className="bg-skybrand/10 text-skybrand px-3 py-1 rounded-full text-xs font-bold">{bus.seats} Seats</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {bus.amenities.map((key) => {
                  const meta = AMENITY_META[key];
                  if (!meta) return null;
                  const Icon = meta.icon;
                  return (
                    <span key={key} className="inline-flex items-center gap-1.5 bg-surface border border-slate-200 text-navy text-xs font-medium px-3 py-1.5 rounded-full">
                      <Icon className="h-3.5 w-3.5 text-skybrand" />
                      {meta.label}
                    </span>
                  );
                })}
              </div>
              <Link
                href={`/booking/search?from=Coimbatore&to=Chennai`}
                className="inline-flex items-center gap-2 self-start rounded-xl bg-navy hover:bg-redbrand text-white text-sm font-semibold px-5 py-2.5 transition-colors"
              >
                Book This Bus <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
