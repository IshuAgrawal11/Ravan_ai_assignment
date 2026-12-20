"use client";

import Link from "next/link";
import { Search, ShoppingCart, GitCompareArrows, Truck, ShieldCheck } from "lucide-react";
import { CATEGORIES } from "@/types/product";
import { useStore } from "@/store/useStore";

export function Header() {
  const {
    cart,
    comparisonIds,
    selectedCategory,
    searchQuery,
    setSelectedCategory,
    setSearchQuery,
    setCartOpen,
    setCompareOpen,
  } = useStore();

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="sticky top-0 z-40 shadow-sm">
      {/* Top Red Announcement Bar (Exact Ecity UAE #E01B22) */}
      <div className="bg-[#e01b22] text-white">
        <div className="mx-auto flex max-w-[1400px] items-center justify-center gap-6 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider sm:justify-between sm:px-6 sm:text-xs">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5" />
            Free Shipping Over AED 200!
          </span>
          <span className="hidden items-center gap-1.5 md:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            100% Genuine Products • Official UAE Warranty
          </span>
          <span className="hidden sm:inline">0% Installments • AED</span>
        </div>
      </div>

      {/* Main White Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Real Ecity UAE SVG Logo */}
          <Link
            href="/"
            onClick={() => {
              setSelectedCategory("All");
              setSearchQuery("");
            }}
            className="flex shrink-0 items-center"
            aria-label="Ecity UAE Home"
          >
            <img
              src="/images/brand/ecity-logo.svg"
              alt="Ecity Electronics UAE"
              className="h-9 w-auto sm:h-11"
            />
          </Link>

          {/* Wide Global Search Bar */}
          <div className="relative flex flex-1 max-w-2xl">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="What are you looking for? Search iPhone, MacBook, TV, Sony..."
              aria-label="Search products"
              className="w-full rounded-l-md border border-slate-300 bg-[#f7f7f7] py-2.5 pl-4 pr-3 text-sm text-[#121212] placeholder:text-slate-500 focus:border-[#224099] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById("catalog")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
              aria-label="Search"
              className="flex items-center justify-center rounded-r-md bg-[#224099] px-4 text-white transition hover:bg-[#1a2f6e]"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>

          {/* Utility Icons: Compare & Cart */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-bold uppercase tracking-wide text-[#121212] transition hover:border-[#224099] hover:text-[#224099]"
              aria-label="Open product comparison"
            >
              <GitCompareArrows className="h-4 w-4 text-[#224099]" />
              <span className="hidden md:inline">Compare</span>
              {comparisonIds.length > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#224099] px-1.5 text-[11px] font-bold text-white">
                  {comparisonIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-md bg-[#224099] px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#1a2f6e]"
              aria-label="Open shopping cart"
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden md:inline">Cart</span>
              {totalItems > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e01b22] px-1.5 text-[11px] font-bold text-white">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Deep Ecity Royal Blue Navigation Bar (#224099) */}
      <nav
        aria-label="Product categories"
        className="bg-[#224099] text-white"
      >
        <div className="mx-auto flex max-w-[1400px] items-center gap-1 overflow-x-auto px-4 sm:px-6">
          {(["All", ...CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  document
                    .getElementById("catalog")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className={`relative whitespace-nowrap px-4 py-2.5 text-xs font-bold uppercase tracking-wide transition ${
                  active
                    ? "bg-[#1a2f6e] text-white"
                    : "text-white/90 hover:bg-[#1a2f6e]/70 hover:text-white"
                }`}
              >
                {cat === "All" ? "All Categories" : cat}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#e01b22]" />
                )}
              </button>
            );
          })}
          <span className="ml-auto hidden whitespace-nowrap py-2 text-[11px] font-bold uppercase tracking-wider text-amber-300 lg:inline">
            DSF Special Offers • Up to 40% Off
          </span>
        </div>
      </nav>
    </header>
  );
}
