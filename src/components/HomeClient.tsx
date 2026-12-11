"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ShieldCheck,
  Armchair,
  Clock,
  Headphones,
  ArrowRight,
  Star,
  MapPin,
  ChevronDown,
  Phone,
  Mail,
  MessageCircle,
  CheckCircle2,
  Snowflake,
  Wifi,
  Zap,
  Camera,
} from "lucide-react";
import { BookingSearchWidget } from "./BookingSearchWidget";
import { EnquiryForm } from "./EnquiryForm";
import { COMPANY_INFO } from "@/lib/constants";

interface FleetBus {
  id: string;
  name: string;
  busNumber: string;
  busType: string;
  totalSeats: number;
  amenities: string;
  imageUrl: string;
  imageFocus: string;
  rating: number;
  reviewCount: number;
}

interface PopularRoute {
  id: string;
  origin: string;
  destination: string;
  distanceKm: number;
  durationMins: number;
  minFare: number;
}

const TESTIMONIALS = [
  {
    name: "Aravind Krishnan",
    route: "Coimbatore → Chennai",
    quote:
      "Booked the Garuda AC Sleeper for my parents. Spotlessly clean berths, smooth driving, and reached Koyambedu 15 minutes ahead of schedule!",
    rating: 5,
  },
  {
    name: "Divya Bharathi",
    route: "Coimbatore → Bangalore",
    quote:
      "Ladies-only seat filter and live GPS tracking gave me complete peace of mind for my late-night commute. Ticket & GST bill came instantly.",
    rating: 5,
  },
  {
    name: "Senthil Kumar",
    route: "Wedding Charter (Coimbatore - Madurai)",
    quote:
      "Hired two Rethanesh buses for our sister's wedding. Garlands, punctual pickup, and super courteous drivers. Truly trusted travel partners.",
    rating: 5,
  },
];

const FAQS = [
  {
    q: "What is Rethanesh Bus Service's cancellation & refund policy?",
    a: "Cancellations made more than 24 hours before departure receive a 75% refund; between 12 and 24 hours receive a 50% refund; less than 12 hours before departure are non-refundable. Approved refunds are automatically processed back to your original Razorpay payment source.",
  },
  {
    q: "How long are selected seats held during checkout?",
    a: "Once you select seats and proceed to passenger details, your seats are securely locked for 10 minutes with a live countdown timer so no one else can double-book them.",
  },
  {
    q: "Do I get a GST Tax Invoice for corporate reimbursement?",
    a: "Yes! Enter your optional Company Name and GSTIN on the Passenger Details step, and a GST-compliant Tax Invoice PDF (with CGST/SGST breakup) is immediately available for download.",
  },
  {
    q: "What ID proof is required while boarding?",
    a: "Please carry an original Aadhaar Card, Driving License, Passport, or Voter ID along with your digital or printed E-Ticket QR code.",
  },
  {
    q: "Can I book a full Rethanesh bus for weddings or pilgrimage tours?",
    a: "Yes! Use the Charter & Contact enquiry form below or message us on WhatsApp for instant fleet availability and customized quotes.",
  },
];

