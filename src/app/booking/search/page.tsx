"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  Star,
  Clock,
  MapPin,
  SlidersHorizontal,
  ArrowRight,
  Snowflake,
  Wifi,
  Zap,
  ShieldCheck,
  Bus as BusIcon,
} from "lucide-react";
import { BookingStepper } from "@/components/BookingStepper";
import { BookingSearchWidget } from "@/components/BookingSearchWidget";
import { BUS_TYPE_LABELS } from "@/lib/constants";
import { formatDateDisplay, formatDuration, formatINR, formatTime12h, getTodayISO } from "@/lib/utils";

interface SearchTrip {
  id: string;
  travelDate: string;
  departureTime: string;
  arrivalTime: string;
  arrivalNextDay: boolean;
  baseFare: number;
  availableSeats: number;
  totalSeats: number;
  bus: {
    id: string;
    name: string;
    busNumber: string;
    busType: string;
    layoutType: string;
    amenities: string[];
    imageUrl: string;
    imageFocus: string;
    rating: number;
    reviewCount: number;
  };
  route: {
    origin: string;
    destination: string;
    distanceKm: number;
    durationMins: number;
    boardingPoints: { name: string }[];
    droppingPoints: { name: string }[];
  };
}

function SearchResultsContent() {
  const sp = useSearchParams();
  const from = sp.get("from") || "Coimbatore";
  const to = sp.get("to") || "Chennai";
  const date = sp.get("date") || getTodayISO();
  const passengers = Number(sp.get("passengers") || 1);
  const initialBusType = sp.get("busType") || "";

  const [trips, setTrips] = useState<SearchTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [busType, setBusType] = useState(initialBusType);
  const [departureSlot, setDepartureSlot] = useState("");
  const [amenity, setAmenity] = useState("");
  const [maxPrice, setMaxPrice] = useState(2000);
  const [sortBy, setSortBy] = useState("departure_asc");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSearchError(null);
    const q = new URLSearchParams({
      from,
      to,
      date,
      sortBy,
      ...(busType ? { busType } : {}),
      ...(departureSlot ? { departureSlot } : {}),
      ...(amenity ? { amenity } : {}),
      ...(maxPrice < 2000 ? { maxPrice: String(maxPrice) } : {}),
    });

    fetch(`/api/trips/search?${q.toString()}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) {
          throw new Error(json?.error || "Failed to search buses");
        }
        return json;
      })
      .then((json) => {
        if (active) setTrips(json.trips || []);
      })
      .catch((err) => {
        if (active) {
          setTrips([]);
          setSearchError(err instanceof Error ? err.message : "Failed to load buses");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [from, to, date, busType, departureSlot, amenity, maxPrice, sortBy]);

  return (
    <div className="min-h-screen bg-surface pb-16">
      <BookingStepper current="search" />

      {/* Top Search Bar */}
      <div className="bg-navy py-5 px-4">
        <div className="max-w-7xl mx-auto">
          <BookingSearchWidget
            compact
            initialFrom={from}
            initialTo={to}
            initialDate={date}
            initialPassengers={passengers}
          />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold text-navy">
              {from} → {to}
            </h1>
            <p className="text-sm text-slate-500">
              {formatDateDisplay(date)} • {trips.length} bus{trips.length === 1 ? "" : "es"} found
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="sort-select" className="text-xs font-semibold text-slate-600">
              Sort by:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-navy focus:ring-2 focus:ring-skybrand"
            >
              <option value="departure_asc">Earliest Departure</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating_desc">Highest Rated</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Filters Sidebar */}
          <aside className="lg:col-span-3 space-y-5">
            <div className="bg-white rounded-2xl p-5 shadow-soft border border-slate-100 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-bold text-base text-navy flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-skybrand" /> Filters
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setBusType("");
                    setDepartureSlot("");
                    setAmenity("");
                    setMaxPrice(2000);
                  }}
                  className="text-xs font-semibold text-redbrand hover:underline"
                >
                  Reset
                </button>
              </div>

              {/* Bus Type */}
              <div>
                <p className="text-xs font-bold uppercase text-slate-500 mb-2">Bus Type</p>
                <div className="space-y-1.5">
                  {[
                    { val: "", label: "All Coaches" },
                    { val: "AC_SLEEPER", label: "AC Sleeper (2+1)" },
                    { val: "AC_SEATER", label: "AC Seater (2+2)" },
                    { val: "NON_AC_SEATER", label: "Non-AC Seater" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setBusType(opt.val)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition ${
                        busType === opt.val
                          ? "bg-navy text-white"
                          : "bg-surface text-navy hover:bg-skybrand-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Departure Time */}
              <div>
                <p className="text-xs font-bold uppercase text-slate-500 mb-2">Departure Time</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { val: "", label: "Any Time" },
                    { val: "MORNING", label: "5AM - 12PM" },
                    { val: "AFTERNOON", label: "12PM - 5PM" },
                    { val: "EVENING", label: "5PM - 9PM" },
                    { val: "NIGHT", label: "After 9PM" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setDepartureSlot(opt.val)}
                      className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold transition ${
                        departureSlot === opt.val
                          ? "bg-skybrand text-white"
                          : "bg-surface text-navy hover:bg-skybrand-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Max Price */}
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                  <span>MAX FARE</span>
                  <span className="text-navy">{maxPrice >= 2000 ? "Any" : formatINR(maxPrice)}</span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={2000}
                  step={50}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-redbrand"
                />
              </div>

              {/* Amenities */}
              <div>
                <p className="text-xs font-bold uppercase text-slate-500 mb-2">Amenities</p>
                <div className="flex flex-wrap gap-1.5">
                  {["AC", "WiFi", "Charging", "Blanket", "GPS"].map((am) => (
                    <button
                      key={am}
                      type="button"
                      onClick={() => setAmenity(amenity === am ? "" : am)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                        amenity === am
                          ? "bg-navy text-white border-navy"
                          : "bg-white text-slate-600 border-slate-200 hover:border-skybrand"
                      }`}
                    >
                      {am}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* Results List */}
          <div className="lg:col-span-9 space-y-4">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 rounded-2xl bg-white p-5 shadow-soft animate-pulse flex gap-5"
                >
                  <div className="w-44 h-full bg-slate-200 rounded-xl hidden sm:block" />
                  <div className="flex-1 space-y-3">
                    <div className="h-5 w-1/3 bg-slate-200 rounded" />
                    <div className="h-4 w-2/3 bg-slate-100 rounded" />
                    <div className="h-8 w-1/4 bg-slate-200 rounded mt-6" />
                  </div>
                </div>
              ))
            ) : searchError ? (
              <div className="bg-white rounded-2xl p-10 text-center shadow-soft border border-red-200 space-y-3">
                <BusIcon className="h-12 w-12 text-redbrand mx-auto" />
                <h3 className="font-heading font-bold text-xl text-navy">
                  Unable to load scheduled buses
                </h3>
                <p className="text-sm text-red-600 max-w-md mx-auto">
                  {searchError}
                </p>
              </div>
            ) : trips.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center shadow-soft border border-slate-100 space-y-3">
                <BusIcon className="h-12 w-12 text-skybrand mx-auto" />
                <h3 className="font-heading font-bold text-xl text-navy">
                  No scheduled buses found for this filter
                </h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Try clearing filters or searching popular routes like Coimbatore → Chennai,
                  Bangalore, Madurai, Salem, or Tirupur.
                </p>
              </div>
            ) : (
              trips.map((trip) => {
                const enoughSeats = trip.availableSeats >= passengers;
                return (
                  <div
                    key={trip.id}
                    className="bg-white rounded-2xl shadow-soft border border-slate-100 hover:border-skybrand/60 transition-all overflow-hidden"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12">
                      {/* Bus Image */}
                      <div className="md:col-span-3 relative min-h-[180px] bg-navy">
                        <Image
                          src={trip.bus.imageUrl || "/assets/buses.png"}
                          alt={trip.bus.name}
                          fill
                          sizes="(max-width: 768px) 100vw, 25vw"
                          className="object-cover object-center"
                        />
                        <span className="absolute bottom-2.5 left-2.5 bg-navy/90 text-white text-[10px] font-semibold px-2.5 py-1 rounded-lg">
                          {trip.bus.busNumber}
                        </span>
                      </div>

                      {/* Trip Details */}
                      <div className="md:col-span-6 p-5 flex flex-col justify-between gap-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="font-heading font-bold text-lg text-navy">
                              {trip.bus.name}
                            </h3>
                            <p className="text-xs font-semibold text-skybrand">
                              {BUS_TYPE_LABELS[trip.bus.busType] || trip.bus.busType}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold px-2.5 py-1">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {trip.bus.rating.toFixed(1)} ({trip.bus.reviewCount})
                          </span>
                        </div>

                        {/* Timings */}
                        <div className="flex items-center gap-4 py-2">
                          <div>
                            <p className="font-heading font-bold text-xl text-navy">
                              {formatTime12h(trip.departureTime)}
                            </p>
                            <p className="text-xs text-slate-500">{trip.route.origin}</p>
                          </div>

                          <div className="flex-1 flex flex-col items-center">
                            <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                              <Clock className="h-3 w-3 text-skybrand" />
                              {formatDuration(trip.route.durationMins)}
                            </span>
                            <div className="w-full h-[2px] bg-slate-200 relative my-1.5">
                              <div className="h-2 w-2 rounded-full bg-skybrand absolute -top-[3px] left-0" />
                              <div className="h-2 w-2 rounded-full bg-redbrand absolute -top-[3px] right-0" />
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {trip.route.boardingPoints[0]?.name} →{" "}
                              {trip.route.droppingPoints[0]?.name}
                            </span>
                          </div>

                          <div className="text-right">
                            <p className="font-heading font-bold text-xl text-navy">
                              {formatTime12h(trip.arrivalTime)}
                            </p>
                            <p className="text-xs text-slate-500">
                              {trip.route.destination}
                              {trip.arrivalNextDay && " (+1d)"}
                            </p>
                          </div>
                        </div>

                        {/* Amenities */}
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                          {trip.bus.amenities.slice(0, 5).map((am) => (
                            <span
                              key={am}
                              className="inline-flex items-center gap-1 bg-surface px-2 py-1 rounded-lg font-medium"
                            >
                              {am === "AC" && <Snowflake className="h-3 w-3 text-skybrand" />}
                              {am === "WiFi" && <Wifi className="h-3 w-3 text-skybrand" />}
                              {am === "Charging" && <Zap className="h-3 w-3 text-skybrand" />}
                              {am === "GPS" && <MapPin className="h-3 w-3 text-skybrand" />}
                              {am === "CCTV" && <ShieldCheck className="h-3 w-3 text-skybrand" />}
                              {am}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Price & CTA */}
                      <div className="md:col-span-3 bg-surface/70 p-5 border-t md:border-t-0 md:border-l border-slate-100 flex flex-row md:flex-col justify-between items-center md:items-end">
                        <div className="text-left md:text-right">
                          <p className="text-[11px] text-slate-500 uppercase font-semibold">
                            Starts from
                          </p>
                          <p className="font-heading font-extrabold text-2xl text-navy">
                            {formatINR(trip.baseFare)}
                          </p>
                          <p
                            className={`text-xs font-semibold mt-1 ${
                              trip.availableSeats <= 6 ? "text-redbrand" : "text-emerald-600"
                            }`}
                          >
                            {trip.availableSeats} of {trip.totalSeats} seats left
                          </p>
                        </div>

                        <Link
                          href={
                            enoughSeats
                              ? `/booking/seats/${trip.id}`
                              : "#"
                          }
                          aria-disabled={!enoughSeats}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-md transition ${
                            enoughSeats
                              ? "bg-redbrand hover:bg-redbrand-700"
                              : "bg-slate-400 cursor-not-allowed"
                          }`}
                        >
                          <span>{enoughSeats ? "Select Seats" : "Sold Out"}</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-navy">Loading buses...</div>}>
      <SearchResultsContent />
    </Suspense>
  );
}
