"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";

export function Footer() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim() && email.includes("@")) {
      setSubscribed(true);
      setEmail("");
    }
  };

  return (
    <footer className="mt-14 bg-[#242833] text-white">
      <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* ECITY */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Ecity
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/" className="hover:text-white">
                  About Ecity Electronics
                </Link>
              </li>
              <li>
                <Link href="/#catalog" className="hover:text-white">
                  Store Locator — UAE
                </Link>
              </li>
              <li>
                <Link href="/#catalog" className="hover:text-white">
                  Offers & Deals
                </Link>
              </li>
              <li>
                <Link href="/#catalog" className="hover:text-white">
                  Corporate Sales
                </Link>
              </li>
              <li>
                <Link href="/#catalog" className="hover:text-white">
                  Terms & Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* SERVICES */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Services
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>Free Shipping Over AED 200</li>
              <li>0% Installments (Tabby & Tamara)</li>
              <li>Extended Warranty Protection</li>
              <li>Click & Collect in 2 Hours</li>
              <li>Easy 14-Day Returns</li>
            </ul>
          </div>

          {/* CONTACT US */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Contact Us
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#e01b22] shrink-0" />
                <span>800-ECITY (800-32489)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#e01b22] shrink-0" />
                <span>support@ecityuae.ae</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 text-[#e01b22] shrink-0" />
                <span>Dubai, Abu Dhabi, Sharjah & across all UAE Emirates</span>
              </li>
            </ul>
          </div>

          {/* SUBSCRIBE TO NEWSLETTER */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Subscribe to Newsletter
            </h3>
            <p className="mt-3 text-sm text-slate-300">
              Get exclusive flash deals, new launches, and special offers straight to your inbox.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full rounded-l-md border border-slate-600 bg-[#1a1d26] px-3 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-[#e01b22] focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-r-md bg-[#e01b22] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#b9161c]"
              >
                Join
              </button>
            </form>
            {subscribed && (
              <p className="mt-2 text-xs text-emerald-400">
                Thank you for subscribing to Ecity UAE!
              </p>
            )}
          </div>
        </div>

        {/* Bottom Copyright & Payment Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-700/80 pt-6 sm:flex-row">
          <p className="text-xs text-slate-400">
            &copy; 2008 - 2026, Ecity Electronics. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className="rounded bg-white px-2.5 py-1 text-[#142fbd]">VISA</span>
            <span className="rounded bg-white px-2.5 py-1 text-[#eb001b]">Mastercard</span>
            <span className="rounded bg-white px-2.5 py-1 text-[#121212]">Apple Pay</span>
            <span className="rounded bg-[#3bffb3] px-2.5 py-1 text-[#121212]">tabby</span>
            <span className="rounded bg-white px-2.5 py-1 text-[#121212]">tamara</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
