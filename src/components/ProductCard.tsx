"use client";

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

  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow-md">
      <div>
        <div className="relative mb-3 flex h-44 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 p-4">
          <div className="text-center">
            <span className="inline-block rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 shadow-sm">
              {product.brand}
            </span>
            <p className="mt-2 text-xs font-medium text-slate-500">
              {product.category}
            </p>
          </div>
          <span
            className={`absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              product.inStock
                ? "bg-emerald-100 text-emerald-800"
                : "bg-rose-100 text-rose-800"
            }`}
          >
            {product.inStock ? "In Stock" : "Out of Stock"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">
            {product.category}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {product.rating.toFixed(1)}
          </span>
        </div>

        <h3 className="mt-1 line-clamp-2 text-base font-semibold text-slate-900">
          {product.name}
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          {product.specs.display} • {product.specs.storage}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100">
        <div className="flex items-baseline justify-between">
          <span className="text-lg font-bold text-slate-900">
            AED {product.priceAed.toLocaleString()}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => {
              addToCart(product, 1);
              setCartOpen(true);
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Add to Cart
          </button>

          <button
            type="button"
            onClick={() => setSelectedProductId(product.id)}
            className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            aria-label={`View details for ${product.name}`}
            title="View Details"
          >
            <Eye className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={compareFull}
            onClick={() => toggleCompare(product.id)}
            className={`rounded-xl border p-2 transition ${
              isCompared
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            }`}
            aria-label={`Compare ${product.name}`}
            title={compareFull ? "Max 3 products" : "Compare"}
          >
            <GitCompareArrows className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
