"use client";

import Link from "next/link";
import { Search, ShoppingCart, GitCompareArrows } from "lucide-react";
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
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          onClick={() => {
            setSelectedCategory("All");
            setSearchQuery("");
          }}
          className="flex items-center gap-2 shrink-0"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-lg font-bold text-white">
            E
          </span>
          <div className="leading-tight">
            <span className="block text-lg font-bold tracking-tight text-slate-900">
              Ecity <span className="text-blue-700">UAE</span>
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Electronics • AED
            </span>
          </div>
        </Link>

        <div className="relative flex-1 max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search iPhone, MacBook, OLED TV, Sony..."
            aria-label="Search products"
            className="w-full rounded-full border border-slate-300 bg-slate-50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="relative inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            aria-label="Open product comparison"
          >
            <GitCompareArrows className="h-4 w-4 text-blue-700" />
            <span className="hidden sm:inline">Compare</span>
            {comparisonIds.length > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-700 px-1.5 text-xs font-semibold text-white">
                {comparisonIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative inline-flex items-center gap-1.5 rounded-full bg-blue-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-800"
            aria-label="Open shopping cart"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            {totalItems > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-xs font-bold text-slate-900">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>

      <nav
        aria-label="Product categories"
        className="border-t border-slate-100 bg-slate-50/80"
      >
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6">
          {(["All", ...CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-blue-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
