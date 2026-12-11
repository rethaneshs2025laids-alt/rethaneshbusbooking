"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Home,
  Bus,
  Star,
  Info,
  ImageIcon,
  Phone,
  Ticket,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

const navLinks = [
  { href: "/#top", label: "Home", icon: Home },
  { href: "/fleet", label: "Our Fleet", icon: Bus },
  { href: "/services", label: "Our Services", icon: Star },
  { href: "/about", label: "About Us", icon: Info },
  { href: "/gallery", label: "Gallery", icon: ImageIcon },
  { href: "/#contact", label: "Contact Us", icon: Phone },
];

export function Navbar() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  return (
    <header className="sticky top-0 z-40 w-full bg-navy text-white shadow-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="relative h-9 w-14 sm:h-10 sm:w-16 rounded-lg bg-white p-0.5 overflow-hidden shadow-sm">
              <Image
                src="/assets/logo.png"
                alt="Rethanesh Bus Service Logo"
                fill
                className="object-contain"
                priority
              />
            </div>
            <div className="leading-tight hidden sm:block">
              <span className="brand-italic text-lg tracking-wide text-white block">
                RETHANESH
              </span>
              <span className="text-[10px] tracking-[0.22em] text-skybrand uppercase block font-semibold">
                — BUS SERVICE —
              </span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-5 text-sm">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex items-center gap-1.5 text-slate-200 hover:text-skybrand transition-colors font-medium py-1 whitespace-nowrap"
                >
                  <Icon className="h-3.5 w-3.5 text-skybrand shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right CTAs (always visible on mobile & desktop) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/my-bookings"
              className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-white/90 hover:text-skybrand px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border border-white/15 hover:border-skybrand/50 transition-all whitespace-nowrap"
            >
              <Ticket className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-skybrand shrink-0" />
              <span>My Bookings</span>
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="hidden sm:flex items-center gap-1 text-xs font-semibold bg-white/10 px-3 py-2 rounded-xl text-skybrand"
              >
                <ShieldCheck className="h-4 w-4" /> Admin
              </Link>
            )}
            <Link
              href="/#book-widget"
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-redbrand hover:bg-redbrand-700 text-white font-semibold text-xs sm:text-sm px-3.5 py-1.5 sm:px-5 sm:py-2.5 shadow-lg shadow-redbrand/30 transition-all hover:scale-[1.02] whitespace-nowrap"
            >
              <span>Book Now</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Horizontal Nav Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden border-t border-white/10 bg-navy"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center sm:justify-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar py-2 text-xs sm:text-sm">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className="flex items-center gap-1.5 text-slate-200 hover:text-skybrand transition-colors font-medium py-0.5 whitespace-nowrap shrink-0"
              >
                <Icon className="h-3.5 w-3.5 text-skybrand shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
