"use client";

import {
  Smartphone,
  Laptop,
  Tv,
  Headphones,
  Watch,
  Tablet,
} from "lucide-react";
import { CATEGORIES, type Category } from "@/types/product";
import { storeAdapter } from "@/lib/storeAdapter";
import { useStore } from "@/store/useStore";
import { ProductCard } from "@/components/ProductCard";

const CATEGORY_ICONS: Record<Category, React.ReactNode> = {
  Smartphones: <Smartphone className="h-5 w-5" />,
  Laptops: <Laptop className="h-5 w-5" />,
  "Smart TVs": <Tv className="h-5 w-5" />,
  Audio: <Headphones className="h-5 w-5" />,
  Smartwatches: <Watch className="h-5 w-5" />,
  Tablets: <Tablet className="h-5 w-5" />,
};

export default function HomePage() {
  const { selectedCategory, setSelectedCategory, searchQuery } = useStore();

  const products = storeAdapter.searchProducts({
    category: selectedCategory,
    query: searchQuery,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 px-6 py-10 text-white shadow-lg sm:px-12 sm:py-14">
        <div className="max-w-2xl">
          <span className="inline-block rounded-full bg-amber-400 px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-900">
            UAE Official Electronics Store
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Next-Gen Tech, Delivered Across the Emirates.
          </h1>
          <p className="mt-3 text-sm text-blue-100 sm:text-base">
            Explore flagship smartphones, laptops, OLED TVs, and audio gear in
            AED with same-day Dubai delivery and 0% installment plans.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="#catalog"
              className="rounded-full bg-white px-6 py-2.5 text-sm font-bold text-blue-900 shadow hover:bg-blue-50"
            >
              Shop All Deals
            </a>
            <button
              type="button"
              onClick={() => setSelectedCategory("Smartphones")}
              className="rounded-full border border-white/30 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              Explore Smartphones
            </button>
          </div>
        </div>
      </section>

      {/* Category Cards */}
      <section className="mt-10">
        <h2 className="text-lg font-bold text-slate-900">Shop by Category</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() =>
                  setSelectedCategory(active ? "All" : category)
                }
                className={`flex flex-col items-center justify-center gap-2 rounded-2xl border p-4 text-center transition ${
                  active
                    ? "border-blue-600 bg-blue-50 text-blue-700 shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-slate-50"
                }`}
              >
                <div
                  className={`rounded-xl p-2.5 ${
                    active ? "bg-blue-700 text-white" : "bg-slate-100 text-blue-700"
                  }`}
                >
                  {CATEGORY_ICONS[category]}
                </div>
                <span className="text-xs font-semibold">{category}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Product Grid */}
      <section id="catalog" className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {selectedCategory === "All"
              ? "Featured Electronics"
              : selectedCategory}
            <span className="ml-2 text-sm font-normal text-slate-500">
              ({products.length} items)
            </span>
          </h2>
          {(selectedCategory !== "All" || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
              }}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Show All
            </button>
          )}
        </div>

        {products.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm font-medium text-slate-600">
              No products matched your search.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
