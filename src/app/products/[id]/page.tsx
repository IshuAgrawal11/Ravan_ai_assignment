"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Star,
  ShoppingCart,
  GitCompareArrows,
  CheckCircle2,
  XCircle,
  Truck,
  ShieldCheck,
} from "lucide-react";
import { storeAdapter } from "@/lib/storeAdapter";
import { useStore } from "@/store/useStore";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = typeof params?.id === "string" ? params.id : "";
  const product = storeAdapter.getProductById(productId);
  const { addToCart, setCartOpen, comparisonIds, toggleCompare, setCompareOpen } =
    useStore();

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Product Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">
          We couldn&apos;t find that product in the Ecity UAE catalog.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-md bg-[#224099] px-6 py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e]"
        >
          Back to Storefront
        </Link>
      </div>
    );
  }

  const originalPrice = Math.round(product.priceAed * 1.15);
  const installment = Math.round(product.priceAed / 4);
  const isCompared = comparisonIds.includes(product.id);
  const compareFull = comparisonIds.length >= 3 && !isCompared;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Storefront
      </Link>

      <div className="mt-6 grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-2 lg:p-8">
        <div className="flex items-center justify-center rounded-xl border border-slate-100 bg-white p-6">
          <img
            src={product.image}
            alt={product.name}
            className="max-h-96 w-full object-contain"
          />
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#224099]/10 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-[#224099]">
                {product.brand}
              </span>
              <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                {product.category}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {product.rating.toFixed(1)}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold text-[#121212] sm:text-3xl">
              {product.name}
            </h1>

            <div className="mt-3 flex items-center gap-2">
              {product.inStock ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" /> In Stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                  <XCircle className="h-4 w-4" /> Out of Stock
                </span>
              )}
            </div>

            <div className="mt-5 flex items-baseline gap-3">
              <span className="text-3xl font-extrabold text-[#e01b22]">
                AED {product.priceAed.toLocaleString()}
              </span>
              <span className="text-base text-slate-400 line-through">
                AED {originalPrice.toLocaleString()}
              </span>
            </div>

            <p className="mt-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs text-slate-700">
              Split in 4 interest-free payments of{" "}
              <span className="font-bold text-[#121212]">
                AED {installment.toLocaleString()}
              </span>{" "}
              with Tabby / Tamara (0% installments).
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="font-semibold text-slate-500">RAM</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {product.specs.ram}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="font-semibold text-slate-500">Storage</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {product.specs.storage}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="font-semibold text-slate-500">Display</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {product.specs.display}
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <dt className="font-semibold text-slate-500">Battery</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {product.specs.battery}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 space-y-3">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => {
                  addToCart(product, 1);
                  setCartOpen(true);
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-md bg-[#224099] px-5 py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-[#1a2f6e] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <ShoppingCart className="h-4 w-4" />
                Add to Cart
              </button>

              <button
                type="button"
                disabled={compareFull}
                onClick={() => {
                  toggleCompare(product.id);
                  setCompareOpen(true);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-md border px-4 py-3 text-sm font-semibold transition ${
                  isCompared
                    ? "border-[#224099] bg-[#224099]/10 text-[#224099]"
                    : "border-slate-300 text-slate-700 hover:border-[#224099] hover:text-[#224099] disabled:opacity-40"
                }`}
              >
                <GitCompareArrows className="h-4 w-4" />
                {isCompared ? "Comparing" : "Compare"}
              </button>
            </div>

            <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-[#224099]" /> Free delivery over AED 200
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Official UAE warranty
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
