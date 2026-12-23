"use client";

import Link from "next/link";
import { Star, ShoppingCart, GitCompareArrows, Eye } from "lucide-react";
import type { Product } from "@/types/product";
import { useStore } from "@/store/useStore";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const {
    addToCart,
    setCartOpen,
    comparisonIds,
    toggleCompare,
    setSelectedProductId,
  } = useStore();

  const isCompared = comparisonIds.includes(product.id);
  const compareFull = comparisonIds.length >= 3 && !isCompared;

  const originalPrice = Math.round(product.priceAed * 1.15);
  const discountPct = Math.round(
    ((originalPrice - product.priceAed) / originalPrice) * 100
  );
  const installment = Math.round(product.priceAed / 4);

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-lg border border-slate-200 bg-white transition hover:border-[#224099] hover:shadow-lg">
      <div>
        {/* Product Image Stage (Matches Ecity UAE clean white product box) */}
        <button
          type="button"
          onClick={() => setSelectedProductId(product.id)}
          className="relative flex h-56 w-full items-center justify-center overflow-hidden bg-white p-4"
          aria-label={`Inspect ${product.name}`}
        >
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
          />
          <span className="absolute left-2.5 top-2.5 rounded bg-[#e01b22] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-sm">
            Save {discountPct}%
          </span>
          <span
            className={`absolute right-2.5 top-2.5 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
              product.inStock
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            {product.inStock ? "In Stock" : "Out of Stock"}
          </span>
        </button>

        {/* Product Info */}
        <div className="border-t border-slate-100 px-4 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#224099]">
              {product.brand}
            </span>
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          <Link href={`/products/${product.id}`} className="block">
            <h3 className="mt-1 line-clamp-2 min-h-[2.6rem] text-sm font-bold leading-snug text-[#121212] group-hover:text-[#224099] hover:underline">
              {product.name}
            </h3>
          </Link>

          <p className="mt-1 truncate text-xs text-slate-500">
            {product.specs.display} • {product.specs.storage}
          </p>
        </div>
      </div>

      {/* Price & Actions */}
      <div className="px-4 pb-4 pt-3">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-extrabold text-[#e01b22]">
            AED {product.priceAed.toLocaleString()}
          </span>
          <span className="text-xs text-slate-400 line-through">
            AED {originalPrice.toLocaleString()}
          </span>
        </div>

        <p className="mt-1 text-[11px] text-slate-500">
          4 interest-free payments of{" "}
          <span className="font-bold text-[#121212]">
            AED {installment.toLocaleString()}
          </span>
        </p>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => {
              addToCart(product, 1);
              setCartOpen(true);
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#224099] px-3 py-2 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#1a2f6e] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Add to Cart
          </button>

          <button
            type="button"
            onClick={() => setSelectedProductId(product.id)}
            className="rounded-md border border-slate-200 p-2 text-slate-600 transition hover:border-[#224099] hover:text-[#224099]"
            aria-label={`View details for ${product.name}`}
            title="View Details"
          >
            <Eye className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={compareFull}
            onClick={() => toggleCompare(product.id)}
            className={`rounded-md border p-2 transition ${
              isCompared
                ? "border-[#224099] bg-[#224099]/10 text-[#224099]"
                : "border-slate-200 text-slate-600 hover:border-[#224099] hover:text-[#224099] disabled:opacity-40"
            }`}
            aria-label={`Compare ${product.name}`}
            title={compareFull ? "Max 3 products" : "Compare"}
          >
            <GitCompareArrows className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
