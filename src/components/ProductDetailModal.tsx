"use client";

import { X, Star, ShoppingCart, GitCompareArrows } from "lucide-react";
import { storeAdapter } from "@/lib/storeAdapter";
import { useStore } from "@/store/useStore";

export function ProductDetailModal() {
  const {
    selectedProductId,
    setSelectedProductId,
    addToCart,
    setCartOpen,
    comparisonIds,
    toggleCompare,
  } = useStore();

  if (!selectedProductId) return null;
  const product = storeAdapter.getProductById(selectedProductId);
  if (!product) return null;

  const isCompared = comparisonIds.includes(product.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="relative w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={() => setSelectedProductId(null)}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close product details"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex h-56 w-full items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-white p-4">
          <img
            src={product.image}
            alt={product.name}
            className="h-full w-full object-contain"
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#224099]">
          <span>{product.brand}</span>
          <span>•</span>
          <span>{product.category}</span>
        </div>

        <h2
          id="product-modal-title"
          className="mt-1 text-2xl font-bold text-slate-900"
        >
          {product.name}
        </h2>

        <div className="mt-2 flex items-center gap-4">
          <span className="text-2xl font-extrabold text-slate-900">
            AED {product.priceAed.toLocaleString()}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {product.rating.toFixed(1)}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              product.inStock
                ? "bg-emerald-100 text-emerald-800"
                : "bg-rose-100 text-rose-800"
            }`}
          >
            {product.inStock ? "In Stock" : "Out of Stock"}
          </span>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Key Specifications
          </h3>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-slate-500">RAM</dt>
              <dd className="font-semibold text-slate-900">{product.specs.ram}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Storage</dt>
              <dd className="font-semibold text-slate-900">
                {product.specs.storage}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Display</dt>
              <dd className="font-semibold text-slate-900">
                {product.specs.display}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Battery</dt>
              <dd className="font-semibold text-slate-900">
                {product.specs.battery}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => {
              addToCart(product, 1);
              setSelectedProductId(null);
              setCartOpen(true);
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-md bg-[#224099] px-4 py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <ShoppingCart className="h-4 w-4" />
            Add to Cart
          </button>

          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${
              isCompared
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-300 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <GitCompareArrows className="h-4 w-4" />
            {isCompared ? "Comparing" : "Compare"}
          </button>
        </div>
      </div>
    </div>
  );
}
