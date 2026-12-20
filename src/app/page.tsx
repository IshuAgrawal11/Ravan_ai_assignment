"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Truck,
  ShieldCheck,
  CreditCard,
  RotateCcw,
  Store,
} from "lucide-react";
import { CATEGORIES, type Category, type Product } from "@/types/product";
import { storeAdapter } from "@/lib/storeAdapter";
import { useStore } from "@/store/useStore";
import { ProductCard } from "@/components/ProductCard";

const HERO_BANNERS = [
  {
    src: "/images/banners/hero-1.jpg",
    alt: "Ecity UAE DSF Tech Deals",
  },
  {
    src: "/images/banners/hero-2.jpg",
    alt: "ASUS Zenbook DSF Offers at Ecity UAE",
  },
  {
    src: "/images/banners/hero-3.jpg",
    alt: "Ecity Electronics Special Promotions",
  },
];

const CATEGORY_IMAGES: Record<Category, string> = {
  Smartphones: "/images/brand/cat-smartphones.jpg",
  Laptops: "/images/brand/cat-laptops.png",
  "Smart TVs": "/images/brand/cat-tvs.png",
  Audio: "/images/brand/cat-audio.png",
  Smartwatches: "/images/brand/cat-watches.png",
  Tablets: "/images/brand/cat-tablets.jpg",
};

const SERVICE_BADGES = [
  {
    icon: Truck,
    title: "Free Delivery",
    subtitle: "On orders over AED 200",
  },
  {
    icon: ShieldCheck,
    title: "Official Warranty",
    subtitle: "100% genuine UAE stock",
  },
  {
    icon: CreditCard,
    title: "0% Installments",
    subtitle: "Pay in 4 with Tabby/Tamara",
  },
  {
    icon: RotateCcw,
    title: "Easy Returns",
    subtitle: "14-day hassle-free policy",
  },
  {
    icon: Store,
    title: "Click & Collect",
    subtitle: "Pick up across UAE stores",
  },
];

export default function HomePage() {
  const { selectedCategory, setSelectedCategory, searchQuery, setSearchQuery } =
    useStore();
  const [heroIdx, setHeroIdx] = useState(0);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(() =>
    storeAdapter.getAllProducts()
  );

  // Hydrate catalog directly from SQLite via /api/products
  useEffect(() => {
    let active = true;
    void storeAdapter.refreshFromDatabase().then((rows) => {
      if (active) setCatalogProducts([...rows]);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-advance hero banner carousel
  useEffect(() => {
    const timer = setInterval(() => {
      setHeroIdx((i) => (i + 1) % HERO_BANNERS.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  const products = storeAdapter.searchProducts({
    category: selectedCategory,
    query: searchQuery,
  });

  // Ensure re-render when catalogProducts updates from SQLite
  void catalogProducts;

  return (
    <div className="bg-[#f3f3f3]">
      {/* Full-Width Ecity UAE Hero Banner Carousel */}
      <section className="relative mx-auto max-w-[1400px] overflow-hidden bg-white sm:px-6 sm:pt-4">
        <div className="relative overflow-hidden bg-[#1a2f6e] sm:rounded-lg shadow-sm">
          <div className="relative aspect-[16/6] w-full sm:aspect-[21/6] lg:aspect-[24/6]">
            {HERO_BANNERS.map((banner, idx) => (
              <img
                key={banner.src}
                src={banner.src}
                alt={banner.alt}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                  idx === heroIdx ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setHeroIdx(
                (i) => (i - 1 + HERO_BANNERS.length) % HERO_BANNERS.length
              )
            }
            aria-label="Previous banner"
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-2 text-[#121212] shadow hover:bg-white"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setHeroIdx((i) => (i + 1) % HERO_BANNERS.length)}
            aria-label="Next banner"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-2 text-[#121212] shadow hover:bg-white"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
            {HERO_BANNERS.map((b, idx) => (
              <button
                key={b.src}
                type="button"
                aria-label={`Show banner ${idx + 1}`}
                onClick={() => setHeroIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === heroIdx
                    ? "w-6 bg-[#e01b22]"
                    : "w-2 bg-white/70 hover:bg-white"
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Service / Trust Strip */}
      <section className="mx-auto mt-4 max-w-[1400px] px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3.5 shadow-sm sm:grid-cols-3 lg:grid-cols-5">
          {SERVICE_BADGES.map(({ icon: Icon, title, subtitle }) => (
            <div key={title} className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#224099]/10 text-[#224099]">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#121212]">
                  {title}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Explore Our Range (Real Ecity Category Images) */}
      <section className="mx-auto mt-8 max-w-[1400px] px-4 sm:px-6">
        <div className="flex items-center justify-between border-b-2 border-[#224099] pb-2">
          <h2 className="text-lg font-extrabold uppercase tracking-wide text-[#121212] sm:text-xl">
            Explore Our Range
          </h2>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("All");
              document
                .getElementById("catalog")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            className="text-xs font-bold uppercase tracking-wide text-[#224099] hover:text-[#e01b22]"
          >
            View All →
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setSelectedCategory(active ? "All" : category);
                  document
                    .getElementById("catalog")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
                className={`group flex flex-col items-center rounded-lg border bg-white p-3 text-center transition hover:shadow-md ${
                  active
                    ? "border-[#e01b22] ring-2 ring-[#e01b22]/20"
                    : "border-slate-200 hover:border-[#224099]"
                }`}
              >
                <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-md bg-white p-1">
                  <img
                    src={CATEGORY_IMAGES[category]}
                    alt={category}
                    className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <span
                  className={`mt-2 text-xs font-bold uppercase tracking-wide ${
                    active
                      ? "text-[#e01b22]"
                      : "text-[#121212] group-hover:text-[#224099]"
                  }`}
                >
                  {category}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Product Grid */}
      <section id="catalog" className="mx-auto mt-10 max-w-[1400px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#e01b22] pb-2">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg font-extrabold uppercase tracking-wide text-[#121212] sm:text-xl">
              {selectedCategory === "All"
                ? "Bestsellers & Featured Deals"
                : selectedCategory}
            </h2>
            <span className="rounded bg-[#224099] px-2 py-0.5 text-[11px] font-bold text-white">
              {products.length} items
            </span>
          </div>
          {(selectedCategory !== "All" || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
                setSearchQuery("");
              }}
              className="text-xs font-bold uppercase text-[#e01b22] hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        {products.length === 0 ? (
          <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            No products matched your search. Try another keyword or ask Nova!
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Promotional Laptops Banner (Real Ecity UAE Banner) */}
      <section className="mx-auto mt-10 max-w-[1400px] px-4 sm:px-6">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory("Laptops");
            document
              .getElementById("catalog")
              ?.scrollIntoView({ behavior: "smooth" });
          }}
          className="block w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
          aria-label="Shop Laptop Offers"
        >
          <img
            src="/images/banners/promo-laptops.jpg"
            alt="Ecity UAE ASUS & Lenovo Laptop Offers"
            className="h-auto w-full object-cover"
          />
        </button>
      </section>
    </div>
  );
}