export function HomeClient(_props: {
  buses?: FleetBus[];
  popularRoutes?: PopularRoute[];
}) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div id="top" className="overflow-x-hidden">
      {/* ==================== HERO SECTION ==================== */}
      {/* Matches reference aesthetic, with layout change: LEFT = 4 Buses + Heading/Tagline/Badge; RIGHT = Floating Booking Card */}
      <section className="relative bg-gradient-to-b from-[#d8ebfa] via-[#e9f4fd] to-white pt-8 pb-24 sm:pt-12 sm:pb-28 overflow-hidden">
        {/* Subtle sky glow */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(25,167,232,0.18),_transparent_55%)] pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* LEFT COLUMN: Heading, Tagline, Script Badge + 4 Parked Rethanesh Buses */}
            <div
              className="lg:col-span-7 space-y-5 animate-[fadeUp_0.5s_ease_both]"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm sm:text-base font-medium italic text-navy/85">
                    Travel with Comfort... Reach with Confidence...
                  </p>
                  <h1 className="brand-italic text-4xl sm:text-5xl lg:text-[3.4rem] leading-[1.02] text-navy mt-1">
                    RETHANESH
                    <span className="flex items-center gap-3 text-redbrand text-2xl sm:text-3xl mt-1">
                      <span className="h-[3px] w-8 sm:w-12 bg-redbrand rounded-full inline-block" />
                      BUS SERVICE
                      <span className="h-[3px] w-8 sm:w-12 bg-redbrand rounded-full inline-block" />
                    </span>
                  </h1>
                  <p className="mt-2.5 text-sm sm:text-base font-semibold tracking-wide text-navy">
                    Safe <span className="text-redbrand mx-1.5">•</span> Comfortable{" "}
                    <span className="text-redbrand mx-1.5">•</span> On Time
                  </p>
                </div>

                {/* Script Badge ("Your Trusted Travel Partner") */}
                <div className="relative bg-white/80 backdrop-blur-sm border border-navy/10 rounded-2xl px-4 py-2.5 shadow-soft -rotate-2">
                  <div className="h-1 w-14 bg-navy rounded-full mb-1" />
                  <p className="font-script text-xl sm:text-2xl font-bold text-navy leading-none">
                    Your Trusted
                    <span className="block text-navy">Travel Partner</span>
                  </p>
                  <div className="h-1 w-20 bg-redbrand rounded-full mt-1.5 ml-auto" />
                </div>
              </div>

              {/* 4 Parked Rethanesh Buses Image (ONLY provided image) */}
              <div className="relative rounded-2xl overflow-hidden shadow-card border-4 border-white bg-navy">
                <div className="relative aspect-[16/9] w-full">
                  <Image
                    src="/assets/buses.png"
                    alt="Four Rethanesh Bus Service luxury blue coaches decorated with garlands"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    className="object-cover object-center"
                  />
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 bg-navy/85 backdrop-blur-md text-white px-4 py-2 rounded-xl border border-white/15">
                  <span className="text-xs sm:text-sm font-semibold flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    4 Modern Coaches • Live GPS &amp; CCTV Equipped
                  </span>
                  <span className="text-xs text-skybrand font-bold">
                    Coimbatore • Chennai • Bangalore • Madurai
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Floating "Book Your Journey" Dashboard Card */}
            <div className="lg:col-span-5 animate-[fadeUp_0.5s_0.1s_ease_both]">
              <BookingSearchWidget />
            </div>
          </div>
        </div>

        {/* Curved Navy Wave Divider with Red Swoosh (matching reference image) */}
        <div className="absolute bottom-0 left-0 right-0 pointer-events-none">
          <svg
            viewBox="0 0 1440 110"
            className="w-full h-14 sm:h-20 lg:h-24 block"
            preserveAspectRatio="none"
          >
            <path
              d="M0,45 C320,105 980,95 1440,12 L1440,110 L0,110 Z"
              fill="#0B1F4B"
            />
            <path
              d="M950,76 C1150,72 1320,44 1440,14 L1440,28 C1310,58 1130,84 920,84 Z"
              fill="#E50914"
            />
          </svg>
        </div>
      </section>

      {/* ==================== NAVY FEATURE STRIP ==================== */}
      <section className="bg-navy text-white pb-10 pt-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: ShieldCheck, title: "Safe & Secure Travel", sub: "CCTV, GPS & verified drivers" },
              { icon: Armchair, title: "Comfortable Seats", sub: "Plush 2+1 Sleepers & 2x2 Seaters" },
              { icon: Clock, title: "On-Time Departure", sub: "98.4% punctuality record" },
              { icon: Headphones, title: "24/7 Support", sub: "Instant WhatsApp & call desk" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3.5 rounded-2xl bg-white/5 border border-white/10 p-4"
                >
                  <div className="h-11 w-11 rounded-xl bg-skybrand/15 text-skybrand flex items-center justify-center shrink-0">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-heading font-semibold text-sm sm:text-base">{item.title}</p>
                    <p className="text-xs text-slate-300">{item.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== VIDEO 1: FLEET ==================== */}
      <section id="fleet" className="w-full bg-navy">
        <video
          src="/assets/video-fleet.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="none"
          className="w-full block"
        />
      </section>

      {/* ==================== ABOUT US ==================== */}
      <section id="about" className="py-16 bg-surface">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <span className="text-xs font-bold uppercase tracking-widest text-skybrand">
            About Rethanesh Bus Service
          </span>
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-navy">
            Built on Punctuality, Hygiene &amp; Passenger Trust
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Headquartered in Coimbatore, Rethanesh Bus Service connects major Tamil Nadu and
            Karnataka cities with modern blue coaches maintained to airline-grade comfort
            standards. Whether it is an overnight business trip to Chennai or a family wedding
            charter, we deliver a calm, dependable journey every single time.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            {[
              { icon: Snowflake, label: "Dual-Zone Cabin Climate AC" },
              { icon: Wifi, label: "High-Speed Onboard Wi-Fi" },
              { icon: Zap, label: "Individual USB & Power Sockets" },
              { icon: Camera, label: "24/7 CCTV & Live GPS Tracking" },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.label} className="flex flex-col items-center gap-3 bg-white p-4 rounded-2xl shadow-soft border border-slate-100">
                  <Icon className="h-7 w-7 text-skybrand" />
                  <span className="text-xs font-semibold text-navy text-center">{f.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== VIDEO 2: SERVICES ==================== */}
      <section id="services" className="w-full bg-navy">
        <video
          src="/assets/video-services.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="none"
          className="w-full block"
        />
      </section>

      {/* ==================== TESTIMONIALS ==================== */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-skybrand">
              Passenger Stories
            </span>
            <h2 className="font-heading text-3xl font-bold text-navy mt-1">
              Loved by Daily Commuters &amp; Families
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="rounded-2xl bg-surface p-6 border border-slate-100 shadow-soft flex flex-col justify-between"
              >
                <div>
                  <div className="flex gap-1 mb-3">
                    {Array.from({ length: t.rating }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm text-navy/85 leading-relaxed italic">“{t.quote}”</p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-200/70">
                  <p className="font-heading font-bold text-sm text-navy">{t.name}</p>
                  <p className="text-xs text-skybrand font-medium">{t.route}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== VIDEO 3: ROUTES AD ==================== */}
      <section className="w-full bg-navy">
        <video
          src="/assets/rethanesh_routes_ad_animated.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="none"
          className="w-full block"
        />
      </section>

      {/* ==================== FAQ ==================== */}
      <section id="faq" className="py-16 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-skybrand">
              Got Questions?
            </span>
            <h2 className="font-heading text-3xl font-bold text-navy mt-1">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-slate-200 bg-surface overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-heading font-semibold text-sm sm:text-base text-navy"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 text-skybrand shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== CONTACT & CHARTER ENQUIRY ==================== */}
      <section id="contact" className="py-16 bg-surface border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-skybrand">
                  24/7 Customer Care
                </span>
                <h2 className="font-heading text-3xl font-bold text-navy mt-1">
                  Contact &amp; Charter Desk
                </h2>
                <p className="text-sm text-slate-600 mt-2">
                  Need help with a booking, group charter, or lost item? Reach our Gandhipuram
                  dispatch centre anytime.
                </p>
              </div>

              <div className="space-y-3.5">
                <a
                  href="tel:+919585569778"
                  className="flex items-center gap-3.5 bg-white p-4 rounded-2xl shadow-soft border border-slate-100 hover:border-skybrand transition"
                >
                  <div className="h-10 w-10 rounded-xl bg-navy text-skybrand flex items-center justify-center">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">24/7 Helpline</p>
                    <p className="font-semibold text-navy">+91 95855 69778</p>
                  </div>
                </a>

                <a
                  href="https://wa.me/919585569778"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3.5 bg-white p-4 rounded-2xl shadow-soft border border-slate-100 hover:border-emerald-400 transition"
                >
                  <div className="h-10 w-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
                    <MessageCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">WhatsApp Booking Desk</p>
                    <p className="font-semibold text-navy">Chat with Dispatch Team</p>
                  </div>
                </a>

                <a
                  href="mailto:info@rethaneshbusbooking.com"
                  className="flex items-center gap-3.5 bg-white p-4 rounded-2xl shadow-soft border border-slate-100 hover:border-skybrand transition"
                >
                  <div className="h-10 w-10 rounded-xl bg-skybrand-50 text-skybrand flex items-center justify-center">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Email Support</p>
                    <p className="font-semibold text-navy">info@rethaneshbusbooking.com</p>
                  </div>
                </a>
              </div>

              <div className="rounded-2xl bg-navy text-white p-5 space-y-2">
                <p className="text-xs font-bold uppercase text-skybrand flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> Head Office &amp; Boarding Hub
                </p>
                <p className="text-sm text-slate-200">{COMPANY_INFO.address}</p>
                <a
                  href="https://maps.google.com/?q=Gandhipuram+Omni+Bus+Stand+Coimbatore"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-skybrand hover:underline pt-1"
                >
                  Open in Google Maps <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 shadow-card border border-slate-100">
              <div className="flex items-center gap-2 mb-5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <h3 className="font-heading font-bold text-xl text-navy">
                  Send a Charter or Support Enquiry
                </h3>
              </div>
              <EnquiryForm />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
